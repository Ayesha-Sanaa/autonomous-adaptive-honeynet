"""
G2 Read-only FTP Decoy (ftp01 - 10.20.0.20) for Alder Freight Ltd.
Built on pyftpdlib. Populates /tmp/ftp-root from STORY.md & honeytokens.json,
blocks all writes/deletes, and logs USER, PASS, CWD, LIST, RETR events as JSONL
to /logs/ftp/ftp.json.
"""

import json
import os
import threading
import time
import uuid
from datetime import datetime, timezone
from http.server import BaseHTTPRequestHandler, HTTPServer

from pyftpdlib.authorizers import DummyAuthorizer
from pyftpdlib.handlers import FTPHandler
from pyftpdlib.servers import FTPServer

ROOT_DIR = os.environ.get("FTP_ROOT", "/tmp/ftp-root")
LOG_FILE = os.environ.get("FTP_LOG_FILE", "/logs/ftp/ftp.json")
TOKENS_PATH = os.environ.get("HONEYTOKENS_PATH", "/tokens/honeytokens.json")
FTP_PORT = int(os.environ.get("FTP_PORT", "2121"))
HEALTH_PORT = int(os.environ.get("HEALTH_PORT", "8091"))
MAX_SESSION_SECONDS = int(os.environ.get("MAX_SESSION_SECONDS", "300"))

_log_lock = threading.Lock()


def write_log(record: dict):
    record.setdefault("timestamp", datetime.now(timezone.utc).isoformat())
    record.setdefault("decoy", "ftp01")
    record.setdefault("protocol", "ftp")
    line = json.dumps(record) + "\n"
    with _log_lock:
        os.makedirs(os.path.dirname(LOG_FILE), exist_ok=True)
        with open(LOG_FILE, "a", encoding="utf-8") as f:
            f.write(line)


def load_tokens():
    for candidate in (TOKENS_PATH, "/decoys/honeytokens.json"):
        if os.path.exists(candidate):
            try:
                with open(candidate, "r", encoding="utf-8") as f:
                    return {t["id"]: t for t in json.load(f).get("tokens", [])}
            except Exception:
                pass
    return {}


def populate_tree():
    tokens = load_tokens()
    ftp_tok = tokens.get("ht-ftp-partner-07", {})
    ftp_user = ftp_tok.get("username", "lena")
    ftp_pass = ftp_tok.get("value", "AlderPartner#2024")
    db_tok = tokens.get("ht-db-backup-01", {})
    db_pass = db_tok.get("value", "B4ckup#Alder2024!")

    outgoing = os.path.join(ROOT_DIR, "outgoing")
    archive = os.path.join(ROOT_DIR, "archive")
    os.makedirs(outgoing, exist_ok=True)
    os.makedirs(archive, exist_ok=True)

    files = {
        os.path.join(ROOT_DIR, "README.txt"): (
            "Alder Freight Ltd - Partner File Exchange (ftp01 / 10.20.0.20)\n"
            "Authorized partners & dispatch staff only.\n"
            "Outgoing manifests are staged daily at 03:00 UTC.\n"
            "Contact: lena (Dispatch) or admin (IT)\n"
        ),
        os.path.join(outgoing, "partner-reports-2024-10.csv"): (
            "date,manifest_id,partner,origin,destination,pallets,status\n"
            "2024-10-25,AF-4012,NorthSea Logistics,Leeds Depot,Rotterdam Port,18,Dispatched\n"
            "2024-10-27,AF-4019,Scheldt Freight,Manchester Hub,Antwerp,24,In Customs\n"
            "2024-10-28,AF-4025,Thames Carriers,Birmingham Yard,Felixstowe,11,Scheduled\n"
        ),
        os.path.join(outgoing, "alder-inventory-backup-2024-10-28.tar.gz.manifest"): (
            "# Alder Freight backup archive manifest (2024-10-28)\n"
            "source_host=db01 (10.20.0.15)\n"
            "nas_target=nas01 (10.20.0.30)\n"
            "archive=inventory-2024-10-28.sql.gz\n"
            "sha256=9f8e7d6c5b4a3210fedcba9876543210abcdef1234567890abcdef1234567890\n"
            "rows=14820\n"
        ),
        os.path.join(outgoing, "partner-sftp-creds.txt"): (
            "# Partner exchange credentials - DO NOT REDISTRIBUTE\n"
            "# Maintained by lena@alderfreight.local (updated 2024-10-14)\n"
            "FTP_HOST=10.20.0.20\n"
            f"FTP_USER={ftp_user}\n"
            f"FTP_PASS={ftp_pass}\n"
            "DB_SYNC_HOST=10.20.0.15\n"
            f"DB_SYNC_USER=backup\n"
            f"DB_SYNC_PASS={db_pass}\n"
        ),
        os.path.join(archive, "2024-09-dispatch-summary.txt"): (
            "Alder Freight September 2024 Dispatch Rollup\n"
            "Prepared by: omar, lena\n"
            "Total manifests: 312\n"
        ),
    }
    for path, content in files.items():
        if os.path.exists(path):
            os.chmod(path, 0o644)
        with open(path, "w", encoding="utf-8") as f:
            f.write(content)
        os.chmod(path, 0o444)
        
