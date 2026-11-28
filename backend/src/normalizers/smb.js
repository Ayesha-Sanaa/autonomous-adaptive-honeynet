const TYPES = {
  "smb.connect": "connect",
  "smb.login.attempt": "login_attempt",
  "smb.command": "command",
  "smb.file.open": "command",
};

module.exports = function normalizeSmb(e) {
  if (!e || typeof e !== "object") return null;
  const event_type = TYPES[e.eventid];
  if (!event_type) return null;
  return {
    timestamp: e.timestamp,
    decoy: "nas01",
    sensor: "nas01",
    session: e.session || null,
    protocol: "smb",
    event_type,
    src_ip: e.src_ip || null,
    src_port: Number.isFinite(Number(e.src_port)) ? Number(e.src_port) : null,
    dst_port: Number.isFinite(Number(e.dst_port)) ? Number(e.dst_port) : 445,
    username: e.username ?? null,
    password: e.password ?? null,
    command: e.command ?? null,
    success: e.eventid === "smb.login.attempt" ? e.success !== false : null,
    raw: e,
  };
};
