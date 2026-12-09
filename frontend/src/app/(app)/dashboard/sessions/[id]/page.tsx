import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { api } from "@/lib/api";
import type { Session } from "@/lib/types";
import { formatNumber, formatTime, visible } from "@/lib/format";
import { getTz } from "@/lib/tz";
import { PageHeader, Panel, StatCell, TechniqueChip, Empty, DecoyBadge } from "@/components/ui";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  return { title: `Session ${decodeURIComponent(id)}` };
}

type TimelineItem = {
  key: string;
  ts: number;
  time: string;
  kind: "event" | "decision" | "lateral";
  title: string;
  detail: string;
  badge?: string;
  tone?: "danger" | "ok" | "warn" | "neutral";
};

export default async function SessionDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id: rawId } = await params;
  const id = decodeURIComponent(rawId);
  const tz = await getTz();

  let session: Session | null = null;
  try {
    session = await api<Session>(`/sessions/${encodeURIComponent(id)}`);
  } catch {
    notFound();
  }

  if (!session) notFound();

  const duration = session.duration_s ?? 0;
  const techniques = session.techniques ?? [];
  const eventsDetail = session.events_detail ?? [];
  const decisions = session.decisions ?? [];
  const lateral = session.lateral ?? [];

  const timeline: TimelineItem[] = [];
  for (let i = 0; i < eventsDetail.length; i++) {
    const e = eventsDetail[i];
    const detailParts: string[] = [];
    if (e.username != null) detailParts.push(`user=${visible(e.username)}${e.success !== undefined ? (e.success ? " (accepted)" : " (failed)") : ""}`);
    if (e.command) detailParts.push(`cmd: ${visible(e.command)}`);
    if (e.honeytoken) detailParts.push(`honeytoken HIT: ${e.honeytoken.id} (planted in ${e.honeytoken.planted_in})`);
    if (e.lateral_attempt) detailParts.push(`lateral target: ${e.lateral_target || "internal"}`);

    timeline.push({
      key: `ev-${e._id || i}`,
      ts: new Date(e.timestamp).getTime(),
      time: e.timestamp,
      kind: "event",
      title: `${e.decoy} · ${e.event_type.replace(/_/g, " ")}`,
      detail: detailParts.join(" · ") || `${e.protocol} telemetry`,
      badge: e.honeytoken ? "HONEYTOKEN" : e.lateral_attempt ? "LATERAL" : undefined,
      tone: e.honeytoken || e.lateral_attempt || e.success ? "danger" : "neutral",
    });
  }

  for (let i = 0; i < decisions.length; i++) {
    const d = decisions[i];
    const verified = Boolean(d.applied_action?.verified);
    timeline.push({
      key: `dec-${d._id || i}`,
      ts: new Date(d.timestamp).getTime(),
      time: d.timestamp,
      kind: "decision",
      title: `RL ${d.phase || "final"}${d.seq != null ? ` #${d.seq}` : ""}: ${d.action}`,
      detail: `${verified ? "applied (verified)" : "recorded only"}${d.applied_action?.type ? ` · ${d.applied_action.type}` : ""}${d.latency_ms != null ? ` · ${d.latency_ms}ms` : ""}${d.top_reasons?.length ? ` · ${d.top_reasons.join(", ")}` : ""}`,
      badge: verified ? "APPLIED" : d.fallback ? "FALLBACK" : "RECORDED",
      tone: verified ? "ok" : d.fallback ? "warn" : "neutral",
    });
  }

  for (let i = 0; i < lateral.length; i++) {
    const l = lateral[i];
    timeline.push({
      key: `lat-${l._id || i}`,
      ts: new Date(l.timestamp).getTime(),
      time: l.timestamp,
      kind: "lateral",
      title: `Lateral hop: ${l.source_host} -> ${l.target_host} (${l.protocol})`,
      detail: visible(l.command),
      badge: "LATERAL",
      tone: "danger",
    });
  }

  timeline.sort((a, b) => a.ts - b.ts);

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <PageHeader
        title={`Session: ${session.session}`}
        subtitle={`Chronological telemetry & RL decision timeline on decoy '${session.decoy}' (${tz}).`}
      >
        <div className="flex flex-wrap items-center gap-4 text-xs">
          <Link
            href={`/dashboard/reports?ip=${encodeURIComponent(session.src_ip)}&session=${encodeURIComponent(session.session)}`}
            className="smooth rounded-md border border-line-strong bg-surface px-3 py-1.5 font-medium text-fg hover:bg-surface-2"
          >
            Write incident report
          </Link>
          <Link href="/dashboard/sessions" className="text-muted hover:text-fg">
            &larr; Back to Sessions List
          </Link>
        </div>
      </PageHeader>

      <div className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-line bg-line lg:grid-cols-4">
        <StatCell label="Decoy Target" value={session.decoy} note={session.login_success ? "Authentication Access Granted" : "Auth Failed / Probed"} />
        <StatCell label="Attacker IP" value={session.src_ip} note="Click to view IP profile" href={`/dashboard/attackers/${encodeURIComponent(session.src_ip)}`} />
        <StatCell label="Session Duration" value={`${duration}s`} note={`Started ${formatTime(session.start, tz, true)}`} />
        <StatCell label="Commands Captured" value={formatNumber(session.commands.length)} note={`${session.logins.length} login attempts · ${decisions.length} decisions`} />
      </div>

      {session.actor && (
        <Panel
          title={`Actor Classification: ${session.actor.actor_type.replace("_", " ")} (${Math.round(session.actor.confidence * 100)}%)`}
          hint={`Skill level: ${session.actor.skill_level}${session.arm ? ` · Arm: ${session.arm}` : ""} · heuristic`}
        >
          <ul className="list-disc space-y-1 pl-5 text-sm text-muted">
            {session.actor.reasons.map((r, i) => (
              <li key={i}>{r}</li>
            ))}
          </ul>
        </Panel>
      )}

      <Panel title={`Attack & Decision Timeline (${timeline.length})`} hint="Events, lateral movement, and verified vs recorded RL actions" flush>
        {timeline.length === 0 ? (
          <Empty title="No granular timeline events found for this session" />
        ) : (
          <ol className="divide-y divide-line">
            {timeline.map((item) => {
              const badgeCls =
                item.tone === "danger"
                  ? "border-danger/40 bg-danger/10 text-danger"
                  : item.tone === "ok"
                    ? "border-ok/40 bg-ok/10 text-ok"
                    : item.tone === "warn"
                      ? "border-warn/40 bg-warn/10 text-warn"
                      : "border-line-strong text-muted";
              return (
                <li key={item.key} className="flex flex-wrap items-start justify-between gap-3 px-4 py-3 text-sm hover:bg-surface-2">
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs text-muted">{formatTime(item.time, tz, true)}</span>
                      <span className="font-medium text-fg">{item.title}</span>
                      {item.badge && (
                        <span className={`rounded border px-1.5 py-0.5 font-mono text-[10px] font-medium ${badgeCls}`}>
                          {item.badge}
                        </span>
                      )}
                    </div>
                    <p className="font-mono text-xs text-muted break-all">{item.detail}</p>
                  </div>
                </li>
              );
            })}
          </ol>
        )}
      </Panel>

      <div className="grid gap-6 lg:grid-cols-2">
        <Panel title="Login Credentials Tried">
          {session.logins.length === 0 ? (
            <Empty title="No explicit login attempts recorded" />
          ) : (
            <div className="flex flex-wrap gap-2">
              {session.logins.map((l, idx) => (
                <div
                  key={idx}
                  className={`flex items-center gap-2 rounded border px-3 py-1.5 text-sm ${
                    l.success
                      ? "border-danger/40 bg-danger/10 text-danger"
                      : "border-line bg-surface-2 text-muted"
                  }`}
                >
                  <span className="font-mono">{visible(l.username)}</span>
                  {l.password && <span className="font-mono text-faint">({visible(l.password)})</span>}
                  <span className="text-xs font-semibold">{l.success ? "ACCEPTED" : "FAILED"}</span>
                </div>
              ))}
            </div>
          )}
        </Panel>

        <Panel title="Primary Decoy & Techniques">
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-sm">
              <span className="text-faint">Decoy:</span>
              <DecoyBadge decoy={session.decoy} />
            </div>
            {techniques.length > 0 ? (
              <div className="flex flex-wrap gap-2">
                {techniques.map((t) => (
                  <TechniqueChip key={t.id} id={t.id} name={t.name} />
                ))}
              </div>
            ) : (
              <p className="text-xs text-faint">No ATT&amp;CK technique matched in this session.</p>
            )}
          </div>
        </Panel>
      </div>

      <Panel title="Command Execution Sequence" flush>
        {session.commands.length === 0 ? (
          <Empty title="No shell commands executed during this session" />
        ) : (
          <div className="divide-y divide-line font-mono text-sm">
            {session.commands.map((cmd, idx) => {
              const cmdText = typeof cmd === "string" ? cmd : cmd.command;
              return (
                <div key={idx} className="flex items-center gap-4 px-4 py-3 hover:bg-surface-2">
                  <span className="text-xs text-faint tabular-nums">#{idx + 1}</span>
                  <span className="text-brand">$</span>
                  <span className="flex-1 select-all text-fg">{visible(cmdText)}</span>
                </div>
              );
            })}
          </div>
        )}
      </Panel>
    </div>
  );
}