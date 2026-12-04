"""Run the personal studio with Python 3.9+.

Workspace API (all JSON unless noted):

  GET    /api/files                      file list: id, kind, name, rev, updated, size
  GET    /api/files?trash=1              files in the trash (also have "deleted")
  GET    /api/files/<id>                 one full document
  POST   /api/files                      save a batch of documents (list), all or none
  POST   /api/files/<id>/duplicate       copy a saved document, returns its list entry
  DELETE /api/files/<id>                 move to the trash
  DELETE /api/files/<id>?forever=1       delete a trashed file and its versions
  POST   /api/files/<id>/restore         bring a file back from the trash
  GET    /api/files/<id>/versions        saved versions, newest first
  GET    /api/files/<id>/versions/<rev>  the document as it was at that version
  POST   /api/files/<id>/versions/<rev>/restore   body {"rev": current}: save it again on top
  POST   /api/blobs                      raw bytes (image or audio), returns {"hash", "type", "size"}
  GET    /api/blobs/<hash>               the bytes back

Older clients still work: GET /api/workspace returns every document in full,
and POST /api/workspace is the same as POST /api/files.
"""
import argparse
import hashlib
import json
import re
import sqlite3
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from time import time
from urllib.parse import parse_qs, urlsplit
from uuid import UUID, uuid4

from validators import REFERENCES, VALIDATORS, validate_document

ROOT = Path(__file__).resolve().parent
DB = ROOT / "data" / "workspace.sqlite3"
LEGACY_DB = ROOT / "workspace.sqlite3"

MAX_REQUEST = 12_000_000
MAX_BATCH = 8
KEEP_VERSIONS = 20
TRASH_DAYS = 30
BLOB_TYPES = ("image/png", "image/jpeg", "image/webp", "image/gif", "audio/wav", "audio/mpeg")
KIND = re.compile(r"[A-Z][A-Za-z0-9]{0,31}")
ID = r"([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})"


class Problem(Exception):
    """A request we refuse, with a message the person can act on."""

    def __init__(self, message, status=400):
        super().__init__(message)
        self.status = status


def connect():
    db = sqlite3.connect(DB, isolation_level=None, timeout=10)
    db.row_factory = sqlite3.Row
    return db


def setup_database():
    """Create tables, and upgrade a workspace made by an earlier version."""
    DB.parent.mkdir(parents=True, exist_ok=True)
    db = connect()
    try:
        db.execute("BEGIN IMMEDIATE")
        db.execute("CREATE TABLE IF NOT EXISTS docs(id TEXT PRIMARY KEY, payload TEXT, revision INTEGER, updated REAL)")
        columns = {row["name"] for row in db.execute("PRAGMA table_info(docs)")}
        for name, kind in (("kind", "TEXT"), ("name", "TEXT"), ("created", "REAL"), ("deleted", "REAL")):
            if name not in columns:
                db.execute(f"ALTER TABLE docs ADD COLUMN {name} {kind}")
        for row in db.execute("SELECT id, payload, updated FROM docs WHERE kind IS NULL").fetchall():
            doc = json.loads(row["payload"])
            db.execute("UPDATE docs SET kind=?, name=?, created=? WHERE id=?",
                       (doc.get("kind"), doc.get("name"), row["updated"], row["id"]))
        db.execute("CREATE TABLE IF NOT EXISTS revisions(id TEXT, revision INTEGER, payload TEXT, saved REAL,"
                   " PRIMARY KEY(id, revision))")
        db.execute("INSERT OR IGNORE INTO revisions SELECT id, revision, payload, updated FROM docs")
        db.execute("CREATE TABLE IF NOT EXISTS blobs(hash TEXT PRIMARY KEY, type TEXT, data BLOB, created REAL)")
        db.execute("CREATE TABLE IF NOT EXISTS thumbs(id TEXT PRIMARY KEY, type TEXT, data BLOB, updated REAL)")
        cutoff = time() - TRASH_DAYS * 86400
        old = [row["id"] for row in db.execute("SELECT id FROM docs WHERE deleted < ?", (cutoff,))]
        for doc_id in old:
            db.execute("DELETE FROM revisions WHERE id=?", (doc_id,))
            db.execute("DELETE FROM thumbs WHERE id=?", (doc_id,))
            db.execute("DELETE FROM docs WHERE id=?", (doc_id,))
        db.execute("COMMIT")
    finally:
        db.close()


