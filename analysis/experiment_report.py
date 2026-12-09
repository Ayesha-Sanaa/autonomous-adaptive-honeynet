"""
Experiment Analysis & Report Generator (Pilot & Full Lab).
Reads session events + adaptive_decisions + session_meta from MongoDB (or JSON export),
filters cleanly by time window (--since / --until) and minimum activity (--min-events /
--exclude-empty) so old kubelet/readiness probe sessions are excluded, computes metrics per
arm, 95% bootstrap CIs, Mann-Whitney U tests, rank-biserial effect sizes, and saves:
  - results/raw.csv (or <prefix>_raw.csv)
  - results/summary.md (or <prefix>_summary.md)
  - results/arm_comparison.png (if matplotlib available)
"""

import argparse
import csv
import json
import math
import os
import random
import re
from collections import defaultdict
from datetime import datetime, timezone

FILE_READ_RE = re.compile(r"\b(?:cat|head|tail|less|more|get|retr)\s+(\S+)", re.IGNORECASE)


def parse_iso(s: str):
    if not s:
        return None
    val = s.strip()
    if val.endswith("Z"):
        val = val[:-1] + "+00:00"
    dt = datetime.fromisoformat(val)
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc)


def to_utc(dt):
    if dt is None:
        return None
    if isinstance(dt, str):
        return parse_iso(dt)
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc)


def bootstrap_ci(vals, n_boot=2000, seed=42):
    if not vals:
        return (0.0, 0.0, 0.0)
    mean = sum(vals) / len(vals)
    if len(vals) == 1:
        return (mean, mean, mean)
    rng = random.Random(seed)
    means = []
    n = len(vals)
    for _ in range(n_boot):
        sample = [vals[rng.randrange(n)] for _ in range(n)]
        means.append(sum(sample) / n)
    means.sort()
    return (mean, means[int(0.025 * n_boot)], means[int(0.975 * n_boot)])


def mann_whitney_u(x, y):
    if not x or not y:
        return (None, None, None)
    try:
        from scipy.stats import mannwhitneyu
        res = mannwhitneyu(x, y, alternative="two-sided")
        u, p = float(res.statistic), float(res.pvalue)
    except Exception:
        u = 0.0
        for a in x:
            for b in y:
                if a > b:
                    u += 1.0
                elif a == b:
                    u += 0.5
        n1, n2 = len(x), len(y)
        mu = n1 * n2 / 2.0
        sd = math.sqrt(n1 * n2 * (n1 + n2 + 1) / 12.0) or 1.0
        z = abs(u - mu) / sd
        p = math.erfc(z / math.sqrt(2.0))
    r_rb = (2.0 * u) / (len(x) * len(y)) - 1.0
    return (round(u, 2), round(p, 5), round(r_rb, 3))


