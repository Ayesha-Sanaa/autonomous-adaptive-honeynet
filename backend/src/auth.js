// Users, passwords, invite-only onboarding, and login sessions.
// Passwords are never stored: only a salted scrypt hash.
// Session tokens and invite tokens are never stored raw: only their SHA-256 hash.
const crypto = require("crypto");
const { promisify } = require("util");
const scrypt = promisify(crypto.scrypt);

const SCRYPT = { N: 65536, r: 8, p: 2, keylen: 64 }; // OWASP scrypt parameters
const MAXMEM = 128 * 1024 * 1024;
const SESSION_HOURS = 8;
const MAX_SESSION_HOURS = 24;
const INVITE_HOURS = 24;
const MAX_FAILS = 5;
const LOCK_MINUTES = 15;
const MIN_PASSWORD = 12;
const MAX_PASSWORD = 128;
const ROLES = ["admin", "analyst"];
const GENERIC_INVITE_ERR = "This invite link is invalid or has expired.";
const rateBuckets = new Map();

function checkRateLimit(bucket, key, limit = 15, windowMs = 60_000) {
  const now = Date.now();
  const k = `${bucket}:${key || "unknown"}`;
  const arr = (rateBuckets.get(k) || []).filter((t) => t > now - windowMs);
  if (arr.length >= limit) {
    throw new HttpError(429, "too many requests, try again shortly");
  }
  arr.push(now);
  rateBuckets.set(k, arr);
}

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

const norm = (s) => String(s ?? "").normalize("NFKC");
const sha256 = (s) => crypto.createHash("sha256").update(s).digest("hex");

async function hashPassword(password) {
  const salt = crypto.randomBytes(16);
  const { N, r, p, keylen } = SCRYPT;
  const hash = await scrypt(norm(password), salt, keylen, { N, r, p, maxmem: MAXMEM });
  return `scrypt$${N}$${r}$${p}$${salt.toString("base64")}$${hash.toString("base64")}`;
}

async function verifyPassword(password, stored) {
  if (!stored || typeof stored !== "string") return false;
  const [alg, N, r, p, salt, hash] = stored.split("$");
  if (alg !== "scrypt" || !salt || !hash) return false;
  const expected = Buffer.from(hash, "base64");
  const actual = await scrypt(norm(password), Buffer.from(salt, "base64"), expected.length, {
    N: Number(N), r: Number(r), p: Number(p), maxmem: MAXMEM,
  });
  return actual.length === expected.length && crypto.timingSafeEqual(actual, expected);
}

let dummyHash;
const getDummy = async () => (dummyHash ||= await hashPassword(crypto.randomBytes(16).toString("hex")));

function checkEmail(email) {
  const e = String(email ?? "").trim().toLowerCase();
  if (!/^[a-z0-9._%+-]{1,64}@[a-z0-9.-]{2,120}\.[a-z]{2,24}$/.test(e)) {
    throw new HttpError(400, "enter a valid email address");
  }
  return e;
}

function checkIdentifier(id) {
  const s = String(id ?? "").trim().toLowerCase();
  if (/^[a-z0-9._%+-]{1,64}@[a-z0-9.-]{2,120}\.[a-z]{2,24}$/.test(s)) return s;
  if (/^[a-z0-9._-]{3,32}$/.test(s)) return s;
  throw new HttpError(400, "invalid user identifier");
}

function checkName(name) {
  const n = String(name ?? "").trim().replace(/\s+/g, " ");
  if (n.length < 2 || n.length > 80) throw new HttpError(400, "name must be 2-80 characters");
  return n;
}

function checkPassword(password, identifier) {
  const pw = norm(password);
  if (pw.length < MIN_PASSWORD) throw new HttpError(400, `password must be at least ${MIN_PASSWORD} characters`);
  if (pw.length > MAX_PASSWORD) throw new HttpError(400, `password must be at most ${MAX_PASSWORD} characters`);
  if (identifier) {
    const local = String(identifier).split("@")[0].toLowerCase();
    if (local.length >= 3 && pw.toLowerCase().includes(local)) {
      throw new HttpError(400, "password must not contain your username or email");
    }
  }
  if (/^(.)\1+$/.test(pw)) throw new HttpError(400, "password is too simple");
  return pw;
}

