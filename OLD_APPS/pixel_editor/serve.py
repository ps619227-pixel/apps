#!/usr/bin/env python3
"""Serve Pixel Desk on the local network, with no dependencies."""
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from pathlib import Path
from functools import partial
import argparse
import socket

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--port', type=int, default=8000)
    parser.add_argument('--host', default='0.0.0.0')
    args = parser.parse_args()
    root = str(Path(__file__).resolve().parent)
    try:
        with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as probe:
            probe.connect(('192.0.2.1', 80))
            ip = probe.getsockname()[0]
    except OSError:
        ip = '<your-Mac-IP>'
    print(f'Pixel Desk: http://localhost:{args.port}', flush=True)
    print(f'iPad (same Wi-Fi): http://{ip}:{args.port}', flush=True)
    print('Ctrl+C to stop. Artwork is processed in your browser.', flush=True)
    server = ThreadingHTTPServer((args.host, args.port), partial(SimpleHTTPRequestHandler, directory=root))
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        server.server_close()

if __name__ == '__main__':
    main()
