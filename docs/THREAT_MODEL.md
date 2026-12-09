# GuardNet Threat Model (Phase 4)

## 1. Scope & Assets
- **Deception Decoys**: `cowrie` (`jump01`), `cowrie-db01` (`db01`), `web-portal` (`web01`), `ftp01`, `nas01`, `mariadb` (`db01`), `heralding`, `dionaea`.
- **Control & Telemetry Plane**: `collector`, `api`, `rl-sidecar`, `mongodb` (+ backups), `frontend` (Next.js dashboard), `honeynet-secrets`.
- **Assets to Protect**: Analyst accounts (`users`), session hashes (`sessions`), invite hashes, captured attacker telemetry (`events`, `reports`), and cluster host integrity.

## 2. Trust Boundaries
1. **External / Lab Attacker -> `haproxy` (NodePorts `30080, 30121, 30123, 30222, 30223, 30306, 30445, 30446`)**:
   - Untrusted attacker TCP traffic terminates at `haproxy`, which enforces per-IP connection rate limits (`60/10s`) and concurrent connection caps (`50`).
2. **`haproxy` -> Decoys**:
   - NetworkPolicy `decoys-default-deny` denies all ingress/egress by default. Decoys only accept traffic from `haproxy` on their service port. `mariadb` has zero outbound egress (`--max_connections=25`, `--secure-file-priv=`, read-only `SELECT` accounts, `FILE` privilege revoked).
   - Non-root execution with `allowPrivilegeEscalation: false`, `capabilities.drop: ["ALL"]`, `readOnlyRootFilesystem: true` on custom decoys (`ftp01`, `nas01`, `backend`), and CPU/memory caps.
3. **Decoys -> `collector` -> `mongodb` / `cowrie-actuator`**:
   - Decoys write append-only logs to `/logs/*`. `collector` mounts `/logs` read-only and is the sole writer to `mongodb` and `cowrie-actuator:7100` (enforced by NetworkPolicy).
   - No arbitrary OS command execution in actuation: `cowrie-actuator` accepts fixed action IDs only and writes bounded flag files.
4. **Analyst Browser -> `frontend` -> `api` -> `mongodb`**:
   - `frontend` runs server-side cookie proxy (`HttpOnly`, `SameSite=Lax`, authenticated via SHA-256 hashed opaque bearer tokens stored server-side).
   - Public self-signup is disabled. Accounts require admin-issued single-use 24h invite tokens stored only as SHA-256 digests (`invite_hash`) with rate limits and identical error responses.
   - `frontend` NetworkPolicy permits egress solely to `api:3001` and DNS.

## 3. Residual Risks & Mitigations
- **HAProxy Source IP Masking**: Without PROXY protocol on every backend, decoys record HAProxy/bridge IP (`10.244.*` or `127.0.0.1`). Mitigated by HAProxy `option tcplog` correlation and explicit labeling in STIX 2.1 exports (`rfc1918-lab-address`).
- **NodePort over HTTP on Localhost**: When running inside Kind on `http://127.0.0.1:3000`, `COOKIE_SECURE` is `false` so local browsers send cookies; TLS termination via Ingress is required before any non-loopback deployment.