def entry(row):
    """The file-list entry for a docs row."""
    item = {"id": row["id"], "kind": row["kind"], "name": row["name"], "rev": row["revision"],
            "updated": row["updated"], "size": row["size"]}
    if row["deleted"]:
        item["deleted"] = row["deleted"]
    if row["thumb"]:
        item["thumb"] = row["thumb"]
    return item


LIST_COLUMNS = ("id, kind, name, revision, docs.updated AS updated, deleted, length(payload) AS size,"
                " (SELECT updated FROM thumbs WHERE thumbs.id = docs.id) AS thumb")
THUMB_TYPES = {"image/png", "image/webp", "image/jpeg"}
MAX_THUMB = 256 * 1024


def check_envelope(d):
    if not isinstance(d, dict):
        raise Problem("Each document must be a JSON object.")
    try:
        if str(UUID(d.get("id"))) != d["id"]:
            raise ValueError
    except (ValueError, TypeError, AttributeError):
        raise Problem("The document id is not a valid UUID.")
    kind = d.get("kind")
    if not isinstance(kind, str) or not KIND.fullmatch(kind):
        raise Problem("The document kind must be a short name such as Pixel or Notes.")
    name = d.get("name")
    if not isinstance(name, str) or not name.strip() or len(name) > 120:
        raise Problem("Give the file a name of up to 120 characters.")
    if type(d.get("rev")) is not int or d["rev"] < 0:
        raise Problem("The document has no valid revision number.")
    check = VALIDATORS.get(kind)
    if check:
        try:
            check(d)
        except (ValueError, TypeError, KeyError, AttributeError, IndexError):
            raise Problem(f"This {kind} file has data the {kind} app does not expect, so it was not saved.")


def check_references(db, d):
    for field, kind in REFERENCES.get(d["kind"], {}).items():
        row = db.execute("SELECT kind, deleted FROM docs WHERE id=?", (d.get(field),)).fetchone()
        if not row or row["kind"] != kind or row["deleted"]:
            raise Problem(f"Save the {kind} file this {d['kind']} uses first.")


def write(db, doc_id, payload, revision, kind, name, now):
    db.execute("INSERT INTO docs(id, payload, revision, updated, kind, name, created, deleted)"
               " VALUES (?,?,?,?,?,?,?,NULL)"
               " ON CONFLICT(id) DO UPDATE SET payload=excluded.payload, revision=excluded.revision,"
               " updated=excluded.updated, kind=excluded.kind, name=excluded.name",
               (doc_id, payload, revision, now, kind, name, now))
    db.execute("INSERT OR REPLACE INTO revisions VALUES (?,?,?,?)", (doc_id, revision, payload, now))
    db.execute("DELETE FROM revisions WHERE id=? AND revision <= ?", (doc_id, revision - KEEP_VERSIONS))


def save_batch(docs):
    if not isinstance(docs, list) or not 1 <= len(docs) <= MAX_BATCH:
        raise Problem(f"Save between 1 and {MAX_BATCH} documents at a time.")
    for d in docs:
        check_envelope(d)
    db = connect()
    try:
        db.execute("BEGIN IMMEDIATE")
        now, result = time(), {}
        # Write first, then check references, so a map and its new sheet can arrive together.
        for d in docs:
            row = db.execute("SELECT revision, deleted FROM docs WHERE id=?", (d["id"],)).fetchone()
            if row and row["deleted"]:
                raise Problem(f"“{d['name']}” was moved to the trash on another device. "
                              "Restore it from Files, or save a copy.", 410)
            if (row["revision"] if row else 0) != d["rev"]:
                raise Problem(f"“{d['name']}” was saved on another device since you opened it.", 409)
            write(db, d["id"], json.dumps(d), d["rev"] + 1, d["kind"], d["name"].strip(), now)
            result[d["id"]] = d["rev"] + 1
        for d in docs:
            check_references(db, d)
        db.execute("COMMIT")
        return result
    finally:
        if db.in_transaction:
            db.execute("ROLLBACK")
        db.close()


