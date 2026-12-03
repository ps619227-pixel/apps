"""Run the personal studio with Python 3.9+."""
import argparse
import re
import base64
import struct
import json
import sqlite3
from pathlib import Path
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from time import time
from uuid import UUID

ROOT = Path(__file__).resolve().parent
DB = ROOT / "data" / "workspace.sqlite3"
LEGACY_DB = ROOT / "workspace.sqlite3"


NODE_TYPES = json.loads((ROOT / "web/nodes.json").read_text())


def validate_graph(graph):
    if not isinstance(graph, dict) or graph.get("version") not in (1, 2) or graph.get("size") not in (16, 32, 48, 64):
        raise ValueError
    legacy = graph["version"] == 1
    if not legacy and graph.get("palette") not in ("Full RGB", "Studio", "ENDESGA 32", "PICO-8"):
        raise ValueError
    nodes = graph["nodes"]
    if not isinstance(nodes, list) or len(nodes) > 96:
        raise ValueError
    indexed = {}
    for node in nodes:
        key = node["id"]
        spec = NODE_TYPES[node["type"]]
        if type(key) is not int or not 1 <= key <= 2**31 or key in indexed:
            raise ValueError
        if not all(type(node[k]) is int and 0 <= node[k] <= 2**31 for k in ("x", "y")):
            raise ValueError
        ranges = spec.get("params", {})
        if legacy:
            if node["type"] == "Gradient":
                ranges = {}
            elif node["type"] == "Blend":
                ranges = {"weight": ranges["weight"]}
            elif node["type"] == "Colour map":
                ranges = {k: (0, 0, 15, "") for k in ("base", "detail")}
        if "legacyTint" in node and (spec["group"] != "Outputs" or type(node["legacyTint"]) is not bool):
            raise ValueError
        if not isinstance(node["params"], dict) or node["params"].keys() != ranges.keys():
            raise ValueError
        for k, (_, low, high, _) in ranges.items():
            value = node["params"][k]
            if low is None:
                if not isinstance(value, str) or not re.fullmatch(r"#[a-fA-F0-9]{6}", value):
                    raise ValueError
            elif isinstance(low, list):
                if value not in low:
                    raise ValueError
            elif type(value) is not int or not low <= value <= high:
                raise ValueError
        if not isinstance(node["inputs"], list) or len(node["inputs"]) != len(spec.get("inputs", [])):
            raise ValueError
        indexed[key] = node
    done, visiting = set(), set()

    def visit(key):
        if key in done:
            return
        if key in visiting:
            raise ValueError
        visiting.add(key)
        target = indexed[key]
        for src in target["inputs"]:
            if src is None:
                continue
            if type(src) is not int or src not in indexed:
                raise ValueError
            source_type = indexed[src]["type"]
            if NODE_TYPES[source_type]["group"] == "Outputs":
                raise ValueError
            visit(src)
        visiting.remove(key)
        done.add(key)

    for key in indexed:
        visit(key)


def validate_audio(patch):
    waves = ("sine", "triangle", "sawtooth", "square")
    if type(patch["bpm"]) is not int or not 40 <= patch["bpm"] <= 240:
        raise ValueError
    if not isinstance(patch["voices"], list) or len(patch["voices"]) != 2:
        raise ValueError
    for voice in patch["voices"]:
        if voice["mode"] not in ("Drone", "Pattern", "Mute") or voice["wave"] not in waves or voice["lfoWave"] not in waves:
            raise ValueError
        if voice["route"] not in ("Off", "LFO → cutoff", "LFO → pitch", "Other oscillator → cutoff"):
            raise ValueError
        for key, lo, hi in (("octave", 1, 5), ("note", 0, 11), ("level", 0, 100),
                            ("cutoff", 80, 8000), ("resonance", .1, 12), ("depth", 0, 100),
                            ("rate", .05, 18), ("attack", 3, 600), ("release", 5, 1000)):
            value = voice[key]
            if type(value) not in (int, float) or not lo <= value <= hi:
                raise ValueError
            if key in ("note", "octave") and type(value) is not int:
                raise ValueError
        for key in ("pitchDepth", "cutoffDepth"):
            if key in voice and (type(voice[key]) not in (int, float) or not 0 <= voice[key] <= 100):
                raise ValueError
        steps = voice["steps"]
        if not isinstance(steps, list) or len(steps) != 8 or not all(type(n) is int and -1 <= n <= 11 for n in steps):
            raise ValueError

    if "graph" in patch:
        graph = patch["graph"]
        sources = {kind: {kind+str(i) for i in range(2)} for kind in ("osc", "amp", "lfo", "filter")}
        allowed = {"output.mixA": sources["amp"], "output.mixB": sources["amp"]}
        for i in ("0", "1"):
            allowed.update({"osc"+i+".pitch": sources["lfo"], "filter"+i+".signal": sources["osc"],
                            "filter"+i+".cutoff": sources["lfo"] | sources["osc"],
                            "amp"+i+".signal": sources["filter"] | sources["osc"]})
        if not isinstance(graph["inputs"], dict) or not isinstance(graph["positions"], dict):
            raise ValueError
        for dest, src in graph["inputs"].items():
            if src not in allowed[dest]:
                raise ValueError
        ids = set.union(*sources.values()) | {"output"}
        for key, pos in graph["positions"].items():
            if key not in ids or not all(type(pos[k]) is int and 0 <= pos[k] <= limit for k, limit in (("x", 644), ("y", 332))):
                raise ValueError


