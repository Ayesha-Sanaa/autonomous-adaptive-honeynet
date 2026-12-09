import type { Metadata } from "next";
import { api } from "@/lib/api";
import type { Stats } from "@/lib/types";
import { formatNumber } from "@/lib/format";
import { PageHeader, StatCell, DecoyBadge, decoyColor } from "@/components/ui";
import GlowCard from "@/components/GlowCard";
import { CountUp } from "@/components/viz";

export const metadata: Metadata = { title: "Decoys Status" };

const DECOY_CONFIG: Record<string, { label: string; protocol: string; ports: string; desc: string }> = {
  cowrie: { label: "Cowrie SSH / Telnet", protocol: "SSH / Telnet", ports: "22, 23", desc: "Medium-interaction SSH and Telnet decoy capturing interactive shell commands, credential brute-forcing and payload downloads." },
  db01: { label: "Secondary SSH host", protocol: "SSH", ports: "2223", desc: "Second SSH decoy that attackers pivot to. Used to detect lateral movement between hosts." },
  "web-portal": { label: "Corporate Web Portal", protocol: "HTTP / HTTPS", ports: "80, 443", desc: "Fake enterprise login portal capturing web reconnaissance, SQL injection probes and authentication attempts." },
  ftp01: { label: "Partner FTP", protocol: "FTP", ports: "21", desc: "Read-only partner file server holding bait files and canary credentials." },
  nas01: { label: "File Shares", protocol: "SMB", ports: "445", desc: "Finance, Shared and Backups shares that look real and track every file touch." },
  mariadb: { label: "Inventory Database", protocol: "MySQL", ports: "3306", desc: "Isolated MariaDB inventory database that records login attempts and queries." },
  heralding: { label: "Heralding Multi-Service", protocol: "FTP / Telnet", ports: "21, 23", desc: "Credential-grabbing decoy capturing plain-text authentication attempts across legacy protocols." },
  dionaea: { label: "Dionaea Malware Decoy", protocol: "SMB / MSSQL / FTP", ports: "445, 1433", desc: "Low-interaction malware capture decoy detecting worm propagation and automated exploit payloads." },
};

export default async function DecoysPage() {
  const stats = await api<Stats>("/stats");

  const counts = new Map<string, number>();
  for (const d of stats.by_decoy) counts.set(d.value, d.count);
  const ids = [...new Set([...Object.keys(DECOY_CONFIG), ...stats.by_decoy.map((d) => d.value)])];
  const reporting = ids.filter((id) => (counts.get(id) ?? 0) > 0).length;
  const max = Math.max(1, ...ids.map((id) => counts.get(id) ?? 0));

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <PageHeader
        title="Decoy Infrastructure"
        subtitle="Operational status and captured telemetry across the containerized honeynet decoys."
      />

      <div className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-line bg-line lg:grid-cols-4">
        <StatCell label="Decoys reporting" value={formatNumber(reporting)} note={`of ${ids.length} deployed`} />
        <StatCell label="Total decoy events" value={formatNumber(stats.total)} note="across all protocols" />
        <StatCell label="Network fabric" value="Kubernetes CNI" note="isolated honeynet pod mesh" />
        <StatCell label="Cluster status" value="ONLINE" note="kind / honeynet namespace" />
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {ids.map((id) => {
          const cfg = DECOY_CONFIG[id] ?? { label: id, protocol: "-", ports: "-", desc: "Decoy service reporting events to the collector." };
          const count = counts.get(id) ?? 0;
          const share = stats.total > 0 ? (count / stats.total) * 100 : 0;
          const live = count > 0;
          const color = decoyColor(id);
          return (
            <GlowCard key={id} className="h-full">
              <span aria-hidden className="absolute inset-x-0 top-0 h-0.5" style={{ background: color, boxShadow: `0 0 14px ${color}` }} />
              <div className="flex h-full flex-col p-6">
                <div className="flex items-center justify-between gap-3">
                  <DecoyBadge decoy={id} />
                  <span className={`inline-flex items-center gap-2 text-xs font-medium ${live ? "text-ok" : "text-faint"}`}>
                    <span className="relative flex size-2">
                      {live && <span className="absolute inline-flex size-full animate-ping rounded-full bg-ok opacity-60" />}
                      <span className={`relative inline-flex size-2 rounded-full ${live ? "bg-ok" : "bg-faint"}`} />
                    </span>
                    {live ? "Online" : "Idle"}
                  </span>
                </div>
                <h2 className="mt-5 text-lg font-semibold tracking-tight">{cfg.label}</h2>
                <p className="mt-2 flex-1 text-sm leading-relaxed text-muted">{cfg.desc}</p>
                <div className="mt-5 flex flex-wrap gap-2 text-xs">
                  <span className="rounded-full border border-line px-2.5 py-1 text-muted">{cfg.protocol}</span>
                  <span className="rounded-full border border-line px-2.5 py-1 font-mono text-muted">ports {cfg.ports}</span>
                </div>
                <div className="mt-5 border-t border-line pt-4">
                  <div className="flex items-baseline justify-between">
                    <CountUp value={formatNumber(count)} className="text-2xl font-semibold tabular-nums" />
                    <span className="text-xs text-faint">{share.toFixed(1)}% of all events</span>
                  </div>
                  <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-line">
                    <div className="h-full rounded-full" style={{ width: `${Math.max(2, (count / max) * 100)}%`, background: color, boxShadow: `0 0 10px ${color}` }} />
                  </div>
                </div>
              </div>
            </GlowCard>
          );
        })}
      </div>
    </div>
  );
}