class Handler(SimpleHTTPRequestHandler):
    extensions_map = {**SimpleHTTPRequestHandler.extensions_map, ".mjs": "text/javascript",
                      ".js": "text/javascript", ".wasm": "application/wasm",
                      ".webmanifest": "application/manifest+json"}

    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT / "web"), **kwargs)

    def end_headers(self):
        # App code is checked on every load (cheap 304s on the LAN); bundled
        # libraries change rarely, so the iPad keeps them for a week.
        if not self.path.startswith("/api/"):
            vendor = self.path.startswith("/vendor/")
            self.send_header("Cache-Control", "max-age=604800" if vendor else "no-cache")
        super().end_headers()

    def reply(self, value, status=200):
        body = json.dumps(value).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def body(self):
        length = int(self.headers.get("Content-Length") or 0)
        if not 0 < length <= MAX_REQUEST:
            raise Problem("The request is empty or larger than 12 MB.", 413)
        return self.rfile.read(length)

    def json_body(self):
        if self.headers.get_content_type() != "application/json":
            raise Problem("Expected JSON.", 415)
        try:
            return json.loads(self.body())
        except ValueError:
            raise Problem("The request is not valid JSON.")

    def route(self, method):
        url = urlsplit(self.path)
        path, query = url.path, parse_qs(url.query)
        for pattern, handler in ROUTES[method]:
            match = re.fullmatch(pattern, path)
            if match:
                try:
                    return handler(self, query, *match.groups())
                except Problem as problem:
                    return self.reply(str(problem), problem.status)
                except sqlite3.Error:
                    return self.reply("Workspace unavailable. Your draft is still open.", 503)
        if method == "GET" and not path.startswith("/api/"):
            return super().do_GET()
        return self.reply("Unknown endpoint", 404)

    def do_GET(self):
        self.route("GET")

    def do_POST(self):
        self.route("POST")

    def do_DELETE(self):
        self.route("DELETE")

    # --- handlers ---------------------------------------------------------

    def list_files(self, query):
        trash = query.get("trash") == ["1"]
        with closing(connect()) as db:
            rows = db.execute(f"SELECT {LIST_COLUMNS} FROM docs WHERE deleted IS {'NOT ' if trash else ''}NULL"
                              " ORDER BY updated DESC").fetchall()
        self.reply([entry(row) for row in rows])

    def get_file(self, query, doc_id):
        with closing(connect()) as db:
            row = db.execute("SELECT payload, revision, deleted FROM docs WHERE id=?", (doc_id,)).fetchone()
        if not row:
            raise Problem("That file is not in the workspace.", 404)
        doc = dict(json.loads(row["payload"]), rev=row["revision"])
        if row["deleted"]:
            doc["deleted"] = row["deleted"]
        self.reply(doc)

    def save_files(self, query):
        self.reply(save_batch(self.json_body()))

    def duplicate(self, query, doc_id):
        with closing(connect()) as db:
            db.execute("BEGIN IMMEDIATE")
            row = db.execute("SELECT payload, kind, name FROM docs WHERE id=?", (doc_id,)).fetchone()
            if not row:
                raise Problem("That file is not in the workspace.", 404)
            copy_id, now = str(uuid4()), time()
            name = (row["name"] + " copy")[:120]
            doc = dict(json.loads(row["payload"]), id=copy_id, name=name, rev=0)
            write(db, copy_id, json.dumps(doc), 1, row["kind"], name, now)
            db.execute("INSERT INTO thumbs SELECT ?, type, data, ? FROM thumbs WHERE id=?", (copy_id, now, doc_id))
            db.execute("COMMIT")
            new = db.execute(f"SELECT {LIST_COLUMNS} FROM docs WHERE id=?", (copy_id,)).fetchone()
        self.reply(entry(new))

    def delete(self, query, doc_id):
        with closing(connect()) as db:
            db.execute("BEGIN IMMEDIATE")
            row = db.execute("SELECT kind, deleted FROM docs WHERE id=?", (doc_id,)).fetchone()
            if not row:
                raise Problem("That file is not in the workspace.", 404)
            if query.get("forever") == ["1"]:
                if not row["deleted"]:
                    raise Problem("Move the file to the trash before deleting it for good.", 409)
                db.execute("DELETE FROM revisions WHERE id=?", (doc_id,))
                db.execute("DELETE FROM thumbs WHERE id=?", (doc_id,))
                db.execute("DELETE FROM docs WHERE id=?", (doc_id,))
            else:
                for kind, fields in REFERENCES.items():
                    for field, target in fields.items():
                        if target != row["kind"]:
                            continue
                        for user in db.execute("SELECT name, payload FROM docs WHERE kind=? AND deleted IS NULL",
                                               (kind,)):
                            if json.loads(user["payload"]).get(field) == doc_id:
                                raise Problem(f"“{user['name']}” uses this file. "
                                              f"Delete that {kind.lower()} or give it a different {target} file first.", 409)
                db.execute("UPDATE docs SET deleted=? WHERE id=?", (time(), doc_id))
            db.execute("COMMIT")
        self.reply({"ok": True})

    def restore(self, query, doc_id):
        with closing(connect()) as db:
            changed = db.execute("UPDATE docs SET deleted=NULL WHERE id=? AND deleted IS NOT NULL",
                                 (doc_id,)).rowcount
        if not changed:
            raise Problem("That file is not in the trash.", 404)
        self.reply({"ok": True})

    def versions(self, query, doc_id):
        with closing(connect()) as db:
            rows = db.execute("SELECT revision, saved, length(payload) AS size, payload FROM revisions"
                              " WHERE id=? ORDER BY revision DESC", (doc_id,)).fetchall()
        if not rows:
            raise Problem("That file has no saved versions.", 404)
        self.reply([{"rev": r["revision"], "saved": r["saved"], "size": r["size"],
                     "name": json.loads(r["payload"]).get("name")} for r in rows])

    def version(self, query, doc_id, rev):
        with closing(connect()) as db:
            row = db.execute("SELECT payload FROM revisions WHERE id=? AND revision=?", (doc_id, int(rev))).fetchone()
        if not row:
            raise Problem("That version is no longer kept.", 404)
        self.reply(dict(json.loads(row["payload"]), rev=int(rev)))

    def restore_version(self, query, doc_id, rev):
        current = self.json_body().get("rev")
        with closing(connect()) as db:
            db.execute("BEGIN IMMEDIATE")
            row = db.execute("SELECT revision FROM docs WHERE id=?", (doc_id,)).fetchone()
            old = db.execute("SELECT payload FROM revisions WHERE id=? AND revision=?", (doc_id, int(rev))).fetchone()
            if not row or not old:
                raise Problem("That version is no longer kept.", 404)
            if row["revision"] != current:
                raise Problem("The file was saved again since you opened its versions.", 409)
            doc = json.loads(old["payload"])
            new_rev = row["revision"] + 1
            doc["rev"] = row["revision"]
            write(db, doc_id, json.dumps(doc), new_rev, doc["kind"], doc["name"], time())
            db.execute("COMMIT")
        self.reply({"rev": new_rev})

    def save_blob(self, query):
        kind = self.headers.get_content_type()
        if kind not in BLOB_TYPES:
            raise Problem("Upload a PNG, JPEG, WebP, GIF, WAV or MP3 file.", 415)
        data = self.body()
        digest = hashlib.sha256(data).hexdigest()
        with closing(connect()) as db:
            db.execute("INSERT OR IGNORE INTO blobs VALUES (?,?,?,?)", (digest, kind, data, time()))
        self.reply({"hash": digest, "type": kind, "size": len(data)})

    def save_thumb(self, query, doc_id):
        """A small preview image of a file, uploaded by the client after saving."""
        kind = self.headers.get_content_type()
        if kind not in THUMB_TYPES:
            raise Problem("A thumbnail must be a PNG, WebP or JPEG image.", 415)
        data = self.body()
        if len(data) > MAX_THUMB:
            raise Problem("The thumbnail is larger than 256 KB.", 413)
        with closing(connect()) as db:
            if not db.execute("SELECT 1 FROM docs WHERE id=? AND deleted IS NULL", (doc_id,)).fetchone():
                raise Problem("That file is not in the workspace.", 404)
            now = time()
            db.execute("INSERT OR REPLACE INTO thumbs VALUES (?,?,?,?)", (doc_id, kind, data, now))
        self.reply({"thumb": now})

    def get_thumb(self, query, doc_id):
        with closing(connect()) as db:
            row = db.execute("SELECT type, data FROM thumbs WHERE id=?", (doc_id,)).fetchone()
        if not row:
            raise Problem("That file has no thumbnail.", 404)
        self.send_response(200)
        self.send_header("Content-Type", row["type"])
        self.send_header("Content-Length", str(len(row["data"])))
        # The client asks for ?v=<time saved>, so each version can be cached for good.
        self.send_header("Cache-Control", "max-age=31536000, immutable" if "v" in query else "no-cache")
        self.end_headers()
        self.wfile.write(row["data"])

    def get_blob(self, query, digest):
        with closing(connect()) as db:
            row = db.execute("SELECT type, data FROM blobs WHERE hash=?", (digest,)).fetchone()
        if not row:
            raise Problem("That file is not in the workspace.", 404)
        self.send_response(200)
        self.send_header("Content-Type", row["type"])
        self.send_header("Content-Length", str(len(row["data"])))
        self.send_header("Cache-Control", "max-age=31536000, immutable")
        self.end_headers()
        self.wfile.write(row["data"])

    def all_documents(self, query):
        with closing(connect()) as db:
            rows = db.execute("SELECT payload, revision FROM docs WHERE deleted IS NULL ORDER BY updated DESC")
            self.reply([dict(json.loads(r["payload"]), rev=r["revision"]) for r in rows])

    def import_material(self, query):
        doc = self.json_body()
        try:
            if doc["kind"] != "Material":
                raise ValueError
            validate_document(doc)
        except (ValueError, TypeError, KeyError, AttributeError, IndexError):
            raise Problem("Could not open this material graph. Use a Fieldwork .material.json file.")
        self.reply({k: doc[k] for k in ("kind", "name", "graph")})


