# Component Failure Impact & Recovery Table (Phase 4)

| Pod / Service | What Stops Working When Down | Detection & Recovery Time | Data Durability |
|---|---|---|---|
| `cowrie` (`jump01`) | Primary SSH honeypot offline; new SSH connections fail at HAProxy | TCP readiness/liveness (`10s`/`20s`, timeout `4s`); auto-restart `< 45s` | Logs persisted on hostPath `/logs/cowrie`; in-flight SSH session closes |
| `cowrie-db01` (`db01`) | Secondary SSH target (`2223`) offline | TCP probes `10s`/`20s`; auto-restart `< 45s` | Logs persisted on `/logs/cowrie-db01` |
| `web-portal` + `backend` | Fake intranet login page `8080` returns 502/timeout | HTTP probe (`10s`/`20s`); auto-restart `< 30s` | Logs persisted on `/logs/web-portal/web.json` |
| `ftp01` (`2121`) | Interactive read-only FTP decoy unavailable | HTTP `/health` (`10s`/`20s`); auto-restart `< 25s` | Logs persisted on `/logs/ftp/ftp.json` |
| `nas01` (`4445`) | Read-only SMB file shares unavailable | HTTP `/health` (`10s`/`20s`); auto-restart `< 25s` | Logs persisted on `/logs/smb/smb.json` |
| `mariadb` (`db01:3306`) | MySQL inventory decoy unavailable; restarts fresh from ConfigMap seed | TCP probe (`10s`/`20s`); startup `< 30s` | `emptyDir` resets fake rows cleanly; query logs on `/logs/mariadb` |
| `heralding` (`2323`) | Telnet credential capture offline | TCP probe (`10s`/`20s`); auto-restart `< 30s` | Logs persisted on `/logs/heralding/auth.csv` |
| `dionaea` (`4446`) | Legacy SMB exploit capture offline | TCP probe (`10s`/`20s`); auto-restart `< 40s` | Logs persisted on `/logs/dionaea/lib` |
| `haproxy` | External access to all decoy NodePorts interrupted | TCP probe (`10s`/`20s`); auto-restart `< 20s` | Stateless config via ConfigMap; zero lost decoy logs |
| `collector` | New decoy log lines queue on disk until restart; adaptive decisions pause | Restarted by Kubelet if process exits (`< 20s`) | Resumes from `/logs/collector-state/collector-offsets.json` with zero lost events |
| `rl-sidecar` (`5000`) | PPO model unavailable; `collector` safely falls back to `maintain` (`fallback=true`) | HTTP `/health` (`10s`/`20s`); retry + fallback in `1.5s` | Stateless ONNX model in image; recorded fallback rate increases on `/dashboard/ops` |
| `api` (`3001`) | Dashboard API and live SSE stream return 502; decoy capture continues | HTTP `/health` (`10s`/`20s`); auto-restart `< 20s` | Stateless; reads MongoDB and CRDT sidecars |
| `mongodb` (`27017`) | API, collector inserts, and logins fail until DB returns | Readiness/liveness probes (`10s`/`20s`) | `PersistentVolumeClaim` (`mongodb-data`) + hourly backup CronJob (`mongodb-backups`) |
| `frontend` (`3000`) | Browser dashboard inaccessible; all honeypot collection unaffected | HTTP `/login` probe (`10s`/`20s`); auto-restart `< 25s` | Stateless Next.js app; session cookies remain valid in MongoDB |
