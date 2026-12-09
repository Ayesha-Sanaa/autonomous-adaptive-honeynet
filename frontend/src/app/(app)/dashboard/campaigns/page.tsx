import type { Metadata } from "next";
import Link from "next/link";
import { api } from "@/lib/api";
import type { CampaignRow } from "@/lib/types";
import { formatTime } from "@/lib/format";
import { getTz } from "@/lib/tz";
import { DecoyBadge, Empty, PageHeader, Panel, StatCell, TechniqueChip } from "@/components/ui";
import GlowCard from "@/components/GlowCard";
import CampaignSignals from "@/components/campaign-signals";

export const metadata: Metadata = { title: "Campaigns" };

const REASON_LABELS: Record<string, string> = {
  shared_honeytoken: "Shared honeytoken",
  first_5_commands: "Identical first 5 commands",
  password_sequence: "Matching password sequence",
  hassh_window: "Same SSH HASSH fingerprint (2h window)",
};

export default async function CampaignsPage() {
  const tz = await getTz();
  let campaigns: CampaignRow[] = [];
  let failed = false;
  try {
    campaigns = await api<CampaignRow[]>("/campaigns");
  } catch {
    failed = true;
  }

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <PageHeader
        title="Campaigns"
        subtitle="Sessions clustered automatically when they share honeytokens, command prefixes, password sequences, or SSH HASSH fingerprints."
      />

      <div className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-line bg-line lg:grid-cols-4">
        <StatCell label="Campaigns" value={String(campaigns.length)} note="clusters of related sessions" />
        <StatCell label="Sessions grouped" value={String(campaigns.reduce((n, c) => n + c.session_count, 0))} note="linked by shared behaviour" />
        <StatCell label="Source addresses" value={String(new Set(campaigns.flatMap((c) => c.src_ips)).size)} note="distinct attackers involved" />
        <StatCell label="Techniques seen" value={String(new Set(campaigns.flatMap((c) => c.techniques.map((t) => t.id))).size)} note="MITRE ATT&CK, across campaigns" />
      </div>

      <Panel title={`Detected campaigns (${campaigns.length})`} hint={`times in ${tz}`} flush>
        {failed ? (
          <p className="px-4 py-4 text-sm text-danger">Could not load campaign clusters from the API.</p>
        ) : campaigns.length === 0 ? (
          <CampaignSignals />
        ) : (
          <div className="space-y-4 p-4">
            {campaigns.map((c) => (
              <GlowCard key={c.id}>
              <div className="space-y-3 p-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="font-mono text-sm font-semibold text-brand">{c.id}</span>
                    <span className="text-xs text-muted">
                      {c.reasons.map((r) => REASON_LABELS[r] || r).join(" · ")}
                    </span>
                  </div>
                  <div className="font-mono text-xs tabular-nums text-faint">
                    {formatTime(c.first_seen, tz)} &rarr; {formatTime(c.last_seen, tz, true)}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="text-muted">Decoys:</span>
                  {c.decoys.map((d) => <DecoyBadge key={d} decoy={d} />)}
                  <span className="ml-2 text-muted">Sessions ({c.session_count}):</span>
                  {c.sessions.slice(0, 8).map((sid) => (
                    <Link
                      key={sid}
                      href={`/dashboard/sessions/${encodeURIComponent(sid)}`}
                      className="font-mono text-fg underline decoration-line-strong underline-offset-4 hover:text-brand"
                    >
                      {sid.slice(0, 12)}
                    </Link>
                  ))}
                  {c.sessions.length > 8 && <span className="text-faint">+{c.sessions.length - 8} more</span>}
                </div>

                {c.techniques.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    {c.techniques.map((t) => (
                      <TechniqueChip key={t.id} id={t.id} name={t.name} />
                    ))}
                  </div>
                )}
              </div>
              </GlowCard>
            ))}
          </div>
        )}
      </Panel>
    </div>
  );
}
