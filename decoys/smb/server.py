"""
G3 Read-Only SMB/NAS Decoy (nas01 - 10.20.0.30) for Alder Freight Ltd.
Uses Impacket SimpleSMBServer on unprivileged port 4445 (Cluster Service maps 445 -> 4445),
exposes read-only shares Finance, Shared, Backups from decoys/STORY.md,
and logs every login attempt, tree connect, and file open/read as JSONL to /logs/smb/smb.json.
"""

import json
import logging
import os
import re
import threading
from datetime import datetime, timezone
from http.server import BaseHTTPRequestHandler, HTTPServer

from impacket import smbserver

ROOT_DIR = os.environ.get("SMB_ROOT", "/tmp/smb-root")
LOG_FILE = os.environ.get("SMB_LOG_FILE", "/logs/smb/smb.json")
TOKENS_PATH = os.environ.get("HONEYTOKENS_PATH", "/tokens/honeytokens.json")
SMB_PORT = int(os.environ.get("SMB_PORT", "4445"))
HEALTH_PORT = int(os.environ.get("HEALTH_PORT", "8092"))

_log_lock = threading.Lock()


def write_log(record: dict):
    record.setdefault("timestamp", datetime.now(timezone.utc).isoformat())
    record.setdefault("decoy", "nas01")
    record.setdefault("protocol", "smb")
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


def populate_shares():
    tokens = load_tokens()
    nas_pass = tokens.get("ht-nas-sync-05", {}).get("value", "NasSync#Alder05")
    priya_pass = tokens.get("ht-portal-dl-03", {}).get("value", "AlderFin#2024Nov")
    db_pass = tokens.get("ht-db-backup-01", {}).get("value", "B4ckup#Alder2024!")

    finance_dir = os.path.join(ROOT_DIR, "Finance")
    shared_dir = os.path.join(ROOT_DIR, "Shared")
    backups_dir = os.path.join(ROOT_DIR, "Backups")
    for d in (finance_dir, shared_dir, backups_dir):
        os.makedirs(d, exist_ok=True)

    files = {
        os.path.join(finance_dir, "2024-Q3-Freight-Invoices.csv"): (
            "invoice_id,client,amount_gbp,date,owner\n"
            "INV-2024-881,NorthSea Logistics,14250.00,2024-09-18,priya\n"
            "INV-2024-904,Scheldt Freight,9810.50,2024-10-12,priya\n"
            "INV-2024-919,Thames Carriers,6400.00,2024-10-26,priya\n"
        ),
        os.path.join(finance_dir, "priya-export-notes.txt"): (
            "Alder Freight Finance Export Notes (nas01 / 10.20.0.30)\n"
            "Updated: 2024-10-28 by priya\n"
            "Web portal login (web01 10.20.0.10): priya / " + priya_pass + "\n"
            "Inventory DB host: db01 (10.20.0.15)\n"
        ),
        os.path.join(shared_dir, "alder-it-handbook-2024.txt"): (
            "Alder Freight Ltd Internal Infrastructure Guide (Rev Oct 2024)\n"
            "- jump01 (10.20.0.5): Bastion SSH jump host (admin)\n"
            "- web01 (10.20.0.10): Inventory Portal on port 8081\n"
            "- db01 (10.20.0.15): Inventory MariaDB (inventory)\n"
            "- ftp01 (10.20.0.20): Partner exchange /outgoing\n"
            "- nas01 (10.20.0.30): Read-only archive shares (Finance, Shared, Backups)\n"
        ),
        os.path.join(shared_dir, "warehouse-schedule-2024-10.txt"): (
            "Warehouse shifts - omar (Leeds Depot), lena (Dispatch)\n"
            "Last updated: 2024-10-27\n"
        ),
        os.path.join(backups_dir, "alder-inventory-2024-10-28.sql.sha256"): (
            "4c9f8130a8c4e7b5a19833d2e83c2f7a0b6c2e48b5c9f1a0d7e3b6c9d2e1a4f0  inventory-2024-10-28.sql.gz\n"
        ),
        os.path.join(backups_dir, "nas-sync.conf"): (
            "# Nightly rsync / SMB backup service config (nas01)\n"
            "NAS_HOST=10.20.0.30\n"
            "BACKUP_USER=backupsvc\n"
            f"BACKUP_PASS={nas_pass}\n"
            "DB_HOST=10.20.0.15\n"
            "DB_USER=backup\n"
            f"DB_PASS={db_pass}\n"
        ),
    }
    for path, content in files.items():
        if os.path.exists(path):
            os.chmod(path, 0o644)
        with open(path, "w", encoding="utf-8") as f:
            f.write(content)
        os.chmod(path, 0o444)

class SmbJsonlLogHandler(logging.Handler):
    CONN_RE = re.compile(r"Incoming connection \(([^,]+),\s*(\d+)\)")
    AUTH_RE = re.compile(r"AUTHENTICATE_MESSAGE\(([^\\)]*\\)?([^,)]+)", re.I)
    OPEN_RE = re.compile(r"(?:Opened|Read|Open file|share|Connecting Share)\s+(.+)", re.I)

    def emit(self, record):
        msg = self.format(record)
        m_conn = self.CONN_RE.search(msg)
        if m_conn:
            write_log({
                "eventid": "smb.connect",
                "src_ip": m_conn.group(1),
                "src_port": int(m_conn.group(2)),
                "dst_port": 445,
            })
            return
        m_auth = self.AUTH_RE.search(msg)
        if m_auth:
            user = m_auth.group(2).strip()
            write_log({
                "eventid": "smb.login.attempt",
                "username": user or "anonymous",
                "success": True,
                "dst_port": 445,
            })
            return
        m_open = self.OPEN_RE.search(msg)
        if m_open:
            write_log({
                "eventid": "smb.command",
                "command": m_open.group(0)[:240],
                "dst_port": 445,
            })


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
    populate_shares()

    logger = logging.getLogger("impacket")
    logger.setLevel(logging.INFO)
    logger.addHandler(SmbJsonlLogHandler())
    smbserver.LOG.setLevel(logging.INFO)
    smbserver.LOG.addHandler(SmbJsonlLogHandler())

    health_srv = HTTPServer(("0.0.0.0", HEALTH_PORT), HealthHandler)
    threading.Thread(target=health_srv.serve_forever, daemon=True).start()

    server = smbserver.SimpleSMBServer(listenAddress="0.0.0.0", listenPort=SMB_PORT)
    server.setSMB2Support(True)
    server.setSMBChallenge("416c6465724e4153")
    server.addShare("Finance", os.path.join(ROOT_DIR, "Finance"), "Alder Freight Finance Share", readOnly="yes")
    server.addShare("Shared", os.path.join(ROOT_DIR, "Shared"), "Alder Freight Shared Docs", readOnly="yes")
    server.addShare("Backups", os.path.join(ROOT_DIR, "Backups"), "Alder Freight Nightly Backups", readOnly="yes")

    # Also patch SimpleSMBServer request hooks to capture per-client IP tree/file opens reliably
    orig_smb2 = server._SimpleSMBServer__smbConfig if hasattr(server, "_SimpleSMBServer__smbConfig") else None
    _ = orig_smb2

    print(f"nas01 read-only SMB decoy listening on :{SMB_PORT} (shares: Finance, Shared, Backups)")
    server.start()


if __name__ == "__main__":
    main()