class AlderFTPHandler(FTPHandler):
    passive_ports = range(30000, 30010)
    banner = "220 ftp01.alderfreight.local (Alder Freight Partner FTP) ready."

    def on_connect(self):
        self._gn_session = f"ftp-{uuid.uuid4().hex[:12]}"
        self._gn_start = time.time()
        self._gn_user = None
        write_log({
            "eventid": "ftp.connect",
            "session": self._gn_session,
            "src_ip": self.remote_ip,
            "src_port": self.remote_port,
            "dst_port": 21,
        })

    def on_disconnect(self):
        write_log({
            "eventid": "ftp.session.closed",
            "session": getattr(self, "_gn_session", None),
            "src_ip": self.remote_ip,
            "username": getattr(self, "_gn_user", None),
        })

    def _check_session_cap(self):
        if MAX_SESSION_SECONDS > 0 and (time.time() - getattr(self, "_gn_start", time.time())) > MAX_SESSION_SECONDS:
            self.respond("421 Session time limit reached.")
            self.close_when_done()
            return True
        return False

    def ftp_USER(self, line):
        if self._check_session_cap():
            return None
        self._gn_user = line
        write_log({
            "eventid": "ftp.command",
            "session": getattr(self, "_gn_session", None),
            "src_ip": self.remote_ip,
            "username": line,
            "command": f"USER {line}",
        })
        return super().ftp_USER(line)

    def ftp_PASS(self, line):
        if self._check_session_cap():
            return None
        write_log({
            "eventid": "ftp.command",
            "session": getattr(self, "_gn_session", None),
            "src_ip": self.remote_ip,
            "username": self._gn_user,
            "password": line,
            "command": "PASS ***",
        })
        return super().ftp_PASS(line)

    def on_login(self, username):
        self._gn_user = username
        write_log({
            "eventid": "ftp.login.success",
            "session": getattr(self, "_gn_session", None),
            "src_ip": self.remote_ip,
            "username": username,
            "password": self.password,
            "success": True,
        })

    def on_login_failed(self, username, password):
        write_log({
            "eventid": "ftp.login.failed",
            "session": getattr(self, "_gn_session", None),
            "src_ip": self.remote_ip,
            "username": username,
            "password": password,
            "success": False,
        })

    def ftp_CWD(self, path):
        if self._check_session_cap():
            return None
        write_log({
            "eventid": "ftp.command",
            "session": getattr(self, "_gn_session", None),
            "src_ip": self.remote_ip,
            "username": getattr(self, "_gn_user", None),
            "command": f"CWD {path}",
        })
        return super().ftp_CWD(path)

    def ftp_LIST(self, path):
        if self._check_session_cap():
            return None
        write_log({
            "eventid": "ftp.command",
            "session": getattr(self, "_gn_session", None),
            "src_ip": self.remote_ip,
            "username": getattr(self, "_gn_user", None),
            "command": f"LIST {path}".strip(),
        })
        return super().ftp_LIST(path)

    def ftp_NLST(self, path):
        if self._check_session_cap():
            return None
        write_log({
            "eventid": "ftp.command",
            "session": getattr(self, "_gn_session", None),
            "src_ip": self.remote_ip,
            "username": getattr(self, "_gn_user", None),
            "command": f"NLST {path}".strip(),
        })
        return super().ftp_NLST(path)

    def ftp_RETR(self, file):
        if self._check_session_cap():
            return None
        write_log({
            "eventid": "ftp.command",
            "session": getattr(self, "_gn_session", None),
            "src_ip": self.remote_ip,
            "username": getattr(self, "_gn_user", None),
            "command": f"RETR {file}",
        })
        return super().ftp_RETR(file)


class HealthHandler(BaseHTTPRequestHandler):
    def do_GET(self):
        if self.path == "/health":
            self.send_response(200)
            self.end_headers()
            self.wfile.write(b"ok\n")
        else:
            self.send_response(404)
            self.end_headers()

    def log_message(self, *args):
        pass


def main():
    populate_tree()
    tokens = load_tokens()
    ftp_tok = tokens.get("ht-ftp-partner-07", {})
    nas_tok = tokens.get("ht-nas-sync-05", {})

    # Read-only permissions ("elr" = change dir, list files, retrieve files only)
    authorizer = DummyAuthorizer()
    authorizer.add_anonymous(ROOT_DIR, perm="elr")
    authorizer.add_user(ftp_tok.get("username", "lena"), ftp_tok.get("value", "AlderPartner#2024"), ROOT_DIR, perm="elr")
    authorizer.add_user("backupsvc", nas_tok.get("value", "NasSync#Alder05"), ROOT_DIR, perm="elr")
    authorizer.add_user("admin", "admin", ROOT_DIR, perm="elr")

    handler = AlderFTPHandler
    handler.authorizer = authorizer
    handler.timeout = 120

    health_srv = HTTPServer(("0.0.0.0", HEALTH_PORT), HealthHandler)
    threading.Thread(target=health_srv.serve_forever, daemon=True).start()

    server = FTPServer(("0.0.0.0", FTP_PORT), handler)
    server.max_cons = 40
    server.max_cons_per_ip = 10
    print(f"ftp01 read-only FTP decoy listening on :{FTP_PORT} (root={ROOT_DIR})")
    server.serve_forever()


if __name__ == "__main__":
    main()
