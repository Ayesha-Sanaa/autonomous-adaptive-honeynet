"""
S2 Cowrie live actuation helper.
Loaded by patched honeypot.py to read /actions/<session>.json, apply live session
effects on the virtual filesystem (or non-blocking Twisted delay), and log proof to
/cowrie/cowrie-git/var/log/cowrie/actuation.json.
"""

import json
import os
import random
import time
from datetime import datetime, timezone

ACTIONS_DIR = os.environ.get("ACTIONS_DIR", "/actions")
ACTUATION_LOG = os.environ.get(
    "ACTUATION_LOG", "/cowrie/cowrie-git/var/log/cowrie/actuation.json"
)
MAX_SESSION_SECONDS = int(os.environ.get("COWRIE_MAX_SESSION_SECONDS", "600") or "600")


def _safe_session(session_id: str) -> str:
    cleaned = "".join(
        ch if (ch.isalnum() or ch in "._-") else "_" for ch in str(session_id or "")
    )
    return (cleaned or "unknown")[:64]


def _ensure_parent_dirs(fs, path: str, uid: int = 1001, gid: int = 1001):
    parts = [p for p in path.split("/") if p][:-1]
    cur = ""
    for p in parts:
        cur = f"{cur}/{p}"
        if not fs.exists(cur):
            fs.mkdir(cur, uid, gid, 4096, 0o40755)


def _write_virtual_file(fs, path: str, content: str, uid: int = 1001, gid: int = 1001):
    data = content.encode("utf-8") if isinstance(content, str) else content
    _ensure_parent_dirs(fs, path, uid=uid, gid=gid)
    if fs.exists(path):
        fobj = fs.getfile(path)
        # Update Cowrie A_CONTENTS (index 7) and A_SIZE (index 4)
        fobj[7] = data
        fobj[4] = len(data)
        fobj[6] = time.time()
    else:
        fs.mkfile(path, uid, gid, len(data), 0o100644)
        fobj = fs.getfile(path)
        fobj[7] = data


def _append_virtual_file(fs, path: str, extra: str, uid: int = 1001, gid: int = 1001):
    existing = b""
    if fs.exists(path):
        fobj = fs.getfile(path)
        if isinstance(fobj[7], (bytes, bytearray)):
            existing = bytes(fobj[7])
    _write_virtual_file(fs, path, existing.decode("utf-8", "ignore") + extra, uid=uid, gid=gid)


def _log_actuation(session: str, action: str, seq, effect: dict):
    record = {
        "eventid": "cowrie.actuation.applied",
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "session": str(session),
        "action": str(action),
        "seq": seq,
        "effect": effect,
        "verified": True,
    }
    try:
        os.makedirs(os.path.dirname(ACTUATION_LOG), exist_ok=True)
        with open(ACTUATION_LOG, "a", encoding="utf-8") as f:
            f.write(json.dumps(record) + "\n")
    except Exception:
        pass


def _log_error(err: Exception, session: str = "unknown"):
    record = {
        "eventid": "cowrie.actuation.error",
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "session": str(session),
        "error": f"{type(err).__name__}: {err}",
    }
    try:
        os.makedirs(os.path.dirname(ACTUATION_LOG), exist_ok=True)
        with open(ACTUATION_LOG, "a", encoding="utf-8") as f:
            f.write(json.dumps(record) + "\n")
    except Exception:
        pass


def _get_session_id(shell) -> str:
    proto = getattr(shell, "protocol", None)
    events = getattr(proto, "events", None)
    ident = getattr(events, "identity", None)
    if isinstance(ident, dict) and ident.get("session"):
        return str(ident["session"])
    get_pt = getattr(proto, "getProtoTransport", None)
    if callable(get_pt):
        try:
            pt = get_pt()
            tid = getattr(getattr(pt, "transport", None), "transportId", None) or getattr(pt, "transportId", None)
            if tid:
                return str(tid)
        except Exception:
            pass
    for obj in (proto, getattr(proto, "transport", None)):
        tid = getattr(obj, "transportId", None)
        if tid:
            return str(tid)
    sno = getattr(proto, "sessionno", None)
    return str(sno) if sno is not None else "unknown"


