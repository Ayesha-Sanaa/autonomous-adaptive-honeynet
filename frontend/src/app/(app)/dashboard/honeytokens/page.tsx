import type { Metadata } from "next";
import Link from "next/link";
import { api } from "@/lib/api";
import type { HoneytokensResponse } from "@/lib/types";
import { formatTime } from "@/lib/format";
import { getTz } from "@/lib/tz";
import { DecoyBadge, Empty, PageHeader, Panel } from "@/components/ui";

export const metadata: Metadata = { title: "Honeytokens" };

export default async function HoneytokensPage() {
  const tz = await getTz();
  let data: HoneytokensResponse | null = null;
  let failed = false;
  try {
    data = await api<HoneytokensResponse>("/honeytokens");
  } catch {
    failed = true;
  }

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <PageHeader
        title="Honeytokens"
        subtitle="Canary credentials planted inside decoy filesystems and tracked on SSH, FTP, SMB, MariaDB, and web login attempts."
      />

      {failed || !data ? (
        <Panel title="Honeytoken inventory">
          <p className="text-sm text-danger">Could not load honeytoken telemetry from the API.</p>
        </Panel>
      ) : (
        <>
          <Panel title={`Planted canary credentials (${data.tokens.length})`} hint="decoys/honeytokens.json" flush>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] text-left text-sm">
                <thead className="border-b border-line text-xs text-faint">
                  <tr>
                    <th className="px-4 py-2 font-normal">Token ID</th>
                    <th className="px-4 py-2 font-normal">Kind</th>
                    <th className="px-4 py-2 font-normal">Username</th>
                    <th className="px-4 py-2 font-normal">Planted location</th>
                    <th className="px-4 py-2 font-normal">Usable on</th>
                    <th className="px-4 py-2 font-normal">Hits</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {data.tokens.map((t) => (
                    <tr key={t.id} className="smooth hover:bg-surface-2">
                      <td className="px-4 py-3 font-mono text-xs text-fg">{t.id}</td>
                      <td className="px-4 py-3 text-xs text-muted">{t.kind}</td>
                      <td className="px-4 py-3 font-mono text-xs">{t.username || "-"}</td>
                      <td className="px-4 py-3 font-mono text-xs text-muted">{t.planted_in}</td>
                      <td className="px-4 py-3 font-mono text-xs text-faint">{t.usable_on.join(", ") || "-"}</td>
                      <td className="px-4 py-3 font-mono text-xs tabular-nums">
                        {t.hit ? (
                          <span className="font-semibold text-danger">HIT ({t.hit_count})</span>
                        ) : (
                          <span className="text-faint">0</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Panel>

          <Panel title={`Recent trigger log (${data.recent_hits.length})`} hint={`times in ${tz}`} flush>
            {data.recent_hits.length === 0 ? (
              <Empty title="No honeytoken triggers recorded yet">
                When an attacker reads or attempts a canary credential across any decoy, it appears here with session attribution.
              </Empty>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[720px] text-left text-sm">
                  <thead className="border-b border-line text-xs text-faint">
                    <tr>
                      <th className="px-4 py-2 font-normal">Time ({tz})</th>
                      <th className="px-4 py-2 font-normal">Token</th>
                      <th className="px-4 py-2 font-normal">Decoy</th>
                      <th className="px-4 py-2 font-normal">Matched via</th>
                      <th className="px-4 py-2 font-normal">Source IP</th>
                      <th className="px-4 py-2 font-normal">Session</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {data.recent_hits.map((h, i) => (
                      <tr key={h._id || `${h.token_id}-${i}`} className="smooth hover:bg-surface-2">
                        <td className="whitespace-nowrap px-4 py-3 font-mono text-xs tabular-nums text-muted">
                          {formatTime(h.timestamp, tz)}
                        </td>
                        <td className="px-4 py-3 font-mono text-xs font-semibold text-danger">{h.token_id}</td>
                        <td className="px-4 py-3"><DecoyBadge decoy={h.decoy} /></td>
                        <td className="px-4 py-3 font-mono text-xs text-muted">{h.matched_field}</td>
                        <td className="px-4 py-3 font-mono text-xs">
                          {h.src_ip ? (
                            <Link href={`/dashboard/attackers/${encodeURIComponent(h.src_ip)}`} className="underline decoration-line-strong underline-offset-4 hover:text-brand">
                              {h.src_ip}
                            </Link>
                          ) : "-"}
                        </td>
                        <td className="px-4 py-3 font-mono text-xs">
                          {h.session ? (
                            <Link href={`/dashboard/sessions/${encodeURIComponent(h.session)}`} className="underline decoration-line-strong underline-offset-4 hover:text-brand">
                              {h.session.slice(0, 12)}
                            </Link>
                          ) : "-"}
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
