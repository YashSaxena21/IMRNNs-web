"""Static test server with enough connection backlog for parallel browsers."""
import argparse
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

class StaticServer(ThreadingHTTPServer):
    request_queue_size = 128

class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *_args):
        pass

if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--port', type=int, default=8765)
    args = parser.parse_args()
    handler = partial(QuietHandler, directory=str(Path(__file__).resolve().parents[1]))
    with StaticServer(('127.0.0.1', args.port), handler) as server:
        server.serve_forever()
