import type { Metadata } from "next";
import { api } from "@/lib/api";
import { formatTime } from "@/lib/format";
import { getTz } from "@/lib/tz";
import { PageHeader, Panel, Empty, StatCell } from "@/components/ui";
import { PolicyBrain, RingGauge } from "@/components/viz";

export const metadata: Metadata = { title: "Adaptive Engine" };

type Decision = {
  _id: string;
  timestamp: string;
  src_ip: string;
  session: string | null;
  phase?: "live" | "final" | string;
  seq?: number | null;
  latency_ms?: number | null;
  arm?: string;
  skill_level?: string;
  action: string;
  fallback: boolean;
  model_version: string;
  top_reasons?: string[];
  applied_action?: { type?: string; target_decoy?: string; verified?: boolean };
};

type Stats = {
  total: number;
  by_action: Record<string, number>;
  by_phase?: { live?: number; final?: number };
  live_latency_ms?: { count?: number; median?: number | null; p95?: number | null };
  fallback_count: number;
  latest_decision: string | null;
};

const ACTION_COLOR: Record<string, string> = {
  maintain: "#8ba3c7",
  escalate_tier: "#e5a93d",
  plant_breadcrumb: "#b794f6",
  observe_only: "#5cc98a",
};

function ActionPill({ action }: { action: string }) {
  const c = ACTION_COLOR[action] ?? "#9aa4b2";
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 font-mono text-xs"
      style={{ color: c, borderColor: `${c}55`, background: `${c}14` }}
    >
      <span className="size-1.5 rounded-full" style={{ background: c }} />
      {action}
    </span>
  );
}

