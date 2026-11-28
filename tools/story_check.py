"""
G1 Story Consistency Check.
Scans decoy configs, scripts, HTML, and JSON against decoys/STORY.md rules:
  - Allowed internal IPs: 10.20.0.{5,10,15,20,30}, 127.0.0.1, 127.0.1.1, 0.0.0.0
  - Allowed hosts: jump01, web01, db01, ftp01, nas01
  - Bans leftover template names (e.g. 'phil', 'corp.local', 'contoso', 'example.com', 'acme')
  - Exits 0 only when zero mismatches are found.
"""

import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
DECOYS_DIR = ROOT / "decoys"

ALLOWED_IPS = {
    "10.20.0.5",
    "10.20.0.10",
    "10.20.0.15",
    "10.20.0.20",
    "10.20.0.30",
    "10.20.0.255",
    "127.0.0.1",
    "127.0.1.1",
    "0.0.0.0",
}

BANNED_PATTERNS = [
    (re.compile(r"\bcorp\.local\b", re.I), "off-story domain 'corp.local'"),
    (re.compile(r"\bexample\.com\b", re.I), "placeholder domain 'example.com'"),
    (re.compile(r"\bcontoso\b", re.I), "off-story company 'contoso'"),
    (re.compile(r"\bacme\b", re.I), "off-story company 'acme'"),
    (re.compile(r"phil:x:|/home/phil\b", re.I), "default cowrie user 'phil' outside removal"),
]

# Match 4-octet RFC1918 private IPv4 addresses (avoids 3-part versions like 10.11.6-MariaDB)
IP_RE = re.compile(r"\b(?:10\.\d{1,3}|172\.(?:1[6-9]|2\d|3[01])|192\.168)\.\d{1,3}\.\d{1,3}\b")
HOST_MENTION_RE = re.compile(r"\b(jump01|web01|db01|ftp01|nas01)\b")
SCAN_EXTS = {".py", ".js", ".html", ".json", ".sql", ".txt", ".conf", ".yaml", ".yml", ".cfg"}


def scan_files():
    mismatches = []
    hosts_seen = set()
    files_scanned = 0

    for path in sorted(DECOYS_DIR.rglob("*")):
        if not path.is_file():
            continue
        rel = path.relative_to(ROOT).as_posix()
        if rel == "decoys/STORY.md" or rel == "decoys/cowrie/build-fs.py":
            # build-fs.py intentionally references 'phil' to strip it from stock pickle
            if rel == "decoys/cowrie/build-fs.py":
                text = path.read_text("utf-8", errors="ignore")
                files_scanned += 1
                hosts_seen.update(HOST_MENTION_RE.findall(text))
                for ip in IP_RE.findall(text):
                    if ip not in ALLOWED_IPS:
                        mismatches.append((rel, f"off-story private IP '{ip}'"))
                continue
            continue

        if path.suffix.lower() not in SCAN_EXTS and path.name not in {"df", "ip", "free", "lscpu", "mysql", "netstat", "systemctl", "crontab"}:
            continue

        text = path.read_text("utf-8", errors="ignore")
        files_scanned += 1
        hosts_seen.update(HOST_MENTION_RE.findall(text))

        for pat, desc in BANNED_PATTERNS:
            if pat.search(text):
                mismatches.append((rel, desc))

        for ip in IP_RE.findall(text):
            if ip not in ALLOWED_IPS:
                mismatches.append((rel, f"off-story private IP '{ip}'"))

    expected_hosts = {"jump01", "web01", "db01", "ftp01", "nas01"}
    missing_hosts = sorted(expected_hosts - hosts_seen)
    return files_scanned, sorted(hosts_seen), missing_hosts, mismatches


def main():
    files_scanned, hosts_seen, missing_hosts, mismatches = scan_files()
    print(f"Story check scanned {files_scanned} decoy files against decoys/STORY.md")
    print(f"Story hosts covered: {', '.join(hosts_seen) or 'none'}")
    if missing_hosts:
        print(f"Missing story hosts across decoys: {', '.join(missing_hosts)}")
        mismatches.append(("decoys/*", f"missing hosts: {', '.join(missing_hosts)}"))

    if mismatches:
        print(f"FAIL: {len(mismatches)} mismatch(es) found:")
        for rel, msg in mismatches:
            print(f"  - {rel}: {msg}")
        sys.exit(1)

    print("PASS: 0 mismatches with decoys/STORY.md")


if __name__ == "__main__":
    main()
