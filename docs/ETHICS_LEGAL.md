# Ethics, Scope, and Legal Notice (Phase 4)

## 1. Authorized Lab Boundary
- GuardNet runs exclusively inside an isolated local Kubernetes (`kind`) cluster bound to `127.0.0.1`.
- No public internet exposure, no active vulnerability scanning against third-party hosts, and no offensive counter-attack or hack-back capabilities exist anywhere in the codebase.

## 2. Synthetic Persona & Honeytokens
- All company names, server hostnames (`jump01`, `web01`, `db01`, `ftp01`, `nas01`), internal subnet references (`10.20.0.0/24`), warehouse names, and credentials (`Alder Freight Ltd`) are 100% synthetic decoys listed in `decoys/STORY.md` and `decoys/honeytokens.json`.
- Zero real personal, student, or organizational data is seeded inside any decoy.

## 3. Analyst & Telemetry Privacy
- Analyst accounts store only institutional/lab name, email, role (`analyst` or `admin`), salted `scrypt` password hash, and opaque SHA-256 session hashes. Passwords and single-use invite links are never logged.
- Any external IP telemetry if deployed beyond localhost must follow institutional retention and minimization policy before sharing STIX 2.1 bundles.

## 4. Supervisor Approval Record
- **Project**: Autonomous Adaptive Honeynet (GuardNet)
- **Student / Researcher**: Ayesha
- **Lab Environment**: Isolated `kind` cluster (`127.0.0.1`)
- **Supervisor Review**: ___________________________  **Date**: ____________
