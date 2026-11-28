# GuardNet S11 Code Review Notes

Scope reviewed: `backend/src/{collector.js,adaptive.js,api.js,actor.js,honeytokens.js,normalizers/*}`, `decoys/web-portal/capture/server.js`, `decoys/cowrie/{build-fs.py,cowrie.yaml,actuation_hook.py}`, `attackers/*`, and `analysis/*`.

## Findings & Resolutions

1. **`backend/src/collector.js`**
   - *Observation*: When polling optional or not-yet-created log files (e.g. `mariadb/general.log` before PVC/dir initialization), permission or missing-file errors could emit noisy error logs on every 5 s tick.
   - *Fix*: Catch `ENOENT`/`EACCES` calmly with bounded single-warning logging per source (`warnedAccess`), while still updating `collector_status` on successful polls and validating ISO timestamps before constructing `Date`.
   - *Verified behavior*: Offset state persists to `/data/collector-offsets.json`; `processActuationEvents` only sets `applied_action.verified = true` when `cowrie/actuation.json` confirms execution (`eventid: "cowrie.actuation.applied"`).

2. **`backend/src/adaptive.js`**
   - *Observation*: `callSidecar` retries once (2.5 s then 4.0 s) and safely falls back to `maintain` on network/JSON error. `applySkillMask` only masks during `phase === "live"` so offline/final policy logs remain auditable (`raw_action` + `skill_mask_applied`).
   - *Honesty check*: `applyDecoyAction` initializes `verified: false` ("recorded"); only `cowrie/actuation.json` promotes a live action to `verified: true` ("applied").

3. **`backend/src/api.js`**
   - *Observation*: Regex/filter parameters must avoid injection; `FILTERS` only matches exact scalar query strings via allowlisted keys. `limit` is capped (`<= 200`). Dynamic path decoding uses `dec()` with `HttpError(400)`.
   - *Fix*: Added strict validation for `days`, `limit`, `since`, plus role checks on all admin endpoints and auth gate on `/export/stix`.

4. **`backend/src/actor.js`**
   - *Observation*: Classification weights are rule-based heuristics calibrated for lab profiles (`scanner`, `script_kiddie`, `advanced`).
   - *Fix*: Preserved `heuristic_note` explicitly in `session_meta` so UI never misrepresents heuristic scores as ground-truth attribution.

5. **`backend/src/honeytokens.js` & `decoys/honeytokens.json`**
   - *Observation*: Single source of truth across Cowrie, Web Portal, FTP, SMB, and MariaDB. Avoided matching empty strings by requiring non-empty `t.value`.
   - *Note*: MariaDB general query log omits cleartext passwords; `ht-db-backup-01` and `ht-app-db-02` match on username + `usable_on.includes("mariadb")` when a Connect login occurs.

6. **`decoys/web-portal/capture/server.js`**
   - *Observation*: Sessions only stored `{ username, created }` without eviction, idle expiry, or HTML-escaping of rendered usernames in `<header>`, and lacked `X-Content-Type-Options: nosniff`.
   - *Fix*: Added `escHtml()`, `IDLE_TIMEOUT_MS` (10 min), `MAX_SESSION_MS` (30 min), expired session pruning, `SameSite=Lax`, and `nosniff`.

7. **`decoys/cowrie/build-fs.py` & `decoys/cowrie/cowrie.yaml` & `actuation_hook.py`**
   - *Observation*: `cowrie.yaml` probes defaulted to 1 s timeout (`context deadline exceeded` risk under CPU contention on Kind), and sessions lacked an explicit maximum total duration wall-clock guard.
   - *Fix*: Increased `timeoutSeconds: 4` & `failureThreshold: 4` across `cowrie`, `web-portal`, `heralding`, `dionaea`; parameterized `build-fs.py` with `--host` (`jump01` / `db01`); enforced `COWRIE_MAX_SESSION_SECONDS` (600 s) inside `actuation_hook.py`.

8. **`backend/src/normalizers/*`**
   - *Observation*: Checked null guards on `raw` fields, timestamp normalization (`Z` suffix enforcement for Heralding/Dionaea), and `src_port` / `dst_port` coercion (`Number(...)` only when finite).
   - *Extension*: Added normalizers for `ftp` (`pyftpdlib` JSONL) and `smb` (`nas01` JSONL).

9. **`attackers/*` & `analysis/experiment_report.py`**
   - *Observation*: `run_experiment.py` can trigger HAProxy's 60 req / 10 s limit if `--pace` is too low; keep `--pace >= 1.1`. Prior `experiment_report.py` included 0-command readiness probe sessions and failed when `arm` was `None`.
   - *Fix*: Guarded `arm or "unknown"` before sorting and added `--since`, `--until`, `--min-commands`, `--exclude-empty`, and `--label` filters to keep pilot and lab tables clean.
