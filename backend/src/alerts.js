const http = require("http");
const https = require("https");

const WEBHOOK_URL = (process.env.ALERT_WEBHOOK_URL || "").trim();
const MAX_PER_MINUTE = 20;
const recentSent = [];

function parseWebhookUrl(raw) {
  if (!raw) return null;
  try {
    const u = new URL(raw);
    if (u.protocol !== "http:" && u.protocol !== "https:") return null;
    return u;
  } catch {
    return null;
  }
}

function sendOnce(targetUrl, payload) {
  return new Promise((resolve) => {
    try {
      const lib = targetUrl.protocol === "https:" ? https : http;
      const body = JSON.stringify(payload);
      const req = lib.request(
        targetUrl,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Content-Length": Buffer.byteLength(body),
          },
          timeout: 2500,
        },
        (res) => {
          res.resume();
          resolve(res.statusCode >= 200 && res.statusCode < 300);
        }
      );
      req.on("error", () => resolve(false));
      req.on("timeout", () => {
        req.destroy();
        resolve(false);
      });
      req.write(body);
      req.end();
    } catch {
      resolve(false);
    }
  });
}

async function maybeSendAlert(db, doc, meta = null) {
  const reasons = [];
  if (doc.honeytoken) reasons.push(`honeytoken:${doc.honeytoken.id}`);
  if (doc.lateral_attempt) reasons.push(`lateral_attempt:${doc.lateral_target || "internal"}`);
  if (meta?.skill_level === "high" && doc.event_type === "command" && doc.command) {
    reasons.push("high_skill_command");
  }
  if (!reasons.length) return false;

  const reason = reasons[0];
  const dedupeKey = `${doc.session || doc.src_ip || doc.decoy}:${reason}`;

  try {
    const res = await db.collection("alert_log").updateOne(
      { _id: dedupeKey },
      {
        $setOnInsert: {
          _id: dedupeKey,
          reason,
          reasons,
          session: doc.session || null,
          src_ip: doc.src_ip || null,
          decoy: doc.decoy,
          created_at: new Date(),
        },
      },
      { upsert: true }
    );
    if (res.upsertedCount === 0) return false; // already alerted for this session/reason
  } catch {
    return false;
  }

  const targetUrl = parseWebhookUrl(WEBHOOK_URL);
  if (!targetUrl) return false;

  const now = Date.now();
  while (recentSent.length && recentSent[0] < now - 60_000) recentSent.shift();
  if (recentSent.length >= MAX_PER_MINUTE) {
    console.warn(`alert skipped (rate limit): ${dedupeKey}`);
    return false;
  }
  recentSent.push(now);

  const payload = {
    source: "guardnet-honeynet",
    timestamp: new Date().toISOString(),
    reason,
    reasons,
    decoy: doc.decoy,
    protocol: doc.protocol || null,
    src_ip: doc.src_ip || null,
    session: doc.session || null,
    honeytoken: doc.honeytoken ? { id: doc.honeytoken.id, planted_in: doc.honeytoken.planted_in } : null,
    command: doc.command ? String(doc.command).slice(0, 200) : null,
  };

  let ok = await sendOnce(targetUrl, payload);
  if (!ok) {
    await new Promise((r) => setTimeout(r, 500));
    ok = await sendOnce(targetUrl, payload);
  }
  console.log(`alert webhook (${ok ? "delivered" : "failed"}): ${dedupeKey}`);
  return ok;
}

module.exports = { maybeSendAlert, parseWebhookUrl };