async function ensureIndexes(db) {
  await db.collection("sessions").createIndex({ expires_at: 1 }, { expireAfterSeconds: 0 });
  await db.collection("sessions").createIndex({ username: 1 });
  await db.collection("users").createIndex({ invite_hash: 1 }, { sparse: true });
  await db.collection("login_failures").createIndex({ expires_at: 1 }, { expireAfterSeconds: 0 });
  await db.collection("audit").createIndex({ time: -1 });
}

async function audit(db, actor, action, target, detail = null) {
  await db.collection("audit").insertOne({ time: new Date(), actor, action, target, detail });
}

async function createUser(db, { username, password, role, name = null }) {
  const u = checkIdentifier(username);
  const pw = checkPassword(password, u);
  if (!ROLES.includes(role)) throw new HttpError(400, `role must be one of: ${ROLES.join(", ")}`);
  const doc = {
    _id: u,
    name: name ? checkName(name) : u,
    email: u.includes("@") ? u : null,
    password: await hashPassword(pw),
    role,
    status: "active",
    disabled: false,
    created_at: new Date(),
    failed_logins: 0,
    locked_until: null,
  };
  try {
    await db.collection("users").insertOne(doc);
  } catch (err) {
    if (err.code === 11000) throw new HttpError(409, "that user already exists");
    throw err;
  }
  return { username: u, role, status: "active" };
}

async function createInvite(db, actor, { name, email, role = "analyst" }) {
  const cleanName = checkName(name);
  const cleanEmail = checkEmail(email);
  if (!ROLES.includes(role)) throw new HttpError(400, `role must be one of: ${ROLES.join(", ")}`);

  const rawToken = crypto.randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + INVITE_HOURS * 3600_000);
  const doc = {
    _id: cleanEmail,
    name: cleanName,
    email: cleanEmail,
    role,
    status: "invited",
    disabled: false,
    password: null,
    invite_hash: sha256(rawToken),
    invite_expires_at: expiresAt,
    invited_by: actor,
    created_at: new Date(),
    failed_logins: 0,
    locked_until: null,
  };

  try {
    await db.collection("users").insertOne(doc);
  } catch (err) {
    if (err.code === 11000) throw new HttpError(409, "an account with that email already exists");
    throw err;
  }
  await audit(db, actor, "invited user", cleanEmail, role);
  return {
    username: cleanEmail,
    name: cleanName,
    email: cleanEmail,
    role,
    status: "invited",
    invite_token: rawToken,
    invite_expires_at: expiresAt,
  };
}

async function regenerateInvite(db, actor, targetId) {
  const u = checkIdentifier(targetId);
  const target = await db.collection("users").findOne({ _id: u });
  if (!target) throw new HttpError(404, "no such user");
  if (target.disabled) throw new HttpError(400, "enable the account before issuing an invite link");
  if (u === actor) throw new HttpError(400, "cannot replace your own active login with an invite link");

  const rawToken = crypto.randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + INVITE_HOURS * 3600_000);
  await db.collection("users").updateOne(
    { _id: u },
    {
      $set: {
        status: "invited",
        password: null,
        invite_hash: sha256(rawToken),
        invite_expires_at: expiresAt,
        invited_by: actor,
        failed_logins: 0,
        locked_until: null,
      },
    }
  );
  await db.collection("sessions").deleteMany({ username: u });
  await audit(db, actor, "regenerated invite", u, null);
  return {
    username: u,
    name: target.name || u,
    email: target.email || u,
    role: target.role,
    status: "invited",
    invite_token: rawToken,
    invite_expires_at: expiresAt,
  };
}

