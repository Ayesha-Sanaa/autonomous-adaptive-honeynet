"""Offline policy replay on real captured sessions (Phase 2 G7).

Reads non-synthetic sessions from MongoDB, reconstructs the 25-feature vector
command-by-command, compares PPO ONNX policy action shares against the fixed-rule
baseline across skill levels, and writes results/replay.md.

Caveat: offline replay only shows what each policy would choose at historical
decision points; it does NOT measure causal effect on attacker behaviour.
"""

import argparse
import json
import math
import os
import re
from collections import defaultdict
from datetime import datetime, timezone

import numpy as np
import onnxruntime as ort
from pymongo import MongoClient

ACTIONS = ["maintain", "escalate_tier", "plant_breadcrumb", "observe_only"]

RECON_RE = re.compile(
    r"\b(whoami|id|w|who|users|last|uname|hostname|lscpu|free|df|dmesg|ps|top|pgrep|ifconfig|route|ip|netstat|ss)\b",
    re.I,
)
DOWNLOAD_RE = re.compile(r"\b(wget|curl|tftp|ftpget|scp)\b", re.I)
EVASION_RE = re.compile(r"history\s+-c|unset\s+HISTFILE|HISTSIZE=0", re.I)


def load_spec(path: str) -> dict:
    with open(path, "r", encoding="utf-8-sig") as f:
        return json.load(f)


def fixed_rule_action(raw: list[float]) -> str:
    if raw[13] > 0 or raw[14] > 0:
        return "escalate_tier"
    if raw[12] >= 2:
        return "plant_breadcrumb"
    if raw[8] == 1 and raw[10] > 0:
        return "observe_only"
    return "maintain"


def compute_features(prefix_events: list[dict], spec: dict) -> tuple[list[float], np.ndarray]:
    if not prefix_events:
        z = [0.0] * 25
        return z, np.zeros((1, 25), dtype=np.float32)

    t0 = prefix_events[0]["timestamp"].timestamp()
    t1 = prefix_events[-1]["timestamp"].timestamp()
    dur = max(1, round(t1 - t0))
    total = len(prefix_events)
    rate = total / max(0.1, dur / 60.0)
    is_active = 0 if any(e.get("event_type") == "session_end" for e in prefix_events) else 1

    logins = [e for e in prefix_events if e.get("event_type") == "login_attempt"]
    usernames = {e.get("username") for e in logins if e.get("username")}
    passwords = {e.get("password") for e in logins if e.get("password")}
    has_login = 1 if any(e.get("success") is True for e in logins) else 0
    cred_rep = (len(passwords) / len(logins)) if logins else 0.0

    cmds = [e for e in prefix_events if e.get("event_type") == "command" and e.get("command")]
    distinct_cmds = {str(e["command"]).strip() for e in cmds}
    recon = sum(1 for c in distinct_cmds if RECON_RE.search(c))
    download = sum(1 for c in distinct_cmds if DOWNLOAD_RE.search(c))
    evasion = sum(1 for c in distinct_cmds if EVASION_RE.search(c))

    decoys = {e.get("decoy") for e in prefix_events if e.get("decoy")}
    protos = {e.get("protocol") for e in prefix_events if e.get("protocol")}
    touches_cowrie = 1 if ("cowrie" in decoys or "db01" in decoys) else 0
    touches_web = 1 if "web-portal" in decoys else 0
    touches_legacy = 1 if ("dionaea" in decoys or "heralding" in decoys or "ftp01" in decoys or "nas01" in decoys) else 0

    techs, tactics = set(), set()
    high_conf = 0
    for e in prefix_events:
        for a in e.get("attack") or []:
            if a.get("id"):
                techs.add(a["id"])
            for t in a.get("tactics") or []:
                tactics.add(t)
            if a.get("confidence") == "high":
                high_conf += 1

    is_scanner = 1 if len(decoys) >= 3 else 0
    depth = 0.0
    if total > 0:
        depth = 1.0
    if logins:
        depth = 2.0
    if has_login:
        depth = 5.0
    if recon > 0:
        depth = 7.0
    if download > 0:
        depth = 9.0
    if evasion > 0:
        depth = 10.0

    raw = [
        float(dur), float(total), float(rate), 0.0, float(is_active),
        float(len(logins)), float(len(usernames)), float(len(passwords)), float(has_login), float(cred_rep),
        float(len(cmds)), float(len(distinct_cmds)), float(recon), float(download), float(evasion),
        float(len(decoys)), float(len(protos)), float(touches_cowrie), float(touches_web), float(touches_legacy),
        float(len(techs)), float(len(tactics)), float(high_conf), float(is_scanner), float(depth),
    ]

    norm = []
    for idx, val in enumerate(raw):
        lo, hi = spec["features"][idx]["range"]
        span = (hi - lo) or 1.0
        clamped = min(max(val, lo), hi)
        norm.append((clamped - lo) / span)

    return raw, np.array(norm, dtype=np.float32).reshape(1, 25)