class closing:
    """Close a connection when the block ends, rolling back anything unfinished."""

    def __init__(self, db):
        self.db = db

    def __enter__(self):
        return self.db

    def __exit__(self, *exc):
        if self.db.in_transaction:
            self.db.execute("ROLLBACK")
        self.db.close()


ROUTES = {
    "GET": [
        (r"/api/files", Handler.list_files),
        (rf"/api/files/{ID}", Handler.get_file),
        (rf"/api/files/{ID}/versions", Handler.versions),
        (rf"/api/files/{ID}/thumb", Handler.get_thumb),
        (rf"/api/files/{ID}/versions/(\d+)", Handler.version),
        (r"/api/blobs/([0-9a-f]{64})", Handler.get_blob),
        (r"/api/workspace", Handler.all_documents),
    ],
    "POST": [
        (r"/api/files", Handler.save_files),
        (r"/api/workspace", Handler.save_files),
        (rf"/api/files/{ID}/duplicate", Handler.duplicate),
        (rf"/api/files/{ID}/thumb", Handler.save_thumb),
        (rf"/api/files/{ID}/restore", Handler.restore),
        (rf"/api/files/{ID}/versions/(\d+)/restore", Handler.restore_version),
        (r"/api/blobs", Handler.save_blob),
        (r"/api/material/import", Handler.import_material),
    ],
    "DELETE": [
        (rf"/api/files/{ID}", Handler.delete),
    ],
}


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
    setup_database()
    print(f"Workspace: {DB}", flush=True)
    server = ThreadingHTTPServer((args.host, args.port), Handler)
    print(f"Studio running at http://{args.host}:{args.port}", flush=True)
    server.serve_forever()
