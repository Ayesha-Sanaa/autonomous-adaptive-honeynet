const STAGES = [
  { t: "Attackers", d: "Traffic arrives from the open internet and heads for what looks like a real company." },
  { t: "HAProxy", d: "The single entry point. It throttles floods and spreads connections across the decoys." },
  { t: "Decoys", d: "SSH, a web portal, FTP, SMB shares, MariaDB, Telnet and a legacy exploit trap in an isolated Kubernetes cluster." },
  { t: "Telemetry", d: "Events are normalised into MongoDB and shared between decoys through CRDT sidecars." },
  { t: "Mapping", d: "Sessions are mapped to MITRE ATT&CK, grouped into campaigns and exportable as STIX 2.1." },
  { t: "Console", d: "Analysts review live sessions, attackers and honeytoken hits in the dashboard." },
];

export default function ArchitectureFlow() {
  return (
    <div className="relative">
      <style>{`
        @keyframes gn-travel{0%{left:0;opacity:0}3%{opacity:1}66.6%{left:100%;opacity:1}70%,100%{left:100%;opacity:0}}
        @keyframes gn-node{0%,30%,100%{border-color:#313a49;box-shadow:none;color:#9aa4b2}4%,18%{border-color:#e5a93d;box-shadow:0 0 0 4px rgba(229,169,61,.15),0 0 22px rgba(229,169,61,.45);color:#e5a93d}}
        .gn-pulse{animation:gn-travel 9s linear infinite}
        .gn-node{animation:gn-node 9s ease-out infinite}
        @media (prefers-reduced-motion:reduce){.gn-pulse,.gn-node{animation:none}}
      `}</style>

      <div className="pointer-events-none absolute left-[8.333%] right-[8.333%] top-[15px] hidden h-px bg-line-strong lg:block">
        <span className="gn-pulse absolute -top-[3px] h-[7px] w-[7px] -translate-x-1/2 rounded-full bg-brand shadow-[0_0_14px_3px_rgba(229,169,61,0.7)]" />
      </div>
      <div className="pointer-events-none absolute bottom-2 left-[15px] top-2 w-px bg-line-strong lg:hidden" />

      <ol className="grid gap-10 lg:grid-cols-6 lg:gap-4">
        {STAGES.map((s, i) => (
          <li key={s.t} className="relative flex gap-5 lg:block lg:text-center">
            <span
              className="gn-node relative z-10 grid h-8 w-8 shrink-0 place-items-center rounded-full border border-line-strong bg-surface font-mono text-xs text-muted lg:mx-auto"
              style={{ animationDelay: `${(i * 1.2 - 0.36).toFixed(2)}s` }}
            >
              {i + 1}
            </span>
            <div className="lg:mt-5">
              <h3 className="text-base font-semibold tracking-tight">{s.t}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted">{s.d}</p>
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
