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
        with sqlite3.connect(server.DB) as db:
            db.execute("CREATE TABLE docs(id TEXT PRIMARY KEY, payload TEXT, revision INTEGER, updated REAL)")
        self.httpd = ThreadingHTTPServer(("127.0.0.1", 0), server.Handler)
        self.base = f"http://127.0.0.1:{self.httpd.server_address[1]}"
        threading.Thread(target=self.httpd.serve_forever, daemon=True).start()

    def tearDown(self):
        self.httpd.shutdown()
        self.httpd.server_close()
        self.tmp.cleanup()

    def post(self, docs):
        request = urllib.request.Request(self.base + "/api/workspace", data=json.dumps(docs).encode(),
                                         headers={"Content-Type": "application/json"}, method="POST")
        try:
            with urllib.request.urlopen(request) as response:
                return response.status, json.load(response)
        except urllib.error.HTTPError as error:
            return error.code, json.load(error)

    def listing(self):
        with urllib.request.urlopen(self.base + "/api/workspace") as response:
            return json.load(response)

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
        for bad in (dict(markdown(), name="  "), dict(markdown(), kind="Unknown"),
                    dict(pixel(), cells=[0, 0, 0]), dict(markdown(), id="not-a-uuid")):
            self.assertEqual(self.post([bad])[0], 400, bad)
        self.assertEqual(self.listing(), [])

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


class DatabaseLocation(unittest.TestCase):
    def test_old_workspace_moves_to_data_folder(self):
        with tempfile.TemporaryDirectory() as tmp:
            tmp = Path(tmp)
            shutil.copy(ROOT / "server.py", tmp)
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
