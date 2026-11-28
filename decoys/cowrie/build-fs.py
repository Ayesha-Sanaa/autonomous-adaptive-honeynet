"""
Build custom Cowrie pickle filesystem aligned with decoys/STORY.md.
Supports --host (or COWRIE_HONEYPOT_HOSTNAME) for 'jump01' (default) and 'db01' (lateral target).
"""

import argparse
import json
import os
import pickle
import time

SRC = "/cowrie/cowrie-git/src/cowrie/data/fs.pickle"
DST = "/fs/custom-fs.pickle"
NOW = time.time()
DAY = 86400

TOKEN_CANDIDATES = [
    "/tokens/honeytokens.json",
    "/scripts/honeytokens.json",
    os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "honeytokens.json"),
    "/decoys/honeytokens.json",
]


def load_tokens():
    for path in TOKEN_CANDIDATES:
        if os.path.exists(path):
            with open(path, "r", encoding="utf-8") as f:
                data = json.load(f)
            return {t["id"]: t for t in data.get("tokens", [])}
    return {}


def child(node, name):
    for c in node[7]:
        if c[0] == name:
            return c
    return None


def remove_child(node, name):
    c = child(node, name)
    if c:
        node[7].remove(c)
        return True
    return False


def add_dir(parent, name, uid, gid, mode=0o40755, age=30):
    existing = child(parent, name)
    if existing:
        return existing
    node = [name, 1, uid, gid, 4096, mode, NOW - age * DAY, [], None, None]
    parent[7].append(node)
    return node


def add_file(parent, name, data, uid, gid, mode=0o100644, age=10, size=None):
    if isinstance(data, str):
        data = data.encode()
    old = child(parent, name)
    if old:
        parent[7].remove(old)
    node = [
        name,
        2,
        uid,
        gid,
        size if size is not None else len(data),
        mode,
        NOW - age * DAY,
        data,
        None,
        None,
    ]
    parent[7].append(node)
    return node


def ensure_path(root, parts, uid=0, gid=0):
    node = root
    for p in parts:
        node = add_dir(node, p, uid, gid)
    return node


