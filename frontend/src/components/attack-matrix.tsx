import Link from "next/link";

export type MatrixTechnique = { id: string; name: string; tactics: string[]; count: number };

// Tactic order follows the ATT&CK matrix. Any tactic seen in the data but not listed here is added at the end.
const ORDER = [
  "reconnaissance", "resource-development", "initial-access", "execution", "persistence", "privilege-escalation",
  "stealth", "defense-impairment", "credential-access", "discovery", "lateral-movement", "collection",
  "command-and-control", "exfiltration", "impact",
];
export const tacticLabel = (t: string) => t.replace(/-/g, " ").replace(/^./, (c) => c.toUpperCase());

function columnsFor(techniques: MatrixTechnique[]) {
  const seen = new Set(techniques.flatMap((t) => t.tactics));
  return [...ORDER, ...[...seen].filter((t) => !ORDER.includes(t))];
}

/** The attack stages in order. Stages seen on the decoys light up. */
export function KillChain({ techniques }: { techniques: MatrixTechnique[] }) {
  const cols = columnsFor(techniques);
  const counts = new Map<string, number>();
  for (const t of techniques) for (const c of t.tactics) counts.set(c, (counts.get(c) ?? 0) + t.count);
  const lit = cols.filter((c) => (counts.get(c) ?? 0) > 0).length;

  return (
    <div>
      <div className="mb-4 flex items-center justify-between text-xs text-muted">
        <span>Attack stages, in the order an attacker moves through them</span>
        <span className="font-mono text-brand">{lit} of {cols.length} stages seen</span>
      </div>
      <div className="overflow-x-auto pb-2">
        <ol className="flex min-w-max gap-1">
          {cols.map((c) => {
            const n = counts.get(c) ?? 0;
            const on = n > 0;
            return (
              <li key={c} style={{ filter: on ? "drop-shadow(0 0 9px rgba(229,169,61,0.55))" : undefined }}>
                <Link
                  href={on ? `/dashboard/mitre?tactic=${encodeURIComponent(c)}` : "/dashboard/mitre"}
                  className={`smooth block min-w-[118px] px-6 py-3 text-center text-xs font-medium ${on ? "text-bg" : "text-faint hover:text-muted"}`}
                  style={{
                    clipPath: "polygon(0 0, calc(100% - 12px) 0, 100% 50%, calc(100% - 12px) 100%, 0 100%, 12px 50%)",
                    background: on ? "linear-gradient(135deg,#e5a93d,#cf9529)" : "#1d2330",
                  }}
                >
                  <span className="block">{tacticLabel(c)}</span>
                  <span className="mt-0.5 block font-mono text-[11px] opacity-80">{n}</span>
                </Link>
              </li>
            );
          })}
        </ol>
      </div>
    </div>
  );
}

/** The ATT&CK matrix with the techniques seen on the decoys filled in. Brighter means more activity. */
export function AttackMatrix({ techniques }: { techniques: MatrixTechnique[] }) {
  const cols = columnsFor(techniques);
  const max = Math.max(1, ...techniques.map((t) => t.count));

  return (
    <div className="overflow-x-auto pb-1">
      <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(${cols.length}, minmax(132px, 1fr))` }}>
        {cols.map((c) => {
          const items = techniques.filter((t) => t.tactics.includes(c)).sort((a, b) => b.count - a.count);
          return (
            <div key={c} className="rounded-xl border border-line bg-bg/40">
              <div className="flex h-11 items-center justify-between gap-2 border-b border-line px-3 text-xs">
                <span className={items.length ? "font-medium text-fg" : "text-faint"}>{tacticLabel(c)}</span>
                {items.length > 0 && (
                  <span className="rounded-full bg-brand/15 px-1.5 font-mono text-[11px] text-brand">{items.length}</span>
                )}
              </div>
              <div className="space-y-1.5 p-1.5">
                {items.length === 0 ? (
                  <div className="grid h-16 place-items-center rounded-lg border border-dashed border-line text-xs text-faint">
                    none seen
                  </div>
                ) : (
                  items.map((t) => {
                    const k = t.count / max;
                    return (
                      <Link
                        key={t.id}
                        href={`/dashboard/mitre?technique=${encodeURIComponent(t.id)}`}
                        title={`${t.name}: ${t.count}`}
                        className="smooth block rounded-lg border px-2.5 py-2 text-xs hover:-translate-y-0.5"
                        style={{
                          background: `color-mix(in srgb, var(--color-brand) ${15 + Math.round(k * 45)}%, var(--color-surface-2))`,
                          borderColor: `rgba(229,169,61,${0.25 + k * 0.5})`,
                          boxShadow: `0 0 ${Math.round(6 + k * 16)}px rgba(229,169,61,${0.1 + k * 0.3})`,
                        }}
                      >
                        <div className="font-mono font-semibold text-fg">{t.id}</div>
                        <div className="mt-1 line-clamp-2 min-h-8 text-muted">{t.name}</div>
                        <div className="mt-1.5 font-mono tabular-nums text-brand">{t.count}</div>
                      </Link>
                    );
                  })
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