async function acceptInvite(db, rawToken, password) {
  const token = String(rawToken ?? "").trim();
  if (!token || token.length < 20 || token.length > 200) {
    throw new HttpError(400, GENERIC_INVITE_ERR);
  }
  const tokenHash = sha256(token);
  const now = new Date();
  const candidate = await db.collection("users").findOne({
    invite_hash: tokenHash,
    invite_expires_at: { $gt: now },
    disabled: { $ne: true },
  });
  if (!candidate) {
    throw new HttpError(400, GENERIC_INVITE_ERR);
  }

  const pw = checkPassword(password, candidate._id);
  const pwHash = await hashPassword(pw);

  // Atomic single-use redemption: only one concurrent request can claim this invite_hash
  const updated = await db.collection("users").findOneAndUpdate(
    {
      _id: candidate._id,
      invite_hash: tokenHash,
      invite_expires_at: { $gt: now },
      disabled: { $ne: true },
    },
    {
      $set: {
        password: pwHash,
        status: "active",
        activated_at: now,
        failed_logins: 0,
        locked_until: null,
      },
      $unset: {
        invite_hash: "",
        invite_expires_at: "",
      },
    },
    { returnDocument: "after" }
  );
  if (!updated) {
    throw new HttpError(400, GENERIC_INVITE_ERR);
  }
  await audit(db, candidate._id, "activated account", candidate._id, candidate.role);
  return { username: candidate._id, name: candidate.name || candidate._id, role: candidate.role };
}

async function login(db, identifier, password) {
  const users = db.collection("users");
  const u = String(identifier ?? "").trim().toLowerCase();
  const user = u ? await users.findOne({ $or: [{ _id: u }, { email: u }] }) : null;
  const now = new Date();
  const locked = user && user.locked_until && user.locked_until > now;
  const ineligible = !user || user.disabled || user.status === "invited" || !user.password;
  const passwordOk = await verifyPassword(String(password ?? ""), !ineligible ? user.password : await getDummy());

  if (ineligible || locked || !passwordOk) {
    await db.collection("login_failures").insertOne({
      username: u || "unknown",
      created_at: now,
      expires_at: new Date(Date.now() + LOCK_MINUTES * 60000),
    });
    if (user && !locked && user.password) {
      const fails = (user.failed_logins || 0) + 1;
      if (fails >= MAX_FAILS) {
        await users.updateOne({ _id: user._id }, { $set: { failed_logins: 0, locked_until: new Date(Date.now() + LOCK_MINUTES * 60000) } });
      } else {
        await users.updateOne({ _id: user._id }, { $set: { failed_logins: fails } });
      }
    }
    return null;
  }

  await users.updateOne({ _id: user._id }, { $set: { failed_logins: 0, locked_until: null, last_login: now } });
  const token = crypto.randomBytes(32).toString("base64url");
  const expires_at = new Date(Date.now() + SESSION_HOURS * 3600000);
  const max_expires_at = new Date(Date.now() + MAX_SESSION_HOURS * 3600000);
  await db.collection("sessions").insertOne({
    _id: sha256(token),
    username: user._id,
    created_at: now,
    expires_at,
    max_expires_at,
  });
  return {
    token,
    expires_at,
    user: { username: user._id, name: user.name || user._id, role: user.role },
  };
}

async function sessionUser(db, token) {
  const s = await db.collection("sessions").findOne({ _id: sha256(token) });
  const now = new Date();
  if (!s || s.expires_at <= now || (s.max_expires_at && s.max_expires_at <= now)) return null;
  const user = await db.collection("users").findOne({ _id: s.username });
  if (!user || user.disabled || user.status === "invited") return null;
  return { username: user._id, name: user.name || user._id, role: user.role };
}

async function logout(db, token) {
  await db.collection("sessions").deleteOne({ _id: sha256(token) });
}

async function changePassword(db, username, token, current, next) {
  const user = await db.collection("users").findOne({ _id: username });
  if (!user || !(await verifyPassword(String(current ?? ""), user.password))) {
    throw new HttpError(403, "current password is wrong");
  }
  const pw = checkPassword(next, username);
  await db.collection("users").updateOne({ _id: username }, { $set: { password: await hashPassword(pw) } });
  await db.collection("sessions").deleteMany({ username, _id: { $ne: sha256(token) } });
}

