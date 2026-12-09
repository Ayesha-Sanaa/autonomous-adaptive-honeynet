import type { Metadata } from "next";
import type { CSSProperties } from "react";
import Link from "next/link";
import { WarningCircle } from "@phosphor-icons/react/dist/ssr";
import { api } from "@/lib/api";
import type { Attacker, Counted, EventRow, HoneytokensResponse, OpsSummary, Session, Stats } from "@/lib/types";
import { fillDays, formatDay, formatNumber, formatTime, isPrivateIp, relativeTime, visible } from "@/lib/format";
import { getTz } from "@/lib/tz";
import { AutoRefresh } from "@/components/auto-refresh";
import { AttackMatrix, tacticLabel } from "@/components/attack-matrix";
import { DayBars } from "@/components/day-bars";
import { Donut, PALETTE } from "@/components/donut";
import { CredentialPairs, Funnel, HourHeat, type Pair } from "@/components/insights";
import { DecoyBadge, Empty, PageHeader, Panel, ScannerBadge, StatCell, TechniqueChip, decoyColor, decoyLabel } from "@/components/ui";

export const metadata: Metadata = { title: "Overview" };

// An attacker with this many events or more is flagged as heavy activity.
const HEAVY_EVENTS = 10;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const DAY_MS = 86_400_000;
const MAX_SPAN = 90;

function parseDay(s?: string): Date | null {
  if (!s || !DATE_RE.test(s)) return null;
  const d = new Date(`${s}T00:00:00Z`);
  return Number.isNaN(d.getTime()) ? null : d;
}

const isoDay = (d: Date) => d.toISOString().slice(0, 10);
type AdaptiveStats = {
  total: number;
  by_action: Record<string, number>;
  fallback_count: number;
  latest_decision: string | null;
};

type CrdtSummary = { nodes_total: number; nodes_up: number; ips_total: number };

const ACTION_LABELS: [string, string][] = [
  ["maintain", "Maintain"],
  ["escalate_tier", "Escalate tier"],
  ["plant_breadcrumb", "Plant breadcrumb"],
  ["observe_only", "Observe only"],
];
function Severity({ level }: { level: "High" | "Medium" }) {
  const cls = level === "High" ? "border-danger/40 bg-danger/10 text-danger" : "border-warn/40 bg-warn/10 text-warn";
  return <span className={`shrink-0 rounded border px-1.5 py-0.5 text-[11px] font-medium ${cls}`}>{level}</span>;
}

const rowLink = "smooth flex items-center justify-between gap-3 px-4 py-3 hover:bg-surface-2";

