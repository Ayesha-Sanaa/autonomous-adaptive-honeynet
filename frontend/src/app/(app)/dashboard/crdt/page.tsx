import type { Metadata } from "next";
import Link from "next/link";
import { api } from "@/lib/api";
import type { LateralRow } from "@/lib/types";
import { formatTime, visible } from "@/lib/format";
import { getTz } from "@/lib/tz";
import { Empty, PageHeader, Panel } from "@/components/ui";
import CrdtGraph from "./crdt-graph";

export const metadata: Metadata = { title: "Shared Attacker State & Lateral Paths" };

type Node = { name: string; up: boolean; ips: number };

type SharedIp = {
  ip: string;
  level: number;
  last_seen: string | null;
  last_decoy: string | null;
  decoys: string[];
  total_events: number;
};

type Overview = {
  nodes_total: number;
  nodes_up: number;
  nodes: Node[];
  ips_total: number;
  ips: SharedIp[];
};

const LEVELS: Record<number, string> = {
  1: "Connected",
  2: "Login attempt",
  3: "Login success",
  4: "Ran commands",
};

function LateralGraph({ rows }: { rows: LateralRow[] }) {
  const edgesMap = new Map<string, { source: string; target: string; count: number; protocols: Set<string> }>();
  const nodesSet = new Set<string>();
  for (const r of rows) {
    nodesSet.add(r.source_host);
    nodesSet.add(r.target_host);
    const key = `${r.source_host}->${r.target_host}`;
    const cur = edgesMap.get(key) ?? { source: r.source_host, target: r.target_host, count: 0, protocols: new Set<string>() };
    cur.count += 1;
    if (r.protocol) cur.protocols.add(r.protocol);
    edgesMap.set(key, cur);
  }
  const nodes = [...nodesSet];
  const edges = [...edgesMap.values()];
  if (!edges.length) return <Empty title="No lateral movement hops recorded yet" />;

  const width = 760;
  const height = 220;
  const stepX = nodes.length > 1 ? (width - 180) / (nodes.length - 1) : 0;
  const pos = new Map<string, { x: number; y: number }>();
  nodes.forEach((n, idx) => {
    const x = nodes.length === 1 ? width / 2 : 90 + idx * stepX;
    const y = idx % 2 === 0 ? 90 : 150;
    pos.set(n, { x, y });
  });

  return (
    <div className="overflow-x-auto">
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full min-w-[520px]" role="img" aria-label="Lateral movement graph">
        <defs>
          <marker id="arrow" markerWidth="8" markerHeight="8" refX="16" refY="3" orient="auto">
            <path d="M0,0 L0,6 L6,3 z" fill="#f0616d" />
          </marker>
        </defs>
        {edges.map((e) => {
          const a = pos.get(e.source)!;
          const b = pos.get(e.target)!;
          const midX = (a.x + b.x) / 2;
          const midY = Math.min(a.y, b.y) - 36;
          return (
            <g key={`${e.source}-${e.target}`}>
              <path
                d={`M${a.x},${a.y} Q${midX},${midY} ${b.x},${b.y}`}
                fill="none"
                stroke="#f0616d"
                strokeWidth={Math.min(5, 1.5 + e.count * 0.7)}
                strokeOpacity={0.85}
                markerEnd="url(#arrow)"
              />
              <text x={midX} y={midY + 6} textAnchor="middle" className="fill-current font-mono text-[11px] opacity-80">
                {[...e.protocols].join("/")} ({e.count})
              </text>
            </g>
          );
        })}
        {nodes.map((n) => {
          const p = pos.get(n)!;
          return (
            <g key={n}>
              <rect x={p.x - 52} y={p.y - 16} width={104} height={32} rx={6} fill="#141821" stroke="#38bdf8" strokeWidth={1.2} />
              <text x={p.x} y={p.y + 4} textAnchor="middle" className="fill-current font-mono text-[12px]">
                {n}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export default async function CrdtPage() {
  const tz = await getTz();
  let data: Overview | null = null;
  let lateral: LateralRow[] = [];
  let failed = false;

  try {
    data = await api<Overview>("/crdt");
  } catch {
    failed = true;
  }
  try {
    lateral = await api<LateralRow[]>("/lateral");
  } catch {
    lateral = [];
  }

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <PageHeader
        title="Shared Attacker State &amp; Lateral Paths"
        subtitle={`Each decoy runs a small CRDT sidecar and exchanges attacker levels. Times in ${tz}.`}
      />

      {failed || !data ? (
        <Panel title="Shared state">
          <p className="text-sm text-danger">
            Could not load shared state from the API. Check that the API is running and the CRDT sidecars are up.
          </p>
        </Panel>
      ) : (
        <>
          <Panel
            title={`Sidecars (${data.nodes_up} of ${data.nodes_total} reachable)`}
            hint="Each sidecar reports how many attacker IPs it knows about"
          >
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
              {data.nodes.map((n) => (
                <div key={n.name}>
                  <div className="text-xs text-faint">{n.name}</div>
                  <div className="mt-1 font-mono text-3xl tabular-nums">{n.up ? n.ips : "-"}</div>
                  <div className={`mt-1 text-xs ${n.up ? "text-muted" : "text-danger"}`}>
                    {n.up ? "IPs known" : "Unreachable"}
                  </div>
                </div>
              ))}
            </div>
          </Panel>

          <Panel title="Who saw whom" hint="Each curve joins an attacker IP to a decoy that recorded it. Colour shows highest level reached.">
            <CrdtGraph ips={data.ips} />
          </Panel>

          <Panel title={`Lateral movement paths (${lateral.length})`} hint="Cross-host pivoting detected from shell commands & secondary decoys">
            <div className="space-y-4">
              <LateralGraph rows={lateral} />
              {lateral.length > 0 && (
                <div className="overflow-x-auto border-t border-line pt-4">
                  <table className="w-full min-w-[680px] text-left text-sm">
                    <thead className="border-b border-line text-xs text-faint">
                      <tr>
                        <th className="py-2 pr-4 font-normal">Time ({tz})</th>
                        <th className="py-2 pr-4 font-normal">Path</th>
                        <th className="py-2 pr-4 font-normal">Protocol</th>
                        <th className="py-2 pr-4 font-normal">Attacker IP</th>
                        <th className="py-2 pr-4 font-normal">Command</th>
                        <th className="py-2 pr-4 font-normal">Session</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {lateral.slice(0, 30).map((l) => (
                        <tr key={l._id}>
                          <td className="whitespace-nowrap py-2.5 pr-4 font-mono text-xs text-muted">{formatTime(l.timestamp, tz)}</td>
                          <td className="py-2.5 pr-4 font-mono text-xs">{l.source_host} &rarr; {l.target_host}</td>
                          <td className="py-2.5 pr-4 font-mono text-xs">{l.protocol}</td>
                          <td className="py-2.5 pr-4 font-mono text-xs">{l.src_ip || "-"}</td>
                          <td className="max-w-[260px] truncate py-2.5 pr-4 font-mono text-xs">{visible(l.command)}</td>
                          <td className="py-2.5 pr-4 font-mono text-xs">
                            {l.session ? (
                              <Link href={`/dashboard/sessions/${encodeURIComponent(l.session)}`} className="underline decoration-line-strong underline-offset-4 hover:text-fg">
                                {l.session}
                              </Link>
                            ) : (
                              "-"
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </Panel>

          <Panel title={`Attacker IPs known across decoys (${data.ips_total})`} hint="Merged from all sidecars" flush>
            {data.ips.length === 0 ? (
              <p className="px-4 py-4 text-sm text-muted">No attackers seen yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[640px] text-left text-sm">
                  <thead className="border-b border-line text-xs text-faint">
                    <tr>
                      <th className="px-4 py-2 font-medium">IP</th>
                      <th className="px-4 py-2 font-medium">Highest level</th>
                      <th className="px-4 py-2 font-medium">Seen by</th>
                      <th className="px-4 py-2 font-medium">Events</th>
                      <th className="px-4 py-2 font-medium">Last seen ({tz})</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.ips.map((r) => (
                      <tr key={r.ip} className="border-t border-line">
                        <td className="px-4 py-2 pr-4 font-mono">{r.ip}</td>
                        <td className="px-4 py-2 pr-4">
                          {r.level} - {LEVELS[r.level] ?? "Unknown"}
                        </td>
                        <td className="px-4 py-2 pr-4">{r.decoys.join(", ")}</td>
                        <td className="px-4 py-2 pr-4 font-mono tabular-nums">{r.total_events}</td>
                        <td className="px-4 py-2 pr-4 font-mono text-muted">
                          {r.last_seen ? formatTime(r.last_seen, tz) : "unknown"}
                          {r.last_decoy ? ` (${r.last_decoy})` : ""}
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