async function listUsers(db) {
  const docs = await db.collection("users").find({}, { projection: { password: 0, invite_hash: 0 } }).sort({ created_at: 1 }).toArray();
  return docs.map((d) => ({
    username: d._id,
    name: d.name || d._id,
    email: d.email || (d._id.includes("@") ? d._id : null),
    role: d.role,
    status: d.disabled ? "disabled" : (d.status || "active"),
    disabled: Boolean(d.disabled),
    created_at: d.created_at,
    last_login: d.last_login || null,
    invite_expires_at: d.status === "invited" ? (d.invite_expires_at || null) : null,
  }));
}

async function setUserDisabled(db, actor, targetId, disabled) {
  const u = checkIdentifier(targetId);
  if (u === actor) throw new HttpError(400, "you cannot disable your own account");
  const target = await db.collection("users").findOne({ _id: u });
  if (!target) throw new HttpError(404, "no such user");
  const nextDisabled = Boolean(disabled);
  if (nextDisabled && target.role === "admin") {
    const activeAdmins = await db.collection("users").countDocuments({ role: "admin", disabled: { $ne: true }, status: { $ne: "invited" } });
    if (activeAdmins <= 1) throw new HttpError(400, "cannot disable the last active admin");
  }
  await db.collection("users").updateOne({ _id: u }, { $set: { disabled: nextDisabled } });
  if (nextDisabled) {
    await db.collection("sessions").deleteMany({ username: u });
  }
  await audit(db, actor, nextDisabled ? "disabled user" : "enabled user", u, target.role);
  return { username: u, disabled: nextDisabled };
}

async function deleteUser(db, actor, targetId) {
  const u = checkIdentifier(targetId);
  if (u === actor) throw new HttpError(400, "you cannot delete your own account");
  const target = await db.collection("users").findOne({ _id: u });
  if (!target) throw new HttpError(404, "no such user");
  if (target.role === "admin" && (await db.collection("users").countDocuments({ role: "admin" })) <= 1) {
    throw new HttpError(400, "cannot delete the last admin");
  }
  await db.collection("users").deleteOne({ _id: u });
  await db.collection("sessions").deleteMany({ username: u });
  await audit(db, actor, "removed user", u, target.role);
}

async function setRole(db, actor, targetId, role) {
  const u = checkIdentifier(targetId);
  if (!ROLES.includes(role)) throw new HttpError(400, `role must be one of: ${ROLES.join(", ")}`);
  if (u === actor) throw new HttpError(400, "you cannot change your own role");
  const target = await db.collection("users").findOne({ _id: u });
  if (!target) throw new HttpError(404, "no such user");
  if (target.role === role) return { username: u, role };
  if (target.role === "admin" && role !== "admin") {
    const activeAdmins = await db.collection("users").countDocuments({ role: "admin", disabled: { $ne: true }, status: { $ne: "invited" } });
    if (activeAdmins <= 1) throw new HttpError(400, "cannot demote the last active admin");
  }
  await db.collection("users").updateOne({ _id: u }, { $set: { role } });
  await audit(db, actor, "changed role", u, `${target.role} to ${role}`);
  return { username: u, role };
}

async function listAudit(db, limit = 30) {
  const docs = await db.collection("audit").find({}).sort({ time: -1 }).limit(limit).toArray();
  return docs.map((d) => ({ time: d.time, actor: d.actor, action: d.action, target: d.target, detail: d.detail || null }));
}

module.exports = {
  HttpError,
  ROLES,
  ensureIndexes,
  checkRateLimit,
  hashPassword,
  verifyPassword,
  createUser,
  createInvite,
  regenerateInvite,
  acceptInvite,
  login,
  sessionUser,
  logout,
  changePassword,
  listUsers,
  setUserDisabled,
  deleteUser,
  setRole,
  listAudit,
};