function TopList({ title, rows, color }: { title: string; rows: Counted[]; color: string }) {
  const max = Math.max(1, ...rows.map((r) => r.count));
  return (
    <div>
      <h3 className="px-4 pt-4 text-xs font-medium text-muted">{title}</h3>
      {rows.length === 0 ? (
        <p className="px-4 py-4 text-sm text-faint">None yet.</p>
      ) : (
        <ul className="space-y-2 px-4 py-3">
          {rows.slice(0, 6).map((r) => (
            <li key={r.value}>
              <div className="flex items-center justify-between gap-3 text-sm">
                <span className="truncate font-mono" title={visible(r.value)}>{visible(r.value)}</span>
                <span className="tabular-nums text-muted">{r.count}</span>
              </div>
              <div className="mt-1 h-1 rounded-sm bg-line">
                <div className="h-full rounded-sm" style={{ width: `${Math.max(4, (r.count / max) * 100)}%`, background: color }} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function PostureRing({ score }: { score: number }) {
  const r = 52;
  const c = 2 * Math.PI * r;
  const o = c * (1 - score / 100);
  const color = score >= 80 ? "#5cc98a" : score >= 50 ? "#ec8b3c" : "#f0616d";
  const tone = score >= 80 ? "text-ok" : score >= 50 ? "text-warn" : "text-danger";
  const vars = { "--c": c, "--o": o } as CSSProperties;
  return (
    <div className="relative size-40 shrink-0">
      <style>{`@keyframes gn-ring{from{stroke-dashoffset:var(--c)}to{stroke-dashoffset:var(--o)}}.gn-ring{animation:gn-ring 1.4s cubic-bezier(.16,1,.3,1) both}@media (prefers-reduced-motion:reduce){.gn-ring{animation:none}}`}</style>
      <svg viewBox="0 0 120 120" className="size-full -rotate-90" aria-hidden="true">
        <circle cx="60" cy="60" r={r} fill="none" stroke="#252c38" strokeWidth="9" />
        <circle
          className="gn-ring"
          cx="60"
          cy="60"
          r={r}
          fill="none"
          stroke={color}
          strokeWidth="9"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={o}
          style={{ ...vars, filter: `drop-shadow(0 0 7px ${color}99)` }}
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center">
        <div>
          <div className={`font-mono text-5xl font-semibold tabular-nums ${tone}`}>{score}</div>
          <div className="mt-0.5 text-xs text-faint">out of 100</div>
        </div>
      </div>
    </div>
  );
}

function Factor({ label, value, tone }: { label: string; value: string; tone: "ok" | "warn" | "danger" }) {
  const text = tone === "ok" ? "text-ok" : tone === "warn" ? "text-warn" : "text-danger";
  const dot = tone === "ok" ? "bg-ok" : tone === "warn" ? "bg-warn" : "bg-danger";
  return (
    <div className="smooth rounded-lg border border-line bg-bg px-3.5 py-3 hover:border-line-strong">
      <div className="flex items-center gap-2 text-xs text-faint">
        <span className={`size-1.5 rounded-full ${dot}`} />
        {label}
      </div>
      <div className={`mt-1.5 font-mono text-sm ${text}`}>{value}</div>
    </div>
  );
}

export default async function OverviewPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; to?: string }>;
}) {
  const sp = await searchParams;
  const tz = await getTz();
  const nowDate = new Date();
  const todayUtc = new Date(Date.UTC(nowDate.getUTCFullYear(), nowDate.getUTCMonth(), nowDate.getUTCDate()));
  let toD = parseDay(sp.to) ?? todayUtc;
  if (toD > todayUtc) toD = todayUtc;
  let fromD = parseDay(sp.from) ?? new Date(toD.getTime() - 13 * DAY_MS);
  if (fromD > toD) fromD = toD;
  if (Math.round((toD.getTime() - fromD.getTime()) / DAY_MS) + 1 > MAX_SPAN) {
    fromD = new Date(toD.getTime() - (MAX_SPAN - 1) * DAY_MS);
  }
  const spanDays = Math.round((toD.getTime() - fromD.getTime()) / DAY_MS) + 1;
  const daysBack = Math.round((todayUtc.getTime() - fromD.getTime()) / DAY_MS) + 1;

  const [stats, attackers, sessions, events] = await Promise.all([
    api<Stats>(`/stats?days=${daysBack}`),
    api<Attacker[]>("/attackers?limit=200"),
    api<Session[]>("/sessions?limit=200"),
    api<EventRow[]>("/events?limit=200"),
  ]);
  const recent = events.slice(0, 12);
  let adaptive: AdaptiveStats | null = null;
  let crdt: CrdtSummary | null = null;
  let honeytokens: HoneytokensResponse | null = null;
  let ops: OpsSummary | null = null;
  try {
    adaptive = await api<AdaptiveStats>("/adaptive/stats");
  } catch {
    adaptive = null;
  }
  try {
    crdt = await api<CrdtSummary>("/crdt");
  } catch {
    crdt = null;
  }
  try {
    honeytokens = await api<HoneytokensResponse>("/honeytokens");
  } catch {
    honeytokens = null;
  }
  try {
    ops = await api<OpsSummary>("/ops");
  } catch {
    ops = null;
  }

  const sidecarDown = ops?.sidecar?.model_loaded ? 0 : 1;
  const fallbackRate = ops?.fallback_rate ?? 0;
  const fallbackPenalty = ops ? Math.min(25, Math.round(fallbackRate * 50)) : 0;
  const crdtDown = crdt
    ? Math.max(0, crdt.nodes_total - crdt.nodes_up)
    : ops
      ? Math.max(0, ops.crdt.nodes_total - ops.crdt.nodes_up)
      : 0;
  const crdtPenalty = 15 * crdtDown;
  const collectorLagging = Boolean(ops && ops.collector_sources.some((s) => s.lag_s != null && s.lag_s > 120));
  const lagPenalty = collectorLagging ? 15 : 0;
  const backupStale = !ops || ops.last_backup_age_s == null || ops.last_backup_age_s > 86400;
  const backupPenalty = backupStale ? 10 : 0;
  const hitTokens = honeytokens ? honeytokens.tokens.filter((t) => t.hit).length : 0;
  const tokenPenalty = Math.min(20, 5 * hitTokens);
  const postureScore = Math.max(
    0,
    100 - 20 * sidecarDown - fallbackPenalty - crdtPenalty - lagPenalty - backupPenalty - tokenPenalty
  );
  const postureTone = postureScore >= 80 ? "text-ok" : postureScore >= 50 ? "text-warn" : "text-danger";

  const techniques = new Map<string, { id: string; name: string; tactics: string[]; count: number }>();
  const bump = (t: { id: string; name: string; tactics: string[] }, by: number) => {
    const cur = techniques.get(t.id) ?? { ...t, count: 0 };
    cur.count += by;
    techniques.set(t.id, cur);
  };
  for (const a of attackers) {
    for (const t of a.techniques) bump(t, t.events);
    for (const b of a.behaviours) bump(b, 1);
  }
  const techList = [...techniques.values()];

  const byTactic = new Map<string, number>();
  for (const t of techList) byTactic.set(t.tactics[0] ?? "other", (byTactic.get(t.tactics[0] ?? "other") ?? 0) + t.count);

  const breached = sessions.filter((s) => s.login_success);
  const scanners = attackers.filter((a) => a.behaviours.some((b) => b.id === "T1595"));
  const scannerIps = new Set(scanners.map((a) => a.src_ip));
  const heavy = attackers.filter((a) => a.events >= HEAVY_EVENTS && !scannerIps.has(a.src_ip));
  const days = fillDays(stats.by_day, spanDays, toD);
  const dayKeys = new Set(days.map((d) => d.day));
  const maxAttacker = Math.max(1, ...attackers.map((a) => a.events));
  const now = Date.now();

  const todayCount = fillDays(stats.by_day, 1)[0]?.count ?? 0;
  const active24 = attackers.filter((a) => now - new Date(a.last_seen).getTime() < 86_400_000).length;
  const busiest = attackers.reduce<Attacker | null>((m, a) => (!m || a.events > m.events ? a : m), null);

  const tzOffsetH = tz === "PKT" ? 5 : 0;
  const hours = Array.from({ length: 24 }, () => 0);
  for (const e of events) {
    const h = new Date(e.timestamp).getUTCHours();
    if (!Number.isNaN(h)) hours[(h + tzOffsetH) % 24] += 1;
  }

  const pairMap = new Map<string, Pair>();
  for (const e of events) {
    if (e.username == null || e.password == null) continue;
    const key = `${e.username}\u0000${e.password}`;
    const cur = pairMap.get(key) ?? { user: e.username, pass: e.password, count: 0, worked: false };
    cur.count += 1;
    if (e.success) cur.worked = true;
    pairMap.set(key, cur);
  }
  const pairs = [...pairMap.values()].sort((a, b) => b.count - a.count).slice(0, 6);

  const funnel = [
    { label: "Connected", note: "every tracked session", count: sessions.length, color: "#8ba3c7" },
    { label: "Tried to log in", note: "sent a username and password", count: sessions.filter((s) => s.logins.length > 0).length, color: "#e5a93d" },
    { label: "Got in", note: "a login worked on a decoy shell", count: breached.length, color: "#ec8b3c" },
    { label: "Ran commands", note: "typed something in the shell", count: sessions.filter((s) => s.commands.length > 0).length, color: "#f0616d" },
  ];

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <AutoRefresh seconds={30} />
      <PageHeader title="Overview" subtitle={`Times are in ${tz}. Auto-refreshes every 30s.`}>
        <div className="flex flex-wrap items-center gap-3">
          <a
            href="/api/stix"
            download="guardnet-stix-2.1.json"
            className="smooth rounded-full border border-line-strong bg-surface px-4 py-2 text-xs font-medium text-fg hover:border-brand hover:text-brand"
          >
            Export STIX 2.1
          </a>
          <p className="text-xs text-faint">Updated {formatTime(new Date(), tz, true)}</p>
        </div>
      </PageHeader>

      <p className="max-w-3xl text-lg leading-relaxed text-muted">
        {stats.total === 0 ? (
          "Nothing has touched the decoys yet."
        ) : (
          <>
            So far the decoys captured <span className="text-fg">{formatNumber(stats.total)}</span> events from <span className="text-fg">{formatNumber(attackers.length)}</span> {attackers.length === 1 ? "attacker" : "attackers"}.
            {busiest && <> The most active is <span className="font-mono text-fg">{busiest.src_ip}</span> with {formatNumber(busiest.events)} events, last seen {relativeTime(busiest.last_seen, now)}.</>}
          </>
        )}
      </p>

      {(breached.length > 0 || scanners.length > 0) && (
        <Link
          href={breached.length > 0 ? "/dashboard/sessions?login=success" : "/dashboard/attackers"}
          className="smooth flex items-center gap-3 rounded-xl border border-danger/40 bg-danger/10 px-5 py-3.5 text-sm hover:bg-danger/20"
        >
          <WarningCircle size={20} className="shrink-0 text-danger" />
          <span className="flex-1">
            {breached.length > 0 && <>{breached.length} {breached.length === 1 ? "session" : "sessions"} got a working login on a decoy shell. </>}
            {scanners.length > 0 && <>{scanners.length} {scanners.length === 1 ? "attacker" : "attackers"} probed several decoys in a short time. </>}
            Open the details to see what they did.
          </span>
        </Link>
      )}

      <div className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-line bg-line lg:grid-cols-5">
        <StatCell href="/dashboard/decoys" label="Events captured" value={formatNumber(stats.total)} note={`${formatNumber(todayCount)} today, ${stats.by_decoy.length} decoys reporting`} />
        <StatCell href="/dashboard/attackers" label="Attackers" value={formatNumber(attackers.length)} note={`${active24} active in the last 24 hours`} />
        <StatCell href="/dashboard/sessions" label="Sessions" value={formatNumber(sessions.length)} note="tracked connections" />
        <StatCell href="/dashboard/sessions?login=success" label="Logins that worked" value={formatNumber(breached.length)} note="got into a decoy shell" alert={breached.length > 0} />
        <StatCell href="/dashboard/mitre" label="ATT&CK techniques" value={formatNumber(techniques.size)} note="distinct techniques seen" className="col-span-2 lg:col-span-1" />
      </div>

      <Panel
        title="Honeynet Posture Score"
        hint="Deterministic health &amp; exposure formula computed from live cluster state"
      >
        <div className="flex flex-col gap-8 lg:flex-row lg:items-center">
          <PostureRing score={postureScore} />
          <div className="grid flex-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
            <Factor label="RL Sidecar" value={sidecarDown ? "-20 (down)" : "0 (loaded)"} tone={sidecarDown ? "danger" : "ok"} />
            <Factor label="Fallback rate" value={`-${fallbackPenalty} (${(fallbackRate * 100).toFixed(0)}%)`} tone={fallbackPenalty > 0 ? "warn" : "ok"} />
            <Factor label="CRDT mesh" value={`-${crdtPenalty} (${crdtDown} down)`} tone={crdtPenalty > 0 ? "danger" : "ok"} />
            <Factor label="Collector lag" value={`-${lagPenalty} (${collectorLagging ? ">120s" : "ok"})`} tone={lagPenalty > 0 ? "danger" : "ok"} />
            <Factor label="Mongo backup" value={`-${backupPenalty} (${backupStale ? ">24h/none" : "fresh"})`} tone={backupPenalty > 0 ? "warn" : "ok"} />
            <Factor label="Tokens hit" value={`-${tokenPenalty} (${hitTokens} hit)`} tone={tokenPenalty > 0 ? "danger" : "ok"} />
          </div>
        </div>
        <p className="mt-3 font-mono text-[11px] text-faint">
          Formula: 100 - 20(sidecar down) - min(25, round(fallback_rate * 50)) - 15(CRDT nodes down) - 15(lag &gt; 120s) - 10(backup &gt; 24h) - min(20, 5 * hit_tokens)
        </p>
      </Panel>

      <div className="grid gap-6 lg:grid-cols-2">
        <Panel title="Adaptive engine" hint="PPO decisions on finished SSH sessions">
          {adaptive === null ? (
            <p className="text-sm text-muted">Adaptive data is not available right now.</p>
          ) : (
            <div>
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                {ACTION_LABELS.map(([key, label]) => (
                  <div key={key}>
                    <div className="text-xs text-faint">{label}</div>
                    <div className="mt-1 font-mono text-2xl tabular-nums">{adaptive.by_action?.[key] ?? 0}</div>
                  </div>
                ))}
              </div>
              <p className="mt-4 text-xs text-muted">
                {formatNumber(adaptive.total)} decisions, {formatNumber(adaptive.fallback_count)} used the safe fallback.{" "}
                <Link href="/dashboard/adaptive" className="underline decoration-line-strong underline-offset-4 hover:text-fg">Open the engine</Link>
              </p>
            </div>
          )}
        </Panel>

        <Panel title="Shared attacker state" hint="CRDT sync between decoys">
          {crdt === null ? (
            <p className="text-sm text-muted">Shared state is not available right now.</p>
          ) : (
            <div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <div className="text-xs text-faint">Sidecars reachable</div>
                  <div className={`mt-1 font-mono text-2xl tabular-nums ${crdt.nodes_up < crdt.nodes_total ? "text-danger" : ""}`}>
                    {crdt.nodes_up} / {crdt.nodes_total}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-faint">Attacker IPs known to all</div>
                  <div className="mt-1 font-mono text-2xl tabular-nums">{formatNumber(crdt.ips_total)}</div>
                </div>
              </div>
              <p className="mt-4 text-xs text-muted">
                Each decoy keeps its own copy and they merge it.{" "}
                <Link href="/dashboard/crdt" className="underline decoration-line-strong underline-offset-4 hover:text-fg">See who saw whom</Link>
              </p>
            </div>
          )}
        </Panel>
      </div>

      <Panel title="Honeytokens" hint="fake decoy credentials &amp; leak attribution">
        {honeytokens === null ? (
          <p className="text-sm text-muted">Honeytoken data is not available right now.</p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {honeytokens.tokens.map((t) => (
              <Link
                key={t.id}
                href="/dashboard/honeytokens"
                className="smooth flex items-center gap-3 rounded-lg border border-line bg-bg px-3.5 py-3 hover:border-line-strong"
              >
                <span className={`size-2 shrink-0 rounded-full ${t.hit ? "animate-pulse bg-danger" : "bg-ok"}`} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-mono text-xs">{t.id}</span>
                  <span className="block truncate text-[11px] text-faint">{t.planted_in}</span>
                </span>
                <span className={`text-xs ${t.hit ? "font-medium text-danger" : "text-faint"}`}>
                  {t.hit ? `hit ${t.hit_count}` : "armed"}
                </span>
              </Link>
            ))}
          </div>
        )}
      </Panel>
      <div className="grid gap-6 xl:grid-cols-3">
        <Panel title="Events per day" hint={`${formatDay(days[0].day)} to ${formatDay(days[days.length - 1].day)}`} className="xl:col-span-2">
                  <form method="get" className="mb-4 flex flex-wrap items-end gap-3 text-sm">
            <label className="flex flex-col gap-1 text-xs text-faint">
              From
              <input type="date" name="from" defaultValue={isoDay(fromD)} max={isoDay(todayUtc)} className="rounded border border-line bg-surface px-2 py-1 text-sm text-fg" />
            </label>
            <label className="flex flex-col gap-1 text-xs text-faint">
              To
              <input type="date" name="to" defaultValue={isoDay(toD)} max={isoDay(todayUtc)} className="rounded border border-line bg-surface px-2 py-1 text-sm text-fg" />
            </label>
            <button type="submit" className="rounded border border-line-strong px-3 py-1 text-sm hover:bg-surface-2">Apply</button>
            <Link href="/dashboard" className="py-1 text-xs text-muted underline decoration-line-strong underline-offset-4 hover:text-fg">Last 14 days</Link>
          </form>
          {stats.total === 0 ? (
            <Empty title="No events yet">They appear here as soon as something touches a decoy.</Empty>
          ) : (
            <DayBars days={days} dayDecoys={(stats.by_day_decoy ?? []).filter((r) => dayKeys.has(r.day))} />
          )}
        </Panel>

        <Panel title="Needs attention" hint="open each one" flush>
          <div className="flex h-full flex-col">
            {breached.length === 0 && scanners.length === 0 && heavy.length === 0 ? (
              <Empty title="Nothing to review">No login has worked on a decoy shell, no attacker probed several decoys, and nobody is sending heavy traffic.</Empty>
            ) : (
              <ul className="divide-y divide-line">
                {breached.slice(0, 4).map((s) => (
                  <li key={s.session}>
                    <Link href={`/dashboard/sessions/${encodeURIComponent(s.session)}`} className={rowLink}>
                      <div className="min-w-0">
                        <div className="text-sm">Logged in as <span className="font-mono">{visible(s.logins.find((l) => l.success)?.username ?? "unknown")}</span></div>
                        <div className="mt-1 text-xs text-faint">{decoyLabel(s.decoy)}, <span className="font-mono">{s.src_ip}</span>, {s.commands.length} {s.commands.length === 1 ? "command" : "commands"}, {relativeTime(s.start, now)}</div>
                      </div>
                      <Severity level="High" />
                    </Link>
                  </li>
                ))}
                {scanners.slice(0, 3).map((a) => (
                  <li key={a.src_ip}>
                    <Link href={`/dashboard/attackers/${encodeURIComponent(a.src_ip)}`} className={rowLink}>
                      <div className="min-w-0">
                        <div className="text-sm">Probed {a.decoys.length} decoys</div>
                        <div className="mt-1 text-xs text-faint"><span className="font-mono">{a.src_ip}</span>, last seen {relativeTime(a.last_seen, now)}</div>
                      </div>
                      <Severity level="Medium" />
                    </Link>
                  </li>
                ))}
                {heavy.slice(0, 3).map((a) => (
                  <li key={a.src_ip}>
                    <Link href={`/dashboard/attackers/${encodeURIComponent(a.src_ip)}`} className={rowLink}>
                      <div className="min-w-0">
                        <div className="text-sm">Sent {formatNumber(a.events)} events</div>
                        <div className="mt-1 text-xs text-faint"><span className="font-mono">{a.src_ip}</span>, {a.decoys.length} of {stats.by_decoy.length} decoys, last seen {relativeTime(a.last_seen, now)}</div>
                      </div>
                      <Severity level="Medium" />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
            <p className="mt-auto border-t border-line px-4 py-3 text-xs leading-relaxed text-faint">
              Listed when a login worked on a decoy shell, an attacker probed several decoys, or one address sent {HEAVY_EVENTS} or more events.
            </p>
          </div>
        </Panel>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Panel title="Events by decoy" hint="click to open">
          {stats.by_decoy.length === 0 ? <Empty title="No decoy has reported yet" /> : (
            <Donut centerLabel="events" slices={stats.by_decoy.map((d) => ({ label: decoyLabel(d.value), value: d.count, color: decoyColor(d.value), href: `/dashboard/decoys#${d.value}` }))} />
          )}
        </Panel>
        <Panel title="What attackers did">
          {stats.by_event_type.length === 0 ? <Empty title="No events yet" /> : (
            <Donut centerLabel="events" slices={stats.by_event_type.slice(0, 6).map((e, i) => ({ label: e.value.replace(/_/g, " "), value: e.count, color: PALETTE[i % PALETTE.length] }))} />
          )}
        </Panel>
        <Panel title="ATT&CK tactics" hint="technique hits">
          {byTactic.size === 0 ? <Empty title="No technique matched yet" /> : (
            <Donut centerLabel="hits" slices={[...byTactic.entries()].sort((a, b) => b[1] - a[1]).map(([t, n], i) => ({ label: tacticLabel(t), value: n, color: PALETTE[i % PALETTE.length], href: `/dashboard/mitre?tactic=${encodeURIComponent(t)}` }))} />
          )}
        </Panel>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Panel title="How far attackers got" hint="sessions">
          {sessions.length === 0 ? <Empty title="No session yet" /> : <Funnel steps={funnel} />}
        </Panel>
        <Panel title="When attacks happen" hint={`hour of day, ${tz}`}>
          <HourHeat hours={hours} sample={events.length} />
        </Panel>
        <Panel title="Logins tried together" hint="username / password" flush>
          <CredentialPairs pairs={pairs} />
        </Panel>
      </div>

      <Panel title="ATT&CK coverage" hint="v20.1">
        <p className="mb-4 text-sm text-muted">The columns are the ATT&CK tactics. Filled cells are techniques seen on the decoys, and a stronger colour means more activity. Click a cell to open it.</p>
        {techList.length === 0 ? <Empty title="No technique matched yet" /> : <AttackMatrix techniques={techList} />}
      </Panel>

      <div className="grid gap-6 xl:grid-cols-3">
        <Panel title="Latest events" hint="newest first" flush className="xl:col-span-2">
          {recent.length === 0 ? (
            <Empty title="No events yet" />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] text-left text-sm">
                <thead className="border-b border-line text-xs text-faint">
                  <tr>
                    <th className="px-4 py-2 font-normal">Time ({tz})</th>
                    <th className="px-4 py-2 font-normal">Decoy</th>
                    <th className="px-4 py-2 font-normal">Event</th>
                    <th className="px-4 py-2 font-normal">Source</th>
                    <th className="px-4 py-2 font-normal">Detail</th>
                    <th className="px-4 py-2 font-normal">ATT&CK</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {recent.map((e) => (
                    <tr key={e._id} className="smooth hover:bg-surface-2">
                      <td className="whitespace-nowrap px-4 py-3 text-muted">{formatTime(e.timestamp, tz)}</td>
                      <td className="px-4 py-3"><DecoyBadge decoy={e.decoy} /></td>
                      <td className="px-4 py-3">{e.event_type.replace(/_/g, " ")}</td>
                      <td className="px-4 py-3 font-mono text-xs">
                        {e.src_ip ? (
                          <Link href={`/dashboard/attackers/${encodeURIComponent(e.src_ip)}`} className="smooth text-fg underline decoration-line-strong underline-offset-4 hover:decoration-brand">{e.src_ip}</Link>
                        ) : (
                          <span className="text-faint">unknown</span>
                        )}
                      </td>
                      <td className="max-w-[220px] truncate px-4 py-3 font-mono text-xs" title={visible(e.command ?? e.username ?? "")}>
                        {e.command ? visible(e.command) : e.username ? (
                          <>
                            {visible(e.username)}{" "}
                            <span className={e.success === false ? "text-danger" : e.success ? "text-ok" : "text-faint"}>
                              {e.success === false ? "failed" : e.success ? "accepted" : ""}
                            </span>
                          </>
                        ) : null}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-1">{e.attack.map((t) => <TechniqueChip key={t.id} id={t.id} name={t.name} />)}</div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Panel>

        <div className="space-y-6">
          <Panel title="Top attackers" hint="by events" flush>
            {attackers.length === 0 ? (
              <Empty title="No attacker seen yet" />
            ) : (
              <ul className="divide-y divide-line">
                {attackers.slice(0, 6).map((a) => (
                  <li key={a.src_ip}>
                    <Link href={`/dashboard/attackers/${encodeURIComponent(a.src_ip)}`} className={`${rowLink} flex-col items-stretch gap-2`}>
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-sm">{a.src_ip}</span>
                          {a.behaviours.some((b) => b.id === "T1595") && <ScannerBadge />}
                          {isPrivateIp(a.src_ip) && <span className="rounded border border-line-strong px-1.5 py-0.5 text-[11px] text-faint" title="This address is inside the test cluster network, not on the internet">internal</span>}
                        </div>
                        <span className="text-sm tabular-nums">{formatNumber(a.events)}</span>
                      </div>
                      <div className="h-1 rounded-sm bg-line">
                        <div className="h-full rounded-sm bg-info" style={{ width: `${Math.max(4, (a.events / maxAttacker) * 100)}%` }} />
                      </div>
                      <div className="flex items-center gap-2 text-xs text-faint">
                        <span className="flex items-center gap-1" aria-hidden="true">
                          {stats.by_decoy.map((d) => (
                            <span key={d.value} className="size-2 rounded-full" style={{ background: decoyColor(d.value), opacity: a.decoys.includes(d.value) ? 1 : 0.2 }} />
                          ))}
                        </span>
                        {a.decoys.length} of {stats.by_decoy.length} decoys, last seen {relativeTime(a.last_seen, now)}
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          <Panel title="What attackers tried" hint="most common first" flush>
            <div className="divide-y divide-line">
              <TopList title="Usernames" rows={stats.top_usernames} color="#8ba3c7" />
              <TopList title="Passwords" rows={stats.top_passwords} color="#e5a93d" />
              <TopList title="Commands in the shell" rows={stats.top_commands} color="#b794f6" />
            </div>
          </Panel>
        </div>
      </div>
    </div>
  );
}
