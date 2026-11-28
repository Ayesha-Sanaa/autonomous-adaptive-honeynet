"""Local JSON webhook receiver for testing G6 high-confidence alerts."""

import http.server
import json
import os
from datetime import datetime, timezone

PORT = int(os.environ.get("ALERT_PORT", "9090"))


class Receiver(http.server.BaseHTTPRequestHandler):
    def do_POST(self):
        length = int(self.headers.get("Content-Length", "0"))
        raw = self.rfile.read(length).decode("utf-8", errors="replace")
        try:
            data = json.loads(raw)
        except Exception:
            data = {"raw": raw}
        print(f"[{datetime.now(timezone.utc).isoformat()}] ALERT:", json.dumps(data), flush=True)
        body = b'{"ok":true}'
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        body = b'{"status":"listening"}'
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def log_message(self, fmt, *args):
        pass


if __name__ == "__main__":
    print(f"Alert receiver listening on http://0.0.0.0:{PORT}/alert", flush=True)
    http.server.HTTPServer(("0.0.0.0", PORT), Receiver).serve_forever()