export default async function AdaptivePage() {
  const tz = await getTz();
  let stats: Stats | null = null;
  let decisions: Decision[] = [];
  let failed = false;

  try {
    [stats, decisions] = await Promise.all([
      api<Stats>("/adaptive/stats"),
      api<Decision[]>("/adaptive/decisions?limit=50"),
    ]);
  } catch {
    failed = true;
  }

  const liveCount = stats?.by_phase?.live ?? 0;
  const finalCount = stats?.by_phase?.final ?? 0;
  const medLat = stats?.live_latency_ms?.median;
  const p95Lat = stats?.live_latency_ms?.p95;
  const total = stats?.total ?? 0;
  const fbRate = total > 0 ? (stats?.fallback_count ?? 0) / total : 0;
  const verified = decisions.filter((d) => d.applied_action?.verified).length;
  const verifiedRate = decisions.length > 0 ? verified / decisions.length : 0;
  const liveShare = total > 0 ? liveCount / total : 0;

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <PageHeader
        title="Adaptive Engine"
        subtitle={`A PPO policy watches every session and picks how the honeynet reacts. Decisions are made live, during a session, and again when it ends. Times in ${tz}.`}
      />

      {failed || !stats ? (
        <Panel title="Adaptive data">
          <p className="text-sm text-danger">
            Could not load adaptive data from the API. The API may not have the adaptive routes yet.
          </p>
        </Panel>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-line bg-line lg:grid-cols-4">
            <StatCell label="Total decisions" value={total.toLocaleString("en-US")} note={`${liveCount.toLocaleString("en-US")} live, ${finalCount.toLocaleString("en-US")} at session end`} />
            <StatCell label="Live latency (median)" value={medLat != null ? `${medLat}ms` : "-"} note={p95Lat != null ? `p95 ${p95Lat}ms` : "No live samples yet"} />
            <StatCell label="Safe fallback" value={stats.fallback_count.toLocaleString("en-US")} note={`${(fbRate * 100).toFixed(1)}% of decisions`} alert={fbRate > 0.2} />
            <StatCell label="Latest decision" value={stats.latest_decision ? formatTime(stats.latest_decision, tz, true) : "-"} note="Most recent policy output" />
          </div>

          <Panel title="Policy brain" hint="where the PPO agent sends its decisions">
            <div className="grid items-center gap-6 lg:grid-cols-[1.6fr_1fr]">
              <PolicyBrain counts={stats.by_action ?? {}} total={total} fallback={stats.fallback_count} />
              <div className="grid grid-cols-2 gap-6 lg:grid-cols-1 xl:grid-cols-2">
                <RingGauge value={1 - Math.min(1, fbRate)} display={`${((1 - fbRate) * 100).toFixed(0)}%`} label="Model in control" note="decisions not on fallback" tone={fbRate > 0.2 ? "danger" : fbRate > 0.08 ? "warn" : "ok"} />
                <RingGauge value={verifiedRate} display={`${(verifiedRate * 100).toFixed(0)}%`} label="Verified effects" note={`${verified} of last ${decisions.length}`} tone="brand" />
              </div>
            </div>
            <p className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-muted">
              <span className="flex items-center gap-2"><span className="size-2 rounded-full bg-danger" /> Red ring: share of decisions that used the safe fallback ({(fbRate * 100).toFixed(1)}%)</span>
              <span>Live share: {(liveShare * 100).toFixed(0)}%</span>
            </p>
          </Panel>

          <Panel
            title="Latest decisions"
            hint="the reasons are rule-based, built from session features"
            flush
          >
            {decisions.length === 0 ? (
              <Empty title="No decisions yet" />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[780px] text-left text-sm">
                  <thead className="border-b border-line text-xs text-faint">
                    <tr>
                      <th className="px-4 py-2 font-normal">Time ({tz})</th>
                      <th className="px-4 py-2 font-normal">Attacker / session</th>
                      <th className="px-4 py-2 font-normal">Phase / seq</th>
                      <th className="px-4 py-2 font-normal">Action</th>
                      <th className="px-4 py-2 font-normal">Why</th>
                      <th className="px-4 py-2 font-normal">Effect</th>
                      <th className="px-4 py-2 font-normal">Model / Arm</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {decisions.map((d) => (
                      <tr key={d._id}>
                        <td className="px-4 py-3 font-mono text-xs text-muted">{formatTime(d.timestamp, tz)}</td>
                        <td className="px-4 py-3 font-mono text-xs">
                          <div>{d.src_ip}</div>
                          {d.session && <div className="max-w-[160px] truncate text-faint">{d.session}</div>}
                        </td>
                        <td className="px-4 py-3 font-mono text-xs">
                          <div>{d.phase || "final"}{d.seq != null ? ` #${d.seq}` : ""}</div>
                          {d.latency_ms != null && <div className="text-faint">{d.latency_ms}ms</div>}
                        </td>
                        <td className="px-4 py-3">
                          <ActionPill action={d.action} />
                          {d.fallback && <span className="ml-2 rounded-full bg-danger/15 px-2 py-0.5 text-[11px] font-medium text-danger">fallback</span>}
                          {d.skill_level && <div className="mt-1 text-xs text-faint">skill: {d.skill_level}</div>}
                        </td>
                        <td className="px-4 py-3 text-xs">{d.top_reasons?.length ? d.top_reasons.join(" · ") : "-"}</td>
                        <td className="px-4 py-3 text-xs text-muted">
                          <span className={`inline-flex items-center gap-1.5 ${d.applied_action?.verified ? "font-medium text-ok" : "text-muted"}`}>
                            <span className={`size-1.5 rounded-full ${d.applied_action?.verified ? "bg-ok" : "bg-faint"}`} />
                            {d.applied_action?.verified ? "applied" : "recorded"}
                          </span>
                          {d.applied_action?.type ? ` · ${d.applied_action.type}` : ""}
                        </td>
                        <td className="px-4 py-3 font-mono text-xs text-faint">
                          <div>{d.model_version}</div>
                          {d.arm && <div>{d.arm}</div>}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Panel>
        </>
      )}
    </div>
  );
}
