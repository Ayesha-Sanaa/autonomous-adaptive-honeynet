const TYPES = {
  "ftp.connect": "connect",
  "ftp.login.success": "login_attempt",
  "ftp.login.failed": "login_attempt",
  "ftp.command": "command",
  "ftp.session.closed": "session_end",
};

module.exports = function normalizeFtp(e) {
  if (!e || typeof e !== "object") return null;
  const event_type = TYPES[e.eventid];
  if (!event_type) return null;
  return {
    timestamp: e.timestamp,
    decoy: "ftp01",
    sensor: "ftp01",
    session: e.session || null,
    protocol: "ftp",
    event_type,
    src_ip: e.src_ip || null,
    src_port: Number.isFinite(Number(e.src_port)) ? Number(e.src_port) : null,
    dst_port: Number.isFinite(Number(e.dst_port)) ? Number(e.dst_port) : 21,
    username: e.username ?? null,
    password: e.password ?? null,
    command: e.command ?? null,
    success:
      e.eventid === "ftp.login.success" ? true
      : e.eventid === "ftp.login.failed" ? false
      : null,
    raw: e,
  };
};
