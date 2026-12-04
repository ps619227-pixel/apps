"""Server tests. Run with: python3 -m unittest discover tests"""
import json
import shutil
import socket
import sqlite3
import subprocess
import sys
import tempfile
import threading
import time
import unittest
import urllib.error
import urllib.request
import uuid
from http.server import ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))
import server  # noqa: E402


def markdown(name="Note", rev=0, doc_id=None):
    return {"id": doc_id or str(uuid.uuid4()), "kind": "Markdown", "name": name, "source": "# Hi", "rev": rev}


def pixel(rev=0, doc_id=None):
    return {"id": doc_id or str(uuid.uuid4()), "kind": "Pixel", "name": "Tiles", "w": 2, "h": 2,
            "cells": [-1, 0, 1, 2], "rev": rev}


class WorkspaceApi(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        server.DB = Path(self.tmp.name) / "test.sqlite3"
        server.setup_database()
        self.httpd = ThreadingHTTPServer(("127.0.0.1", 0), server.Handler)
        self.base = f"http://127.0.0.1:{self.httpd.server_address[1]}"
        threading.Thread(target=self.httpd.serve_forever, daemon=True).start()

    def tearDown(self):
        self.httpd.shutdown()
        self.httpd.server_close()
        self.tmp.cleanup()

    def call(self, method, path, body=None, content_type="application/json"):
        data = None if body is None else body if isinstance(body, bytes) else json.dumps(body).encode()
        request = urllib.request.Request(self.base + path, data=data, method=method,
                                         headers={"Content-Type": content_type})
        try:
            with urllib.request.urlopen(request) as response:
                raw = response.read()
                return response.status, json.loads(raw) if "json" in response.headers["Content-Type"] else raw
        except urllib.error.HTTPError as error:
            return error.code, json.load(error)

    def post(self, docs, path="/api/files"):
        return self.call("POST", path, docs)

    def listing(self, trash=False):
        return self.call("GET", "/api/files" + ("?trash=1" if trash else ""))[1]

    def test_save_then_list(self):
        doc = markdown()
        self.assertEqual(self.post([doc]), (200, {doc["id"]: 1}))
        [saved] = self.listing()
        self.assertEqual((saved["name"], saved["rev"]), ("Note", 1))

    def test_stale_save_is_rejected(self):
        doc = markdown()
        self.post([doc])
        self.assertEqual(self.post([dict(doc, rev=1, name="Second")])[0], 200)
        status, _ = self.post([dict(doc, rev=1, name="From an old tab")])
        self.assertEqual(status, 409)
        self.assertEqual(self.listing()[0]["name"], "Second")

    def test_invalid_documents_are_rejected(self):
        for bad in (dict(markdown(), name="  "), dict(markdown(), kind="not a kind!"),
                    dict(pixel(), cells=[0, 0, 0]), dict(markdown(), id="not-a-uuid")):
            self.assertEqual(self.post([bad])[0], 400, bad)
        self.assertEqual(self.listing(), [])

    def test_voxel_models_may_bring_their_own_palette(self):
        def voxel(**extra):
            return {"id": str(uuid.uuid4()), "kind": "Voxel", "name": "Cube", "rev": 0,
                    "cubes": {"0": 3}, **extra}
        self.assertEqual(self.post([voxel()])[0], 200)
        self.assertEqual(self.post([voxel(palette=["#000000", "#ffffff", "#ff0000", "#00ff00"])])[0], 200)
        self.assertEqual(self.post([voxel(palette=["#000000", "#ffffff"])])[0], 400)  # colour 3 missing
        self.assertEqual(self.post([voxel(palette=["red"] * 4)])[0], 400)
        self.assertEqual(self.post([voxel(palette=["#000000"] * 33)])[0], 400)

    def test_map_needs_a_saved_sheet(self):
        sheet = pixel()
        tile_map = {"id": str(uuid.uuid4()), "kind": "Map", "name": "Level", "w": 2, "h": 1,
                    "cells": [0, -1], "sheet": sheet["id"], "rev": 0}
        self.assertEqual(self.post([tile_map])[0], 400)
        self.assertEqual(self.post([sheet, tile_map])[0], 200)
        self.assertEqual(len(self.listing()), 2)

    def test_failed_batch_saves_nothing(self):
        good, bad = markdown(), dict(markdown(), name="")
        self.assertEqual(self.post([good, bad])[0], 400)
        self.assertEqual(self.listing(), [])

    def test_old_clients_still_save_and_load(self):
        doc = markdown()
        self.assertEqual(self.post([doc], "/api/workspace")[0], 200)
        [full] = self.call("GET", "/api/workspace")[1]
        self.assertEqual(full["source"], "# Hi")

    def test_a_new_app_saves_without_a_validator(self):
        board = {"id": str(uuid.uuid4()), "kind": "Kanban", "name": "Game jam", "rev": 0,
                 "columns": [{"title": "To do", "cards": []}]}
        self.assertEqual(self.post([board])[0], 200)
        status, doc = self.call("GET", f"/api/files/{board['id']}")
        self.assertEqual((status, doc["columns"][0]["title"], doc["rev"]), (200, "To do", 1))

    def test_list_is_metadata_only(self):
        doc = markdown()
        self.post([doc])
        [item] = self.listing()
        self.assertEqual(set(item), {"id", "kind", "name", "rev", "updated", "size"})
        self.assertEqual(self.call("GET", f"/api/files/{uuid.uuid4()}")[0], 404)

    def test_trash_restore_and_delete_forever(self):
        doc = markdown()
        self.post([doc])
        path = f"/api/files/{doc['id']}"
        self.assertEqual(self.call("DELETE", path + "?forever=1")[0], 409)
        self.assertEqual(self.call("DELETE", path)[0], 200)
        self.assertEqual(self.listing(), [])
        self.assertEqual([f["id"] for f in self.listing(trash=True)], [doc["id"]])
        self.assertEqual(self.post([dict(doc, rev=1)])[0], 410)
        self.assertEqual(self.call("POST", path + "/restore", {})[0], 200)
        self.assertEqual(len(self.listing()), 1)
        self.call("DELETE", path)
        self.assertEqual(self.call("DELETE", path + "?forever=1")[0], 200)
        self.assertEqual(self.listing(trash=True), [])
        self.assertEqual(self.call("GET", path + "/versions")[0], 404)

    def test_a_sheet_used_by_a_map_cannot_be_trashed(self):
        sheet = pixel()
        tile_map = {"id": str(uuid.uuid4()), "kind": "Map", "name": "Level", "w": 2, "h": 1,
                    "cells": [0, -1], "sheet": sheet["id"], "rev": 0}
        self.post([sheet, tile_map])
        status, message = self.call("DELETE", f"/api/files/{sheet['id']}")
        self.assertEqual(status, 409)
        self.assertIn("Level", message)

    def test_duplicate(self):
        doc = markdown("Plan")
        self.post([doc])
        status, copy = self.call("POST", f"/api/files/{doc['id']}/duplicate", {})
        self.assertEqual((status, copy["name"], copy["rev"]), (200, "Plan copy", 1))
        self.assertNotEqual(copy["id"], doc["id"])
        self.assertEqual(self.call("GET", f"/api/files/{copy['id']}")[1]["source"], "# Hi")

    def test_versions_are_kept_and_restorable(self):
        doc = markdown("v1")
        self.post([doc])
        for rev in range(1, 25):
            self.post([dict(doc, rev=rev, name=f"v{rev + 1}")])
        path = f"/api/files/{doc['id']}/versions"
        versions = self.call("GET", path)[1]
        self.assertEqual(len(versions), server.KEEP_VERSIONS)
        self.assertEqual(versions[0], {**versions[0], "rev": 25, "name": "v25"})
        self.assertEqual(self.call("GET", path + "/20")[1]["name"], "v20")
        self.assertEqual(self.call("POST", path + "/20/restore", {"rev": 3})[0], 409)
        self.assertEqual(self.call("POST", path + "/20/restore", {"rev": 25}), (200, {"rev": 26}))
        self.assertEqual(self.listing()[0]["name"], "v20")
        self.assertEqual(self.call("GET", path + "/1")[0], 404)

    def test_blobs_round_trip_and_deduplicate(self):
        png = b"\x89PNG\r\n\x1a\nfake image"
        status, first = self.call("POST", "/api/blobs", png, "image/png")
        self.assertEqual((status, first["size"]), (200, len(png)))
        self.assertEqual(self.call("POST", "/api/blobs", png, "image/png")[1]["hash"], first["hash"])
        self.assertEqual(self.call("GET", f"/api/blobs/{first['hash']}"), (200, png))
        self.assertEqual(self.call("POST", "/api/blobs", b"x", "text/html")[0], 415)


    def test_thumbnails_are_listed_copied_and_removed(self):
        doc = markdown("Sketch")
        self.post([doc])
        png = b"\x89PNG\r\n\x1a\nthumb"
        path = f"/api/files/{doc['id']}/thumb"
        self.assertEqual(self.call("GET", path)[0], 404)
        status, saved = self.call("POST", path, png, "image/png")
        self.assertEqual(status, 200)
        self.assertEqual(self.listing()[0]["thumb"], saved["thumb"])
        self.assertEqual(self.call("GET", path), (200, png))
        self.assertEqual(self.call("POST", path, b"<svg>", "image/svg+xml")[0], 415)
        self.assertEqual(self.call("POST", path, b"x" * (server.MAX_THUMB + 1), "image/png")[0], 413)
        unknown = "00000000-0000-4000-8000-000000000000"
        self.assertEqual(self.call("POST", f"/api/files/{unknown}/thumb", png, "image/png")[0], 404)
        copy = self.call("POST", f"/api/files/{doc['id']}/duplicate", {})[1]
        self.assertIn("thumb", copy)
        self.assertEqual(self.call("GET", f"/api/files/{copy['id']}/thumb"), (200, png))
        self.call("DELETE", f"/api/files/{doc['id']}")
        self.call("DELETE", f"/api/files/{doc['id']}?forever=1")
        self.assertEqual(self.call("GET", path)[0], 404)


class Upgrade(unittest.TestCase):
    def test_a_version_1_workspace_is_upgraded_in_place(self):
        with tempfile.TemporaryDirectory() as tmp:
            server.DB = Path(tmp) / "old.sqlite3"
            doc = markdown("Kept")
            with sqlite3.connect(server.DB) as db:
                db.execute("CREATE TABLE docs(id TEXT PRIMARY KEY, payload TEXT, revision INTEGER, updated REAL)")
                db.execute("INSERT INTO docs VALUES (?,?,?,?)", (doc["id"], json.dumps(doc), 3, 100.0))
            server.setup_database()
            server.setup_database()  # running twice is harmless
            db = server.connect()
            row = db.execute("SELECT kind, name, revision FROM docs").fetchone()
            self.assertEqual(tuple(row), ("Markdown", "Kept", 3))
            self.assertEqual(db.execute("SELECT revision FROM revisions").fetchall()[0][0], 3)
            db.close()


class DatabaseLocation(unittest.TestCase):
    def test_old_workspace_moves_to_data_folder(self):
        with tempfile.TemporaryDirectory() as tmp:
            tmp = Path(tmp)
            shutil.copy(ROOT / "server.py", tmp)
            shutil.copy(ROOT / "validators.py", tmp)
            (tmp / "web").mkdir()
            shutil.copy(ROOT / "web" / "nodes.json", tmp / "web")
            with sqlite3.connect(tmp / "workspace.sqlite3") as db:
                db.execute("CREATE TABLE docs(id TEXT PRIMARY KEY, payload TEXT, revision INTEGER, updated REAL)")
                db.execute("INSERT INTO docs VALUES ('x', '{}', 1, 0)")
            with socket.socket() as s:
                s.bind(("127.0.0.1", 0))
                port = s.getsockname()[1]
            proc = subprocess.Popen([sys.executable, "server.py", "--port", str(port)], cwd=tmp,
                                    stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
            try:
                moved = tmp / "data" / "workspace.sqlite3"
                for _ in range(50):
                    if moved.exists():
                        break
                    time.sleep(0.1)
                self.assertTrue(moved.exists())
                self.assertFalse((tmp / "workspace.sqlite3").exists())
                with sqlite3.connect(moved) as db:
                    self.assertEqual(db.execute("SELECT count(*) FROM docs").fetchone()[0], 1)
            finally:
                proc.terminate()
                proc.wait(5)


if __name__ == "__main__":
    unittest.main()