def build_filesystem(host: str, src_path: str = SRC, dst_path: str = DST):
    tokens = load_tokens()
    db_backup_pass = tokens.get("ht-db-backup-01", {}).get("value", "B4ckup#Alder2024!")
    app_db_pass = tokens.get("ht-app-db-02", {}).get("value", "InvSvc!94Alder")
    nas_sync_pass = tokens.get("ht-nas-sync-05", {}).get("value", "NasSync#Alder05")

    with open(src_path, "rb") as f:
        fs = pickle.load(f, encoding="utf8")

    home = child(fs, "home")
    if home:
        remove_child(home, "phil")

    users = [
        ("admin", 1001),
        ("ubuntu", 1002),
        ("pi", 1003),
        ("user", 1004),
        ("test", 1005),
    ]
    if host == "db01":
        users.append(("backup", 1006))

    passwd = child(child(fs, "etc"), "passwd")
    if passwd and isinstance(passwd[7], bytes):
        lines = [
            ln for ln in passwd[7].decode().splitlines()
            if ln.strip() and not ln.startswith("phil:")
        ]
        text = "\n".join(lines) + "\n"
        for user, uid in users:
            if f"{user}:x:" not in text:
                text += f"{user}:x:{uid}:{uid}:,,,:/home/{user}:/bin/bash\n"
        passwd[7] = text.encode()
        passwd[4] = len(passwd[7])

    etc = child(fs, "etc")
    if etc:
        add_file(etc, "hostname", f"{host}\n", 0, 0, age=280)
        add_file(
            etc,
            "hosts",
            f"127.0.0.1\tlocalhost\n"
            f"127.0.1.1\t{host}.alderfreight.local\t{host}\n"
            "10.20.0.5\tjump01\n"
            "10.20.0.10\tweb01\n"
            "10.20.0.15\tdb01\n"
            "10.20.0.20\tftp01\n"
            "10.20.0.30\tnas01\n",
            0,
            0,
            age=200,
        )

    notes_jump = """TODO - Alder Freight IT (jump01)
- rotate the backup user password (still the old one on db01 10.20.0.15)
- move the nightly dump to the new NAS (nas01 10.20.0.30)
- ask Priya about the VPN profile renewal
- patch openssl on jump01 (maintenance window on saturday)
"""

    notes_db = """TODO - Alder Freight DB Server (db01)
- verified nightly read-only dumps of inventory DB (last run 2024-10-28)
- sync snapshots to nas01 (10.20.0.30) using backupsvc
- keep FILE privilege revoked for backup account
"""

    backup_sh = f"""#!/bin/bash
# nightly dump of the inventory db on db01, then copy to nas01
DB_HOST=10.20.0.15
DB_USER=backup
DB_PASS='{db_backup_pass}'
mysqldump -h $DB_HOST -u $DB_USER -p"$DB_PASS" inventory | gzip > /var/backups/inventory-$(date +%F).sql.gz
rsync -az /var/backups/ backupsvc@10.20.0.30:/srv/backups/jump01/
"""

    history_jump = """sudo apt update
sudo apt upgrade -y
cd /var/backups
ls -la
./backup.sh
ssh backupsvc@10.20.0.30
mysql -h 10.20.0.15 -u backup -p
sudo systemctl status nginx
tail -n 50 /var/log/syslog
exit
"""

    history_db = """mysql -u backup -p inventory -e 'SHOW TABLES;'
mysqldump -u backup -p inventory | gzip > /var/backups/inventory-2024-10-28.sql.gz
smbclient //10.20.0.30/Backups -U backupsvc
tail -n 30 /var/log/mysql/error.log
exit
"""

    sshcfg = """Host db01
    HostName 10.20.0.15
    User backup
Host nas01
    HostName 10.20.0.30
    User backupsvc
Host web01
    HostName 10.20.0.10
    User admin
Host ftp01
    HostName 10.20.0.20
    User lena
Host jump01
    HostName 10.20.0.5
    User admin
"""

    known = "10.20.0.15 ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIPlaceholderHostKeyNotReal0000000000000000\n"

    appcfg = f"""app:
  name: inventory-app
  company: Alder Freight Ltd
  port: 8081
database:
  host: 10.20.0.15
  user: inventory_svc
  password: {app_db_pass}
  name: inventory
"""

    db_cnf = f"""# Alder Freight inventory DB client config (db01)
[client]
host = 10.20.0.15
user = backup
password = {db_backup_pass}
database = inventory
"""

    cron = "30 2 * * * admin /home/admin/backup.sh\n"

    auth_log = f"""Oct 24 02:30:01 {host} CRON[18421]: pam_unix(cron:session): session opened for user admin(uid=1001) by (uid=0)
Oct 24 02:30:19 {host} CRON[18421]: pam_unix(cron:session): session closed for user admin
Oct 26 09:14:22 {host} sshd[20114]: Accepted publickey for admin from 10.20.0.10 port 51924 ssh2: ED25519 SHA256:AlderAdminKey2024
Oct 27 17:41:08 {host} sudo:    admin : TTY=pts/0 ; PWD=/home/admin ; USER=root ; COMMAND=/usr/bin/apt update
Oct 28 02:30:01 {host} CRON[22410]: pam_unix(cron:session): session opened for user admin(uid=1001) by (uid=0)
Oct 28 02:30:14 {host} CRON[22410]: pam_unix(cron:session): session closed for user admin
"""

    syslog = f"""Oct 28 02:30:01 {host} CRON[22410]: (admin) CMD (/home/admin/backup.sh)
Oct 28 02:30:14 {host} systemd[1]: Started Daily inventory backup check.
Oct 28 06:12:04 {host} systemd[1]: Starting Daily apt download activities...
Oct 28 06:12:09 {host} systemd[1]: apt-daily.service: Deactivated successfully.
Oct 28 11:45:19 {host} sshd[23891]: Server listening on 0.0.0.0 port 22.
"""

    nginx_access = """10.20.0.5 - admin [27/Oct/2024:14:20:11 +0000] "GET / HTTP/1.1" 200 1842 "-" "Mozilla/5.0"
10.20.0.30 - priya [28/Oct/2024:09:05:44 +0000] "GET /inventory HTTP/1.1" 200 4120 "http://web01:8081/" "Mozilla/5.0"
"""

    for user, uid in users:
        h = add_dir(home, user, uid, uid, mode=0o40750, age=90)
        if user == "admin":
            add_file(h, "notes.txt", notes_db if host == "db01" else notes_jump, uid, uid, age=6)
            add_file(h, "backup.sh", backup_sh, uid, uid, mode=0o100755, age=19)
            add_file(h, "inventory-2024-10-28.sql.gz", b"", uid, uid, age=17, size=48213342)
            add_file(h, ".bash_history", history_db if host == "db01" else history_jump, uid, uid, mode=0o100600, age=1)
            ssh = add_dir(h, ".ssh", uid, uid, mode=0o40700, age=70)
            add_file(ssh, "config", sshcfg, uid, uid, mode=0o100600, age=50)
            add_file(ssh, "known_hosts", known, uid, uid, mode=0o100644, age=50)
        elif user == "backup":
            add_file(
                h,
                "dump-status.txt",
                f"Host: db01 (10.20.0.15)\nDB: inventory\nLast dump: 2024-10-28T02:30:14Z\nNAS target: nas01 (10.20.0.30) backupsvc / {nas_sync_pass}\n",
                uid,
                uid,
                age=3,
            )
            add_file(h, ".my.cnf", db_cnf, uid, uid, mode=0o100600, age=20)
            add_file(h, ".bash_history", history_db, uid, uid, mode=0o100600, age=2)
        elif user == "ubuntu":
            add_file(h, ".bash_history", "uname -a\ndf -h\ncat /etc/hosts\nexit\n", uid, uid, mode=0o100600, age=35)
        else:
            add_file(h, ".bash_history", "ls\npwd\nexit\n", uid, uid, mode=0o100600, age=40)

    app = ensure_path(fs, ["opt", "inventory-app"])
    add_file(app, "config.yml", appcfg, 0, 0, mode=0o100644, age=25)

    if host == "db01":
        db_opt = ensure_path(fs, ["opt", "inventory-db"])
        add_file(db_opt, "my.cnf", db_cnf, 0, 0, mode=0o100640, age=15)
        backups_dir = ensure_path(fs, ["var", "backups"])
        add_file(backups_dir, "inventory-2024-10-28.sql.gz", b"", 0, 0, age=10, size=48213342)

    cron_d = ensure_path(fs, ["etc", "cron.d"])
    add_file(cron_d, "backup", CRON_TEXT if False else cron, 0, 0, mode=0o100644, age=60)

    var_log = ensure_path(fs, ["var", "log"])
    add_file(var_log, "auth.log", auth_log, 0, 4, mode=0o100640, age=2)
    add_file(var_log, "syslog", syslog, 0, 4, mode=0o100640, age=2)
    nginx_log = ensure_path(fs, ["var", "log", "nginx"])
    add_file(nginx_log, "access.log", nginx_access, 0, 4, mode=0o100640, age=2)

    for parts, cmd in [
        (["bin"], "df"),
        (["bin"], "netstat"),
        (["usr", "bin"], "systemctl"),
        (["usr", "bin"], "ip"),
        (["usr", "bin"], "crontab"),
        (["usr", "bin"], "free"),
        (["usr", "bin"], "lscpu"),
        (["usr", "bin"], "mysql"),
    ]:
        parent = ensure_path(fs, parts)
        if not child(parent, cmd):
            add_file(parent, cmd, b"", 0, 0, mode=0o100755, age=180, size=65536)

    with open(dst_path, "wb") as f:
        pickle.dump(fs, f)

    print(f"custom fs written to {dst_path} (host={host})")


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--host", default=os.environ.get("COWRIE_HONEYPOT_HOSTNAME", "jump01"))
    ap.add_argument("--src", default=SRC)
    ap.add_argument("--dst", default=DST)
    args = ap.parse_args()
    build_filesystem(args.host.strip() or "jump01", src_path=args.src, dst_path=args.dst)