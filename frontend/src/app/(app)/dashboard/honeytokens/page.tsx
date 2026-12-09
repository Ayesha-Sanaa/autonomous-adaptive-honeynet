import type { Metadata } from "next";
import Link from "next/link";
import { api } from "@/lib/api";
import type { HoneytokensResponse } from "@/lib/types";
import { formatTime } from "@/lib/format";
import { getTz } from "@/lib/tz";
import { Key } from "@phosphor-icons/react/dist/ssr";
import { DecoyBadge, Empty, PageHeader, Panel, StatCell } from "@/components/ui";
import GlowCard from "@/components/GlowCard";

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
          <div className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-line bg-line lg:grid-cols-4">
            <StatCell label="Baits planted" value={String(data.tokens.length)} note="canary credentials in decoys" />
            <StatCell label="Triggered" value={String(data.tokens.filter((t) => t.hit).length)} note="used by an attacker" alert={data.tokens.some((t) => t.hit)} />
            <StatCell label="Total hits" value={String(data.tokens.reduce((n, t) => n + t.hit_count, 0))} note="across every token" />
            <StatCell label="Last trigger" value={data.recent_hits[0] ? formatTime(data.recent_hits[0].timestamp, tz, true) : "none yet"} note={data.recent_hits[0] ? data.recent_hits[0].token_id : "all baits untouched"} />
          </div>

          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {data.tokens.map((t) => (
              <GlowCard key={t.id} className="h-full">
                <span
                  aria-hidden
                  className="absolute inset-x-0 top-0 h-0.5"
                  style={{ background: t.hit ? "#f0616d" : "#5cc98a", boxShadow: `0 0 14px ${t.hit ? "#f0616d" : "#5cc98a"}` }}
                />
                <div className="flex h-full flex-col p-6">
                  <div className="flex items-start justify-between gap-3">
                    <span className={`grid size-10 place-items-center rounded-xl border ${t.hit ? "border-danger/40 bg-danger/10 text-danger" : "border-ok/40 bg-ok/10 text-ok"}`}>
                      <Key size={20} weight="fill" />
                    </span>
                    <span className={`inline-flex items-center gap-2 rounded-full px-2.5 py-1 text-xs font-medium ${t.hit ? "bg-danger/15 text-danger" : "bg-ok/15 text-ok"}`}>
                      <span className="relative flex size-1.5">
                        {t.hit && <span className="absolute inline-flex size-full animate-ping rounded-full bg-danger opacity-70" />}
                        <span className={`relative inline-flex size-1.5 rounded-full ${t.hit ? "bg-danger" : "bg-ok"}`} />
                      </span>
                      {t.hit ? `Triggered (${t.hit_count})` : "Armed"}
                    </span>
                  </div>
                  <h2 className="mt-5 font-mono text-base font-semibold">{t.id}</h2>
                  <p className="mt-1 text-xs text-muted">{t.kind}{t.username ? ` · user ${t.username}` : ""}</p>
                  <p className="mt-4 break-all rounded-lg border border-line bg-bg px-3 py-2 font-mono text-xs text-muted">{t.planted_in}</p>
                  <div className="mt-4 flex flex-wrap items-center gap-1.5">
                    <span className="mr-1 text-xs text-faint">Usable on</span>
                    {t.usable_on.length ? t.usable_on.map((u) => (
                      <span key={u} className="rounded-full border border-line px-2 py-0.5 font-mono text-[11px] text-muted">{u}</span>
                    )) : <span className="text-xs text-faint">-</span>}
                  </div>
                  {t.hit && t.last_hit?.src_ip && (
                    <p className="mt-4 border-t border-line pt-3 text-xs text-muted">
                      Last used by <span className="font-mono text-fg">{t.last_hit.src_ip}</span>
                      {t.last_hit.decoy ? <> on <span className="font-mono text-fg">{t.last_hit.decoy}</span></> : null}
                    </p>
                  )}
                </div>
              </GlowCard>
            ))}
          </div>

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