def validate_document(d):
    kind = d["kind"]
    if not isinstance(d["name"], str) or not d["name"].strip():
        raise ValueError
    if kind == "Palette":
        slots = d.get("slots")
        if not isinstance(slots, list) or len(slots) != 64 or not all(
                c is None or isinstance(c, str) and re.fullmatch(r"#[0-9a-fA-F]{6}", c) for c in slots):
            raise ValueError
        return
    if kind == "Model":
        if type(d.get("divisions")) is not int or d["divisions"] not in (1, 10, 16) or not isinstance(d.get("parts"), list):
            raise ValueError
        for part in d["parts"]:
            vertices, pixels = part["vertices"], part["pixels"]
            if not isinstance(vertices, list) or len(vertices) != 8 or not isinstance(pixels, dict):
                raise ValueError
            for point in vertices:
                if not isinstance(point, list) or len(point) != 3 or not all(type(n) in (float, int) and abs(n) <= 1e12 for n in point):
                    raise ValueError
            for key, colour in pixels.items():
                if not re.fullmatch(r"0|[1-9][0-9]{0,3}", key) or int(key) >= 6144 or type(colour) is not int or not 0 <= colour < 32:
                    raise ValueError
        return
    if kind == "Audio":
        validate_audio(d["patch"])
        return
    if kind == "Voxel":
        cubes = d.get("cubes")
        if not isinstance(cubes, dict) or len(cubes) > 4096:
            raise ValueError
        for cell, colour in cubes.items():
            if not re.fullmatch(r"0|[1-9][0-9]{0,3}", cell) or int(cell) >= 4096:
                raise ValueError
            if type(colour) is not int or not 0 <= colour < 32:
                raise ValueError
        return
    if kind == "CAD":
        if not isinstance(d.get("shapes"), list):
            raise ValueError
        for shape in d["shapes"]:
            keys = {"Line": ("x2", "y2"), "Dimension": ("x2", "y2"),
                    "Circle": ("r",), "Rectangle": ("w", "h")}[shape["type"]]
            if not all(type(shape[k]) in (int, float) and 0 <= shape[k] <= 297 for k in ("x", "y", *keys)):
                raise ValueError
            x, y = shape["x"], shape["y"]
            if keys == ("r",):
                r = shape["r"]
                fits = 0 < r <= min(x, y, 297-x, 210-y) + 1e-8
            elif keys == ("w", "h"):
                fits = 0 < shape["w"] <= 297-x+1e-8 and 0 < shape["h"] <= 210-y+1e-8
            else:
                fits = y <= 210 and shape["y2"] <= 210 and (x, y) != (shape["x2"], shape["y2"])
            if not fits:
                raise ValueError
        return
    if kind == "Spreadsheet":
        sheets = d.get("sheets")
        if not isinstance(sheets, list) or len(sheets) != 2 or type(d.get("highlightNegatives")) is not bool:
            raise ValueError
        fills = d.get("fills", [{}, {}])
        if not isinstance(fills, list) or len(fills) != 2:
            raise ValueError
        for tab in fills:
            if not isinstance(tab, dict) or any(
                    not re.fullmatch(r"[A-H](?:[1-9]|1[0-9]|2[0-4])", cell)
                    or colour not in ("gold", "blue", "green", "rose") for cell, colour in tab.items()):
                raise ValueError
        for sheet in sheets:
            if not isinstance(sheet, dict) or len(sheet) > 192:
                raise ValueError
            for address, value in sheet.items():
                if not re.fullmatch(r"[A-H](?:[1-9]|1[0-9]|2[0-4])", address):
                    raise ValueError
                if not isinstance(value, str) or len(value) > 512:
                    raise ValueError
        return
    if kind in ("Markdown", "Code"):
        if not isinstance(d.get("source"), str):
            raise ValueError
        return
    if kind == "Material":
        validate_graph(d["graph"])
        return
    limit = 1280 if kind in ("Photo", "Vector") else 256
    w, h = d["w"], d["h"]
    if not all(type(n) is int and 1 <= n <= limit for n in (w, h)):
        raise ValueError
    if kind == "Photo":
        image = d["image"]
        if image == "":
            return
        prefix = "data:image/png;base64,"
        if not isinstance(image, str) or not image.startswith(prefix):
            raise ValueError
        raw = base64.b64decode(image[len(prefix):], validate=True)
        if raw[:8] != bytes.fromhex("89504e470d0a1a0a") or raw[12:16] != b"IHDR" or raw[16:24] != struct.pack(">II", w, h):
            raise ValueError
    elif kind == "Vector":
        if not isinstance(d["shapes"], list):
            raise ValueError
        for shape in d["shapes"]:
            if shape["type"] not in ("Rectangle", "Ellipse") or not re.fullmatch(r"#[0-9a-fA-F]{6}", shape["fill"]):
                raise ValueError
            if not all(type(shape[k]) in (int, float) and -100000 <= shape[k] <= 100000 for k in ("x","y","w","h")):
                raise ValueError
            if min(shape["w"], shape["h"]) <= 0:
                raise ValueError
    elif kind in ("Pixel", "Map"):
        limit = 256
        if kind == "Pixel" and "palette" in d:
            colours = d["palette"]
            if not isinstance(colours, list) or not 1 <= len(colours) <= 256 or not all(
                    isinstance(c, str) and re.fullmatch(r"#[a-fA-F0-9]{6}", c) for c in colours):
                raise ValueError
            limit = len(colours)
        layers = [d["cells"]]
        if kind == "Map":
            overlays = d.get("overlays", [])
            solids = d.get("solidTiles", [])
            if not isinstance(overlays, list) or len(overlays) > 2:
                raise ValueError
            if not isinstance(solids, list) or len(solids) > 256 or not all(type(i) is int and 0 <= i < 256 for i in solids):
                raise ValueError
            layers.extend(overlays)
        for layer in layers:
            if not isinstance(layer, list) or len(layer) != w*h or not all(type(c) is int and -1 <= c < limit for c in layer):
                raise ValueError
    else:
        raise ValueError


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT / "web"), **kwargs)

    def reply(self, value, status=200):
        body = json.dumps(value).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        if self.path != "/api/workspace":
            return super().do_GET()
        with sqlite3.connect(DB) as db:
            rows = db.execute("SELECT payload, revision FROM docs ORDER BY updated DESC")
            self.reply([dict(json.loads(raw), rev=rev) for raw, rev in rows])

    def do_POST(self):
        if self.path not in ("/api/workspace", "/api/material/import"):
            return self.reply("Unknown endpoint", 404)
        if self.headers.get_content_type() != "application/json":
            return self.reply("Expected JSON", 415)
        try:
            length = int(self.headers.get("Content-Length", 0))
            if not 0 < length <= 12_000_000:
                return self.reply("Invalid request size", 413)
            docs = json.loads(self.rfile.read(length))
            if self.path == "/api/material/import":
                if docs["kind"] != "Material":
                    raise ValueError
                validate_document(docs)
                return self.reply({k: docs[k] for k in ("kind", "name", "graph")})
            if not isinstance(docs, list) or not 1 <= len(docs) <= 2:
                raise ValueError
            with sqlite3.connect(DB) as db:
                db.execute("BEGIN IMMEDIATE")
                for d in docs:
                    UUID(d["id"])
                    validate_document(d)
                    if d["kind"] == "Map":
                        sheet = db.execute("SELECT payload FROM docs WHERE id=?", (d["sheet"],)).fetchone()
                        if not sheet or json.loads(sheet[0])["kind"] != "Pixel":
                            raise ValueError
                    row = db.execute("SELECT revision FROM docs WHERE id=?", (d["id"],)).fetchone()
                    if (row[0] if row else 0) != d["rev"]:
                        raise FileExistsError
                    db.execute("INSERT OR REPLACE INTO docs VALUES (?,?,?,?)",
                               (d["id"], json.dumps(d), d["rev"]+1, time()))
            self.reply({d["id"]: d["rev"]+1 for d in docs})
        except FileExistsError:
            self.reply("A newer save exists. Download your draft before refreshing.", 409)
        except (ValueError, TypeError, KeyError, AttributeError):
            self.reply("Invalid document", 400)
        except sqlite3.Error:
            self.reply("Workspace unavailable. Your draft is still open.", 503)


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("--host", default="127.0.0.1")
    p.add_argument("--port", type=int, default=8000)
    p.add_argument("--db", type=Path, default=DB,
                   help="workspace database file (default: data/workspace.sqlite3)")
    args = p.parse_args()
    using_default = args.db == DB
    DB = args.db.resolve()
    # Earlier versions kept the workspace beside server.py. Move it once.
    if using_default and LEGACY_DB.exists() and not DB.exists():
        DB.parent.mkdir(parents=True, exist_ok=True)
        LEGACY_DB.rename(DB)
        print(f"Moved workspace to {DB}", flush=True)
    DB.parent.mkdir(parents=True, exist_ok=True)
    print(f"Workspace: {DB}", flush=True)
    with sqlite3.connect(DB) as db:
        db.execute("CREATE TABLE IF NOT EXISTS docs(id TEXT PRIMARY KEY, payload TEXT, revision INTEGER, updated REAL)")
    server = ThreadingHTTPServer((args.host, args.port), Handler)
    print(f"Studio running at http://{args.host}:{args.port}", flush=True)
    server.serve_forever()