def extract_rows_from_mongo(
    mongo_url: str,
    since_dt=None,
    until_dt=None,
    min_events: int = 1,
    exclude_empty: bool = True,
):
    from pymongo import MongoClient

    client = MongoClient(mongo_url)
    db = client["honeynet"]
    metas = {m["_id"]: m for m in db["session_meta"].find({})}
    decisions_by_sess = defaultdict(list)
    for d in db["adaptive_decisions"].find({}):
        if d.get("session"):
            decisions_by_sess[d["session"]].append(d)

    query = {"session": {"$ne": None}, "synthetic": {"$ne": True}}
    if since_dt or until_dt:
        ts_q = {}
        if since_dt:
            ts_q["$gte"] = since_dt
        if until_dt:
            ts_q["$lte"] = until_dt
        query["timestamp"] = ts_q

    events_by_sess = defaultdict(list)
    for e in db["events"].find(query):
        events_by_sess[e["session"]].append(e)

    rows = []
    skipped_probes = 0
    for sid, evs in events_by_sess.items():
        evs.sort(key=lambda e: e.get("timestamp"))
        if len(evs) < min_events:
            skipped_probes += 1
            continue
        logins = [e for e in evs if e.get("event_type") == "login_attempt"]
        cmds = [e["command"].strip() for e in evs if e.get("event_type") == "command" and e.get("command")]
        if exclude_empty and not cmds and not logins:
            skipped_probes += 1
            continue

        norm_cmds = {
            c.split()[0] + (" " + c.split()[1] if len(c.split()) > 1 else "")
            for c in cmds
            if c
        }
        files = set()
        for c in cmds:
            for m in FILE_READ_RE.findall(c):
                files.add(m)
        techs = {a["id"] for e in evs for a in (e.get("attack") or []) if a.get("id")}
        ht_hits = sum(1 for e in evs if e.get("honeytoken"))
        meta = metas.get(sid, {})
        decs = decisions_by_sess.get(sid, [])
        arm = meta.get("arm") or next((d.get("arm") for d in decs if d.get("arm")), None) or "unknown"
        dur = 0.0
        t0 = to_utc(evs[0].get("timestamp"))
        t1 = to_utc(evs[-1].get("timestamp"))
        if len(evs) >= 2 and t0 and t1:
            dur = max(0.0, round((t1 - t0).total_seconds(), 2))
        rows.append({
            "session": sid,
            "arm": str(arm),
            "skill_level": str(meta.get("skill_level") or "unknown"),
            "distinct_commands": len(norm_cmds),
            "total_commands": len(cmds),
            "distinct_techniques": len(techs),
            "files_opened": len(files),
            "duration_s": dur,
            "honeytoken_hits": ht_hits,
            "start": t0.isoformat() if t0 else "",
        })
    return rows, skipped_probes


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--mongo", default="mongodb://localhost:27017")
    ap.add_argument("--json", default="", help="Optional pre-exported JSON array of session rows")
    ap.add_argument("--out-dir", default="results")
    ap.add_argument("--prefix", default="", help="Optional filename prefix (e.g. 'pilot_' or 'lab_')")
    ap.add_argument("--label", default="GuardNet Experiment", help="Report heading label")
    ap.add_argument("--since", default="", help="ISO-8601 UTC start bound (inclusive)")
    ap.add_argument("--until", default="", help="ISO-8601 UTC end bound (inclusive)")
    ap.add_argument("--min-events", type=int, default=2, help="Ignore sessions with fewer events")
    ap.add_argument("--include-empty", action="store_true", help="Include 0-login/0-command probe sessions")
    args = ap.parse_args()

    since_dt = parse_iso(args.since) if args.since else None
    until_dt = parse_iso(args.until) if args.until else None
    exclude_empty = not args.include_empty

    os.makedirs(args.out_dir, exist_ok=True)
    skipped_probes = 0
    if args.json:
        with open(args.json, "r", encoding="utf-8") as f:
            rows = json.load(f)
    else:
        rows, skipped_probes = extract_rows_from_mongo(
            args.mongo,
            since_dt=since_dt,
            until_dt=until_dt,
            min_events=args.min_events,
            exclude_empty=exclude_empty,
        )

    raw_csv = os.path.join(args.out_dir, f"{args.prefix}raw.csv")
    fields = [
        "session",
        "arm",
        "skill_level",
        "distinct_commands",
        "total_commands",
        "distinct_techniques",
        "files_opened",
        "duration_s",
        "honeytoken_hits",
        "start",
    ]
    with open(raw_csv, "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=fields)
        w.writeheader()
        for r in rows:
            w.writerow({k: r.get(k, 0) for k in fields})

    by_arm = defaultdict(list)
    for r in rows:
        by_arm[str(r.get("arm") or "unknown")].append(r)

    metrics = ["distinct_commands", "distinct_techniques", "files_opened", "duration_s", "honeytoken_hits"]
    lines = [
        f"# {args.label} Summary\n",
        f"- Source: **Real Lab Sessions** (synthetic/simulator sessions excluded)\n",
        f"- Time window: `{args.since or 'beginning'}` to `{args.until or 'latest'}`\n",
        f"- Total sessions analyzed: **{len(rows)}** (filtered empty/probe sessions skipped: {skipped_probes})\n\n",
        "| Arm | N | Distinct Cmds (95% CI) | Techniques (95% CI) | Files Opened (95% CI) | Duration s (95% CI) |\n",
        "|---|---:|---|---|---|---|\n",
    ]

    for arm in sorted(by_arm.keys()):
        grp = by_arm[arm]
        cells = []
        for m in ["distinct_commands", "distinct_techniques", "files_opened", "duration_s"]:
            mean, lo, hi = bootstrap_ci([float(r[m]) for r in grp])
            cells.append(f"{mean:.2f} [{lo:.2f}, {hi:.2f}]")
        lines.append(f"| `{arm}` | {len(grp)} | " + " | ".join(cells) + " |\n")

    if "C_ppo" in by_arm:
        lines.append("\n## Mann-Whitney U Tests vs `C_ppo`\n\n")
        for base in ["A_maintain", "B_fixed_rule"]:
            if base not in by_arm:
                continue
            lines.append(f"### `C_ppo` vs `{base}`\n")
            for m in metrics:
                u, p, r_rb = mann_whitney_u(
                    [float(x[m]) for x in by_arm["C_ppo"]],
                    [float(x[m]) for x in by_arm[base]],
                )
                lines.append(f"- `{m}`: U={u}, p={p}, rank-biserial r={r_rb}\n")

    summary_path = os.path.join(args.out_dir, f"{args.prefix}summary.md")
    with open(summary_path, "w", encoding="utf-8") as f:
        f.writelines(lines)

    try:
        import matplotlib.pyplot as plt
        arms = sorted(by_arm.keys())
        if arms:
            fig, ax = plt.subplots(figsize=(7, 4))
            means = [sum(r["distinct_commands"] for r in by_arm[a]) / len(by_arm[a]) for a in arms]
            ax.bar(arms, means)
            ax.set_ylabel("Mean distinct commands / session")
            ax.set_title(args.label)
            fig.tight_layout()
            fig.savefig(os.path.join(args.out_dir, f"{args.prefix}arm_comparison.png"), dpi=150)
            plt.close(fig)
    except Exception:
        pass

    print(f"Wrote {raw_csv} and {summary_path} ({len(rows)} rows, skipped {skipped_probes} empty/probe sessions)")


if __name__ == "__main__":
    main()