def consume_and_apply(shell):
    """
    Inspect /actions/<session>.json for the active Cowrie shell.
    Enforces MAX_SESSION_SECONDS total session cap.
    Returns delay_seconds (float) if observe_only delay should be scheduled.
    """
    sid = "unknown"
    try:
        sid = _get_session_id(shell)
        now_s = time.time()
        started_at = getattr(shell, "_guardnet_started_at", None)
        if started_at is None:
            shell._guardnet_started_at = now_s
        elif MAX_SESSION_SECONDS > 0 and (now_s - started_at) >= MAX_SESSION_SECONDS:
            _log_actuation(
                sid,
                "session_limit",
                None,
                {"type": "max_session_duration_reached", "max_s": MAX_SESSION_SECONDS},
            )
            term = getattr(getattr(shell, "protocol", None), "terminal", None)
            if term and callable(getattr(term, "loseConnection", None)):
                term.loseConnection()
            else:
                tr = getattr(getattr(shell, "protocol", None), "transport", None)
                if tr and callable(getattr(tr, "loseConnection", None)):
                    tr.loseConnection()
            return 0.0

        cmdpending = getattr(shell, "cmdpending", None) or []
        cur_cmd_id = id(cmdpending[0]) if cmdpending else None
        if cur_cmd_id is not None and getattr(shell, "_guardnet_delayed_cmd_id", None) == cur_cmd_id:
            return 0.0

        action_path = os.path.join(ACTIONS_DIR, f"{_safe_session(sid)}.json")
        if not os.path.exists(action_path):
            return 0.0

        with open(action_path, "r", encoding="utf-8") as f:
            data = json.load(f)

        seq = data.get("seq")
        action = data.get("action", "maintain")
        last_seq = getattr(shell, "_guardnet_last_seq", None)
        if seq is not None and last_seq == seq and action != "observe_only":
            return 0.0
        shell._guardnet_last_seq = seq

        fs = getattr(shell.protocol, "fs", None)
        delay = 0.0

        if action == "observe_only":
            if cur_cmd_id is not None:
                shell._guardnet_delayed_cmd_id = cur_cmd_id
            delay = round(random.uniform(0.3, 1.2), 3)
            _log_actuation(sid, action, seq, {"type": "delay", "delay_s": delay})
        elif action == "plant_breadcrumb" and fs is not None:
            planted_path = str(data.get("planted_path") or "/home/admin/.aws/credentials")
            if not planted_path.startswith("/home/"):
                planted_path = "/home/admin/.aws/credentials"
            if fs.exists(planted_path):
                suffix = str(seq) if seq is not None else "1"
                candidate = f"{planted_path}.{suffix}"
                idx = 1
                while fs.exists(candidate):
                    idx += 1
                    candidate = f"{planted_path}.{suffix}.{idx}"
                planted_path = candidate
            token_val = data.get("token_value") or "AKIAALDER7FAKE9TOKEN"
            token_id = data.get("token_id") or "ht-aws-key-04"
            token_kind = str(data.get("token_kind") or "api_key")
            token_user = str(data.get("token_username") or "backupsvc")
            if ".aws" in planted_path:
                content = (
                    "[default]\n"
                    f"aws_access_key_id = {token_val}\n"
                    "aws_secret_access_key = alder-decoy-secret-not-real\n"
                )
            elif token_kind == "credential" or "nas" in planted_path:
                content = (
                    "# Alder Freight NAS sync credentials\n"
                    "NAS_HOST=10.20.0.30\n"
                    f"NAS_USER={token_user}\n"
                    f"NAS_PASS={token_val}\n"
                )
            else:
                content = (
                    "# Alder Freight ops deploy token\n"
                    f"DEPLOY_USER={token_user}\n"
                    f"DEPLOY_TOKEN={token_val}\n"
                )
            _write_virtual_file(fs, planted_path, content)
            _log_actuation(
                sid,
                action,
                seq,
                {"type": "breadcrumb_planted", "path": planted_path, "token_id": token_id},
            )
        elif action == "escalate_tier" and fs is not None:
            notes_path = "/opt/inventory-app/deploy-notes.txt"
            _write_virtual_file(
                fs,
                notes_path,
                "Alder Freight DB migration notes (2024-10-28):\n"
                "Primary inventory DB: db01 (10.20.0.15:3306)\n"
                "Nightly dump script: /home/admin/backup.sh\n",
                uid=0,
                gid=0,
            )
            _append_virtual_file(
                fs,
                "/home/admin/.bash_history",
                "mysql -h 10.20.0.15 -u backup -p inventory -e 'SHOW TABLES;'\n",
            )
            _log_actuation(
                sid,
                action,
                seq,
                {"type": "tier_escalated", "exposed_path": notes_path},
            )
        else:
            _log_actuation(sid, "maintain", seq, {"type": "baseline_maintained"})

        return delay
    except Exception as err:
        _log_error(err, sid)
        return 0.0
