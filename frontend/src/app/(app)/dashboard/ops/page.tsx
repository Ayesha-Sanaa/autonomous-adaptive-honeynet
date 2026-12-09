import type { Metadata } from "next";
import { api } from "@/lib/api";
import type { OpsSummary } from "@/lib/types";
import { formatTime } from "@/lib/format";
import { getTz } from "@/lib/tz";
import { PageHeader, Panel, StatCell, Empty } from "@/components/ui";
import { AutoRefresh } from "@/components/auto-refresh";
import { RingGauge } from "@/components/viz";

export const metadata: Metadata = { title: "Operations" };

function fmtAge(sec: number | null) {
  if (sec == null) return "none recorded";
  if (sec < 60) return `${sec}s ago`;
  if (sec < 3600) return `${Math.round(sec / 60)}m ago`;
  return `${(sec / 3600).toFixed(1)}h ago`;
}

export default async function OpsPage() {
  const tz = await getTz();
  let ops: OpsSummary | null = null;
  let failed = false;
  try {
    ops = await api<OpsSummary>("/ops");
  } catch {
    failed = true;
  }

  const sidecarOk = !!ops?.sidecar.model_loaded;
  const crdtRatio = ops && ops.crdt.nodes_total > 0 ? ops.crdt.nodes_up / ops.crdt.nodes_total : 0;
  const fb = ops?.fallback_rate ?? 0;
  const backupAge = ops?.last_backup_age_s;
  const backupFresh = backupAge == null ? 0 : Math.max(0, 1 - backupAge / 86400);
  const maxLag = Math.max(1, ...(ops?.collector_sources.map((s) => s.lag_s ?? 0) ?? [1]));

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <AutoRefresh seconds={15} />
      <PageHeader
        title="Operations & Reliability"
        subtitle={`Decision latency, fallback rate, collector lag, RL sidecar health, CRDT peers and MongoDB backup age (${tz}).`}
      />

      {failed || !ops ? (
        <Panel title="Operations status">
          <p className="text-sm text-danger">Could not load /ops from the API.</p>
        </Panel>
      ) : (
        <>
          <Panel title="System health" hint="refreshes every 15 seconds">
            <div className="grid grid-cols-2 gap-8 py-2 lg:grid-cols-4">
              <RingGauge value={sidecarOk ? 1 : 0} display={sidecarOk ? "OK" : "DOWN"} label="RL sidecar" note={sidecarOk ? "ONNX model loaded" : "fallback active"} tone={sidecarOk ? "ok" : "danger"} />
              <RingGauge value={crdtRatio} display={`${ops.crdt.nodes_up}/${ops.crdt.nodes_total}`} label="CRDT mesh" note={`${ops.crdt.ips_total} attacker IPs shared`} tone={crdtRatio === 1 ? "ok" : crdtRatio > 0.5 ? "warn" : "danger"} />
              <RingGauge value={1 - Math.min(1, fb)} display={`${((1 - fb) * 100).toFixed(0)}%`} label="Model in control" note={`${ops.fallback_count} of ${ops.total_decisions} on fallback`} tone={fb > 0.2 ? "danger" : fb > 0.08 ? "warn" : "ok"} />
              <RingGauge value={backupFresh} display={backupAge == null ? "NONE" : backupAge < 3600 ? `${Math.max(1, Math.round(backupAge / 60))}m` : `${(backupAge / 3600).toFixed(1)}h`} label="MongoDB backup" note={fmtAge(backupAge ?? null)} tone={backupAge == null ? "danger" : backupAge > 86400 ? "danger" : "ok"} />
            </div>
          </Panel>

          <div className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-line bg-line lg:grid-cols-4">
            <StatCell
              label="Decision latency (median)"
              value={ops.decision_latency_ms.median != null ? `${ops.decision_latency_ms.median}ms` : "-"}
              note={ops.decision_latency_ms.p95 != null ? `p95: ${ops.decision_latency_ms.p95}ms (${ops.decision_latency_ms.count} live)` : "No live samples yet"}
            />
            <StatCell
              label="Fallback rate"
              value={`${(ops.fallback_rate * 100).toFixed(1)}%`}
              note={`${ops.fallback_count} / ${ops.total_decisions} decisions`}
              alert={ops.fallback_rate > 0.2}
            />
            <StatCell
              label="RL sidecar"
              value={ops.sidecar.model_loaded ? "Healthy" : ops.sidecar.status || "Down"}
              note={ops.sidecar.model_loaded ? "ONNX loaded" : "Fallback active"}
              alert={!ops.sidecar.model_loaded}
            />
            <StatCell label="Last MongoDB backup" value={fmtAge(ops.last_backup_age_s)} note={`${ops.crdt.nodes_up}/${ops.crdt.nodes_total} CRDT sidecars up`} />
          </div>

          <Panel title="Collector source lag" hint="per log source" flush>
            {ops.collector_sources.length === 0 ? (
              <Empty title="No collector heartbeat recorded yet" />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[600px] text-left text-sm">
                  <thead className="border-b border-line text-xs text-faint">
                    <tr>
                      <th className="px-4 py-2 font-normal">Source</th>
                      <th className="px-4 py-2 font-normal">Byte offset</th>
                      <th className="px-4 py-2 font-normal">Poll lag</th>
                      <th className="px-4 py-2 font-normal">Last event ({tz})</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {ops.collector_sources.map((s) => {
                      const lag = s.lag_s ?? 0;
                      const bad = lag > 120;
                      return (
                        <tr key={s.decoy}>
                          <td className="px-4 py-3 font-mono text-xs">{s.decoy}</td>
                          <td className="px-4 py-3 font-mono text-xs tabular-nums">{s.offset.toLocaleString("en-US")}</td>
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-3">
                              <span className={`w-12 font-mono text-xs tabular-nums ${bad ? "text-danger" : ""}`}>{s.lag_s != null ? `${s.lag_s}s` : "-"}</span>
                              <div className="h-1.5 w-32 overflow-hidden rounded-full bg-line">
                                <div className={`h-full rounded-full ${bad ? "bg-danger" : "bg-ok"}`} style={{ width: `${Math.max(3, (lag / maxLag) * 100)}%` }} />
                              </div>
                            </div>
                          </td>
                          <td className="px-4 py-3 font-mono text-xs text-muted">{s.last_event_at ? formatTime(s.last_event_at, tz) : "none yet"}</td>
                        </tr>
                      );
                    })}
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