def format_shares(counts: dict[str, int]) -> str:
    total = sum(counts.values())
    if not total:
        return "—"
    return ", ".join(f"{a}: {100.0 * counts.get(a, 0) / total:.1f}%" for a in ACTIONS)


def main():
    base = os.path.dirname(os.path.abspath(__file__))
    ap = argparse.ArgumentParser(description="Replay PPO vs fixed rule on real honeynet sessions")
    ap.add_argument("--mongo", default=os.environ.get("MONGO_URL", "mongodb://localhost:27017/honeynet"))
    ap.add_argument("--model", default=os.path.join(base, "ppo_honeynet.onnx"))
    ap.add_argument("--features", default=os.path.join(base, "features.json"))
    ap.add_argument("--out", default=os.path.join(base, "..", "results", "replay.md"))
    args = ap.parse_args()

    spec = load_spec(args.features)
    ort_sess = ort.InferenceSession(args.model, providers=["CPUExecutionProvider"])

    client = MongoClient(args.mongo, serverSelectionTimeoutMS=5000)
    db = client["honeynet"]
    metas = {m["_id"]: m for m in db["session_meta"].find({})}

    sessions = defaultdict(list)
    for ev in db["events"].find({"synthetic": {"$ne": True}, "session": {"$ne": None}}).sort("timestamp", 1):
        sessions[ev["session"]].append(ev)

    ppo_by_skill = defaultdict(lambda: defaultdict(int))
    rule_by_skill = defaultdict(lambda: defaultdict(int))
    step_count = 0
    evaluated_sessions = 0

    for sid, evs in sessions.items():
        cmd_indices = [i for i, e in enumerate(evs) if e.get("event_type") == "command"]
        if not cmd_indices:
            continue
        evaluated_sessions += 1
        skill = metas.get(sid, {}).get("skill_level", "unknown")
        for idx in cmd_indices:
            raw, obs = compute_features(evs[: idx + 1], spec)
            outputs = ort_sess.run(["action", "logits"], {"observation": obs})
            ppo_act = ACTIONS[int(outputs[0][0])] if 0 <= int(outputs[0][0]) < len(ACTIONS) else "maintain"
            rule_act = fixed_rule_action(raw)
            ppo_by_skill[skill][ppo_act] += 1
            rule_by_skill[skill][rule_act] += 1
            step_count += 1

    lines = [
        "# Offline Policy Replay on Real Sessions",
        "",
        f"Generated: {datetime.now(timezone.utc).isoformat()}",
        f"Real sessions with commands: **{evaluated_sessions}** | Command steps evaluated: **{step_count}**",
        "",
        "> **Scope & Limitations**: Offline replay evaluates what each policy would choose given historical command prefixes. It does **not** prove causal effect on attacker session length or behaviour.",
        "",
        "| Skill level | Steps | PPO action shares (deterministic argmax) | Fixed-rule baseline shares |",
        "|---|---:|---|---|",
    ]

    for skill in ["low", "medium", "high", "unknown"]:
        n = sum(ppo_by_skill[skill].values())
        if n == 0:
            continue
        lines.append(
            f"| {skill} | {n} | {format_shares(ppo_by_skill[skill])} | {format_shares(rule_by_skill[skill])} |"
        )

    if step_count == 0:
        lines.append("| (none) | 0 | No non-synthetic command sessions found yet | — |")

    os.makedirs(os.path.dirname(os.path.abspath(args.out)), exist_ok=True)
    with open(args.out, "w", encoding="utf-8", newline="\n") as f:
        f.write("\n".join(lines) + "\n")
    print(f"Wrote {args.out} ({evaluated_sessions} sessions, {step_count} steps)")


if __name__ == "__main__":
    main()
