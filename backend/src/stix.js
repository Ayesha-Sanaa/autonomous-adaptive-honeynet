const crypto = require("crypto");

function uuidFromSeed(seed) {
  const hash = crypto.createHash("sha256").update(seed).digest();
  hash[6] = (hash[6] & 0x0f) | 0x40;
  hash[8] = (hash[8] & 0x3f) | 0x80;
  const h = hash.toString("hex");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20, 32)}`;
}

function isPrivateIp(ip) {
  if (!ip) return true;
  if (/^(10\.|127\.|169\.254\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(ip)) return true;
  if (ip === "::1" || ip.startsWith("fe80:") || ip.startsWith("fc") || ip.startsWith("fd")) return true;
  return false;
}

function isoZ(val) {
  const d = val ? new Date(val) : new Date();
  return isNaN(d.getTime()) ? new Date().toISOString() : d.toISOString();
}

function buildStixBundle({ attackers = [], hits = [] }) {
  const nowIso = new Date().toISOString();
  const objects = [];

  const identityId = `identity--${uuidFromSeed("alder-freight-honeynet-producer")}`;
  objects.push({
    type: "identity",
    spec_version: "2.1",
    id: identityId,
    created: nowIso,
    modified: nowIso,
    name: "Alder Freight Honeynet Lab",
    identity_class: "organization",
    description: `Bundle exported at ${nowIso}. Note: RFC1918 lab or cluster proxy source addresses are labeled accordingly.`,
  });

  const attackPatterns = new Map();
  for (const a of attackers) {
    const ip = String(a.src_ip || "").trim();
    if (!ip || /[^0-9a-fA-F:.]/.test(ip)) continue;
    const priv = isPrivateIp(ip);
    const first = isoZ(a.first_seen);
    const last = isoZ(a.last_seen);
    const indicatorId = `indicator--${uuidFromSeed(`ip:${ip}`)}`;
    const patternExpr = ip.includes(":") ? `[ipv6-addr:value = '${ip}']` : `[ipv4-addr:value = '${ip}']`;

    objects.push({
      type: "indicator",
      spec_version: "2.1",
      id: indicatorId,
      created_by_ref: identityId,
      created: first,
      modified: last,
      name: `Honeynet source address ${ip}`,
      description: priv
        ? `Observed lab/private address (${ip}) across decoys: ${(a.decoys || []).join(", ")}. May represent cluster proxy or internal lab runner.`
        : `Observed external address (${ip}) across decoys: ${(a.decoys || []).join(", ")}.`,
      indicator_types: ["malicious-activity"],
      pattern: patternExpr,
      pattern_type: "stix",
      pattern_version: "2.1",
      valid_from: first,
      labels: priv ? ["honeynet-lab-address", "rfc1918-private"] : ["honeynet-observed-ip"],
    });

    for (const t of a.techniques || []) {
      if (!t.id || attackPatterns.has(t.id)) continue;
      const apId = `attack-pattern--${uuidFromSeed(`mitre:${t.id}`)}`;
      attackPatterns.set(t.id, apId);
      objects.push({
        type: "attack-pattern",
        spec_version: "2.1",
        id: apId,
        created_by_ref: identityId,
        created: nowIso,
        modified: nowIso,
        name: t.name || t.id,
        description: `MITRE ATT&CK technique mapped from honeynet telemetry (${t.id}).`,
        external_references: [
          {
            source_name: "mitre-attack",
            external_id: t.id,
          },
        ],
      });
    }
  }

  for (const h of hits) {
    const ts = isoZ(h.timestamp);
    const ip = String(h.src_ip || "").trim();
    const objectRefs = [];
    if (ip && !/[^0-9a-fA-F:.]/.test(ip)) {
      const addrType = ip.includes(":") ? "ipv6-addr" : "ipv4-addr";
      const addrId = `${addrType}--${uuidFromSeed(`sco:${h._id || ts}:${ip}`)}`;
      objects.push({
        type: addrType,
        spec_version: "2.1",
        id: addrId,
        value: ip,
      });
      objectRefs.push(addrId);
    } else {
      const accountId = `user-account--${uuidFromSeed(`acct:${h._id || ts}`)}`;
      objects.push({
        type: "user-account",
        spec_version: "2.1",
        id: accountId,
        user_id: String(h.token_id || "honeytoken"),
        account_login: String(h.token_id || "honeytoken"),
      });
      objectRefs.push(accountId);
    }

    objects.push({
      type: "observed-data",
      spec_version: "2.1",
      id: `observed-data--${uuidFromSeed(`hit:${h._id || `${ts}:${h.token_id}`}`)}`,
      created_by_ref: identityId,
      created: ts,
      modified: ts,
      first_observed: ts,
      last_observed: ts,
      number_observed: 1,
      object_refs: objectRefs,
      labels: [
        `honeytoken:${h.token_id || "unknown"}`,
        `decoy:${h.decoy || "unknown"}`,
        ...(ip && isPrivateIp(ip) ? ["rfc1918-lab-address"] : []),
      ],
    });
  }

  return {
    type: "bundle",
    id: `bundle--${crypto.randomUUID()}`,
    generated_at_note: undefined,
    objects,
  };
}

module.exports = { buildStixBundle, isPrivateIp };
