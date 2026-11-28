const crypto = require("crypto");

function normCmd(c) {
  return String(c || "").trim().replace(/\s+/g, " ").toLowerCase();
}

function makeUnionFind(items) {
  const parent = new Map(items.map((x) => [x, x]));
  const find = (x) => {
    let p = parent.get(x);
    while (p !== parent.get(p)) p = parent.get(p);
    let cur = x;
    while (cur !== p) {
      const nxt = parent.get(cur);
      parent.set(cur, p);
      cur = nxt;
    }
    return p;
  };
  const union = (a, b) => {
    const ra = find(a);
    const rb = find(b);
    if (ra !== rb) parent.set(rb, ra);
  };
  return { find, union };
}

function linkGroup(groups, reasonsBySession, union, label) {
  for (const [, list] of groups.entries()) {
    if (list.length < 2) continue;
    const base = list[0];
    for (let i = 1; i < list.length; i++) {
      union(base, list[i]);
    }
    for (const sid of list) {
      if (!reasonsBySession.has(sid)) reasonsBySession.set(sid, new Set());
      reasonsBySession.get(sid).add(label);
    }
  }
}

async function refreshCampaigns(db) {
  const rows = await db
    .collection("events")
    .find(
      { synthetic: { $ne: true }, session: { $ne: null } },
      {
        projection: {
          session: 1,
          src_ip: 1,
          decoy: 1,
          timestamp: 1,
          event_type: 1,
          command: 1,
          password: 1,
          kex_hassh: 1,
          honeytoken: 1,
          attack: 1,
        },
      }
    )
    .sort({ timestamp: 1 })
    .toArray();

  if (!rows.length) {
    await db.collection("campaigns").deleteMany({});
    return [];
  }

  const bySession = new Map();
  for (const r of rows) {
    if (!bySession.has(r.session)) {
      bySession.set(r.session, {
        session: r.session,
        src_ips: new Set(),
        decoys: new Set(),
        first_seen: r.timestamp,
        last_seen: r.timestamp,
        cmds: [],
        passwords: [],
        hasshs: new Set(),
        honeytokens: new Set(),
        techniques: new Map(),
      });
    }
    const s = bySession.get(r.session);
    if (r.src_ip) s.src_ips.add(r.src_ip);
    if (r.decoy) s.decoys.add(r.decoy);
    if (r.timestamp < s.first_seen) s.first_seen = r.timestamp;
    if (r.timestamp > s.last_seen) s.last_seen = r.timestamp;
    if (r.event_type === "command" && r.command) s.cmds.push(normCmd(r.command));
    if (r.event_type === "login_attempt" && r.password) s.passwords.push(String(r.password));
    if (r.kex_hassh) s.hasshs.add(String(r.kex_hassh));
    if (r.honeytoken?.id) s.honeytokens.add(r.honeytoken.id);
    for (const a of r.attack || []) {
      if (a.id && !s.techniques.has(a.id)) s.techniques.set(a.id, a.name || a.id);
    }
  }

  const sessionIds = [...bySession.keys()];
  const { find, union } = makeUnionFind(sessionIds);
  const reasonsBySession = new Map();

  // 1. Shared honeytoken ID
  const byToken = new Map();
  for (const s of bySession.values()) {
    for (const tid of s.honeytokens) {
      if (!byToken.has(tid)) byToken.set(tid, []);
      byToken.get(tid).push(s.session);
    }
  }
  linkGroup(byToken, reasonsBySession, union, "shared_honeytoken");

  // 2. Same first 5 normalized commands (>= 2 commands to avoid single-probe collisions)
  const byCmdSig = new Map();
  for (const s of bySession.values()) {
    if (s.cmds.length < 2) continue;
    const sig = s.cmds.slice(0, 5).join(" | ");
    if (!byCmdSig.has(sig)) byCmdSig.set(sig, []);
    byCmdSig.get(sig).push(s.session);
  }
  linkGroup(byCmdSig, reasonsBySession, union, "first_5_commands");

  // 3. Same password try sequence (>= 2 non-empty passwords)
  const byPwSeq = new Map();
  for (const s of bySession.values()) {
    if (s.passwords.length < 2) continue;
    const sig = s.passwords.slice(0, 8).join("\n");
    if (!byPwSeq.has(sig)) byPwSeq.set(sig, []);
    byPwSeq.get(sig).push(s.session);
  }
  linkGroup(byPwSeq, reasonsBySession, union, "password_sequence");

  // 4. Same HASSH SSH client fingerprint within a 2-hour bucket (combined with >= 1 command or >= 2 logins)
  const WINDOW_MS = 2 * 3600 * 1000;
  const byHasshWin = new Map();
  for (const s of bySession.values()) {
    if (!s.hasshs.size || (s.cmds.length === 0 && s.passwords.length < 2)) continue;
    const bucket = Math.floor(new Date(s.first_seen).getTime() / WINDOW_MS);
    for (const h of s.hasshs) {
      const key = `${h}@${bucket}`;
      if (!byHasshWin.has(key)) byHasshWin.set(key, []);
      byHasshWin.get(key).push(s.session);
    }
  }
  linkGroup(byHasshWin, reasonsBySession, union, "hassh_window");

  // Collect components with >= 2 sessions
  const components = new Map();
  for (const sid of sessionIds) {
    const root = find(sid);
    if (!components.has(root)) components.set(root, []);
    components.get(root).push(sid);
  }

  const campaigns = [];
  for (const [, members] of components.entries()) {
    if (members.length < 2) continue;
    members.sort();
    const id = `cmp-${crypto.createHash("sha1").update(members.join(",")).digest("hex").slice(0, 10)}`;
    const reasons = new Set();
    const srcIps = new Set();
    const decoys = new Set();
    const techniques = new Map();
    let firstSeen = null;
    let lastSeen = null;

    for (const sid of members) {
      const s = bySession.get(sid);
      for (const r of reasonsBySession.get(sid) || []) reasons.add(r);
      for (const ip of s.src_ips) srcIps.add(ip);
      for (const d of s.decoys) decoys.add(d);
      for (const [tid, tname] of s.techniques) techniques.set(tid, tname);
      if (!firstSeen || s.first_seen < firstSeen) firstSeen = s.first_seen;
      if (!lastSeen || s.last_seen > lastSeen) lastSeen = s.last_seen;
    }

    const reasonList = [...reasons];
    campaigns.push({
      _id: id,
      id,
      reason: reasonList[0] || "shared_indicator",
      reasons: reasonList,
      sessions: members,
      session_count: members.length,
      src_ips: [...srcIps].sort(),
      decoys: [...decoys].sort(),
      techniques: [...techniques.entries()].map(([tid, name]) => ({ id: tid, name })),
      first_seen: firstSeen,
      last_seen: lastSeen,
      updated_at: new Date(),
    });
  }

  campaigns.sort((a, b) => new Date(b.last_seen) - new Date(a.last_seen));

  const col = db.collection("campaigns");
  await col.deleteMany({});
  if (campaigns.length > 0) {
    await col.insertMany(campaigns);
  }
  return campaigns;
}

module.exports = { refreshCampaigns };
