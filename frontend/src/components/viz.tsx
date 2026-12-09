"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type CSSProperties } from "react";

/* ------------------------------------------------------------------ */
/* CountUp: animates a number (keeps prefix/suffix such as "12ms")     */
/* ------------------------------------------------------------------ */
export function CountUp({ value, className = "" }: { value: string | number; className?: string }) {
  const text = typeof value === "number" ? value.toLocaleString("en-US") : value;
  const m = /^(\D*)([\d,]+)(\D*)$/.exec(text);
  const target = m ? Number(m[2].replace(/,/g, "")) : NaN;
  const [shown, setShown] = useState<number | null>(null);
  const from = useRef(0);

  useEffect(() => {
    if (Number.isNaN(target)) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setShown(target);
      from.current = target;
      return;
    }
    const start = from.current;
    const t0 = performance.now();
    const dur = 1000;
    let raf = 0;
    const tick = (t: number) => {
      const p = Math.min(1, (t - t0) / dur);
      const e = 1 - Math.pow(1 - p, 3);
      setShown(Math.round(start + (target - start) * e));
      if (p < 1) raf = requestAnimationFrame(tick);
      else from.current = target;
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target]);

  if (!m || Number.isNaN(target)) return <span className={className}>{text}</span>;
  const n = shown ?? target;
  return (
    <span className={className}>
      {m[1]}
      {n.toLocaleString("en-US")}
      {m[3]}
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* RingGauge: a glowing ring with a value in the middle                */
/* ------------------------------------------------------------------ */
const TONES = { ok: "#5cc98a", warn: "#ec8b3c", danger: "#f0616d", brand: "#e5a93d" } as const;

export function RingGauge({
  value,
  display,
  label,
  note,
  tone = "ok",
}: {
  value: number;
  display: string;
  label: string;
  note?: string;
  tone?: keyof typeof TONES;
}) {
  const r = 40;
  const c = 2 * Math.PI * r;
  const v = Math.max(0, Math.min(1, value));
  const o = c * (1 - v);
  const color = TONES[tone];
  const vars = { "--c": c, "--o": o } as CSSProperties;
  return (
    <div className="flex flex-col items-center text-center">
      <style>{`@keyframes gn-ring2{from{stroke-dashoffset:var(--c)}to{stroke-dashoffset:var(--o)}}.gn-ring2{animation:gn-ring2 1.3s cubic-bezier(.16,1,.3,1) both}@media (prefers-reduced-motion:reduce){.gn-ring2{animation:none}}`}</style>
      <div className="relative size-32">
        <svg viewBox="0 0 100 100" className="size-full -rotate-90" aria-hidden="true">
          <circle cx="50" cy="50" r={r} fill="none" stroke="#252c38" strokeWidth="8" />
          <circle
            className="gn-ring2"
            cx="50"
            cy="50"
            r={r}
            fill="none"
            stroke={color}
            strokeWidth="8"
            strokeLinecap="round"
            strokeDasharray={c}
            strokeDashoffset={o}
            style={{ ...vars, filter: `drop-shadow(0 0 6px ${color}99)` }}
          />
        </svg>
        <div className="absolute inset-0 grid place-items-center">
          <span className="font-mono text-xl font-semibold tabular-nums" style={{ color }}>
            {display}
          </span>
        </div>
      </div>
      <p className="mt-3 text-sm font-medium text-fg">{label}</p>
      {note && <p className="mt-0.5 text-xs text-faint">{note}</p>}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* PolicyBrain: the adaptive policy and where its decisions go         */
/* ------------------------------------------------------------------ */
const ACTION_NODES = [
  { key: "maintain", label: "Maintain", color: "#8ba3c7", angle: 200 },
  { key: "escalate_tier", label: "Escalate tier", color: "#e5a93d", angle: 340 },
  { key: "plant_breadcrumb", label: "Plant breadcrumb", color: "#b794f6", angle: 20 },
  { key: "observe_only", label: "Observe only", color: "#5cc98a", angle: 160 },
];

export function PolicyBrain({
  counts,
  total,
  fallback,
}: {
  counts: Record<string, number>;
  total: number;
  fallback: number;
}) {
  const cx = 300;
  const cy = 170;
  const max = Math.max(1, ...ACTION_NODES.map((n) => counts[n.key] ?? 0));
  const fbRatio = total > 0 ? Math.min(1, fallback / total) : 0;
  const fbR = 47;
  const fbC = 2 * Math.PI * fbR;

  return (
    <svg viewBox="0 0 600 350" className="w-full" role="img" aria-label="How the adaptive policy distributes its decisions">
      <style>{`
        @keyframes gn-dash{to{stroke-dashoffset:-20}}
        @keyframes gn-fly{0%{transform:translate(0,0);opacity:0}12%{opacity:1}85%{opacity:1}100%{transform:translate(calc(var(--dx) * 1px),calc(var(--dy) * 1px));opacity:0}}
        @keyframes gn-spin2{to{transform:rotate(360deg)}}
        @keyframes gn-pulse2{0%{transform:scale(1);opacity:.5}100%{transform:scale(1.6);opacity:0}}
        .gn-dashline{animation:gn-dash 1.4s linear infinite}
        .gn-fly{animation:gn-fly 3s ease-in infinite}
        .gn-spin2{animation:gn-spin2 24s linear infinite;transform-origin:${cx}px ${cy}px}
        .gn-pulse2{transform-box:fill-box;transform-origin:center;animation:gn-pulse2 2.6s ease-out infinite}
        @media (prefers-reduced-motion:reduce){.gn-dashline,.gn-fly,.gn-spin2,.gn-pulse2{animation:none}}
      `}</style>
      <defs>
        <radialGradient id="gn-brain" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#e5a93d" stopOpacity="0.35" />
          <stop offset="100%" stopColor="#e5a93d" stopOpacity="0" />
        </radialGradient>
      </defs>

      <circle cx={cx} cy={cy} r="120" fill="url(#gn-brain)" />

      {ACTION_NODES.map((n, idx) => {
        const count = counts[n.key] ?? 0;
        const share = total > 0 ? count / total : 0;
        const a = (n.angle * Math.PI) / 180;
        const x = cx + 215 * Math.cos(a);
        const y = cy + 112 * Math.sin(a);
        const rad = 24 + 24 * Math.sqrt(count / max);
        const dx = x - cx;
        const dy = y - cy;
        return (
          <g key={n.key}>
            <line
              className="gn-dashline"
              x1={cx}
              y1={cy}
              x2={x}
              y2={y}
              stroke={n.color}
              strokeOpacity="0.55"
              strokeWidth={1 + 3 * share}
              strokeDasharray="4 6"
            />
            {[0, 1, 2].map((i) => (
              <circle
                key={i}
                className="gn-fly"
                cx={cx}
                cy={cy}
                r="3.2"
                fill={n.color}
                style={
                  {
                    "--dx": dx,
                    "--dy": dy,
                    animationDelay: `${i * 1 + idx * 0.25}s`,
                    animationDuration: `${3.4 - 1.6 * share}s`,
                  } as CSSProperties
                }
              />
            ))}
            <circle className="gn-pulse2" cx={x} cy={y} r={rad} fill="none" stroke={n.color} strokeOpacity="0.6" style={{ animationDelay: `${idx * 0.6}s` }} />
            <circle
              cx={x}
              cy={y}
              r={rad}
              fill={n.color}
              fillOpacity="0.14"
              stroke={n.color}
              strokeWidth="2"
              style={{ filter: `drop-shadow(0 0 10px ${n.color}66)` }}
            />
            <text x={x} y={y + 5} textAnchor="middle" fill="#e7eaf0" fontSize="15" fontWeight="600" fontFamily="var(--font-mono), monospace">
              {count.toLocaleString("en-US")}
            </text>
            <text x={x} y={y + rad + 18} textAnchor="middle" fill="#e7eaf0" fontSize="12.5" fontWeight="500">
              {n.label}
            </text>
            <text x={x} y={y + rad + 33} textAnchor="middle" fill="#6f7a8a" fontSize="11">
              {total > 0 ? `${(share * 100).toFixed(1)}%` : "0%"}
            </text>
          </g>
        );
      })}

      <g className="gn-spin2">
        <circle cx={cx} cy={cy} r="55" fill="none" stroke="#e5a93d" strokeOpacity="0.5" strokeDasharray="3 7" />
      </g>
      <circle cx={cx} cy={cy} r={fbR} fill="none" stroke="#252c38" strokeWidth="4" />
      <circle
        cx={cx}
        cy={cy}
        r={fbR}
        fill="none"
        stroke="#f0616d"
        strokeWidth="4"
        strokeLinecap="round"
        strokeDasharray={`${fbC * fbRatio} ${fbC}`}
        transform={`rotate(-90 ${cx} ${cy})`}
      />
      <circle cx={cx} cy={cy} r="38" fill="#11151c" stroke="#e5a93d" strokeWidth="2" style={{ filter: "drop-shadow(0 0 14px rgba(229,169,61,.6))" }} />
      <text x={cx} y={cy - 2} textAnchor="middle" fill="#e5a93d" fontSize="15" fontWeight="600">
        Policy
      </text>
      <text x={cx} y={cy + 14} textAnchor="middle" fill="#9aa4b2" fontSize="10.5">
        PPO on ONNX
      </text>
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* AttackerOrbit: attackers circling the honeynet, by how recent       */
/* ------------------------------------------------------------------ */
export type OrbitAttacker = {
  ip: string;
  events: number;
  ageH: number;
  scanner: boolean;
  internal: boolean;
  breached: boolean;
};

function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

const RINGS = [
  { r: 84, label: "last hour", dur: 70 },
  { r: 140, label: "last 24 hours", dur: 110 },
  { r: 196, label: "older", dur: 150 },
];

const colorOf = (a: OrbitAttacker) => (a.breached ? "#f0616d" : a.scanner ? "#e5a93d" : a.internal ? "#8ba3c7" : "#e7eaf0");

export function AttackerOrbit({ attackers }: { attackers: OrbitAttacker[] }) {
  const [active, setActive] = useState<string | null>(null);
  const list = attackers.slice(0, 18);
  const maxE = Math.max(1, ...list.map((a) => a.events));
  const ringOf = (a: OrbitAttacker) => (a.ageH < 1 ? 0 : a.ageH < 24 ? 1 : 2);
  const byRing: OrbitAttacker[][] = [[], [], []];
  list.forEach((a) => byRing[ringOf(a)].push(a));

  return (
    <div className="grid items-center gap-8 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
      <style>{`
        @keyframes gn-orbit{to{transform:rotate(360deg)}}
        @keyframes gn-ping{0%{transform:scale(1);opacity:.5}100%{transform:scale(2.4);opacity:0}}
        .gn-orbit{transform-origin:220px 220px;animation:gn-orbit linear infinite}
        .gn-orbitbox:hover .gn-orbit{animation-play-state:paused}
        .gn-ping{transform-box:fill-box;transform-origin:center;animation:gn-ping 3s ease-out infinite}
        @media (prefers-reduced-motion:reduce){.gn-orbit,.gn-ping{animation:none}}
      `}</style>

      <div className="gn-orbitbox mx-auto w-full max-w-[460px]">
        <svg viewBox="0 0 440 440" className="w-full" role="img" aria-label="Attackers orbiting the honeynet">
          <defs>
            <radialGradient id="gn-orb" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#e5a93d" stopOpacity="0.4" />
              <stop offset="100%" stopColor="#e5a93d" stopOpacity="0" />
            </radialGradient>
          </defs>
          <circle cx="220" cy="220" r="150" fill="url(#gn-orb)" />
          {RINGS.map((rg) => (
            <g key={rg.label}>
              <circle cx="220" cy="220" r={rg.r} fill="none" stroke="#313a49" strokeDasharray="2 6" />
              <text x="220" y={220 - rg.r - 5} textAnchor="middle" fill="#6f7a8a" fontSize="9.5">
                {rg.label}
              </text>
            </g>
          ))}

          {byRing.map((nodes, k) => (
            <g
              key={k}
              className="gn-orbit"
              style={{ animationDuration: `${RINGS[k].dur}s`, animationDirection: k % 2 ? "reverse" : "normal" }}
            >
              {nodes.map((a, i) => {
                const ang = ((i / Math.max(1, nodes.length)) * 2 + (hash(a.ip) % 100) / 100 * 0.6) * Math.PI;
                const x = 220 + RINGS[k].r * Math.cos(ang);
                const y = 220 + RINGS[k].r * Math.sin(ang);
                const rad = 4 + 7 * Math.sqrt(a.events / maxE);
                const on = active === a.ip;
                const col = colorOf(a);
                return (
                  <Link key={a.ip} href={`/dashboard/attackers/${encodeURIComponent(a.ip)}`}>
                    <g onMouseEnter={() => setActive(a.ip)} onMouseLeave={() => setActive(null)} style={{ cursor: "pointer" }}>
                      {on && <circle cx={x} cy={y} r={rad + 9} fill="none" stroke={col} strokeOpacity="0.5" />}
                      <circle cx={x} cy={y} r={on ? rad + 2 : rad} fill={col} style={{ filter: `drop-shadow(0 0 ${on ? 10 : 5}px ${col})` }} />
                      <title>{`${a.ip}: ${a.events} events`}</title>
                    </g>
                  </Link>
                );
              })}
            </g>
          ))}

          <circle className="gn-ping" cx="220" cy="220" r="26" fill="none" stroke="#e5a93d" />
          <circle className="gn-ping" cx="220" cy="220" r="26" fill="none" stroke="#e5a93d" style={{ animationDelay: "1.5s" }} />
          <circle cx="220" cy="220" r="26" fill="#11151c" stroke="#e5a93d" strokeWidth="2" style={{ filter: "drop-shadow(0 0 16px rgba(229,169,61,.7))" }} />
          <circle cx="220" cy="220" r="8" fill="#e5a93d" />
        </svg>
      </div>

      <div>
        <ul className="space-y-1">
          {list.slice(0, 8).map((a) => (
            <li key={a.ip}>
              <Link
                href={`/dashboard/attackers/${encodeURIComponent(a.ip)}`}
                onMouseEnter={() => setActive(a.ip)}
                onMouseLeave={() => setActive(null)}
                className={`smooth flex items-center gap-3 rounded-lg border px-3 py-2 text-sm ${
                  active === a.ip ? "border-brand/50 bg-brand/10" : "border-transparent hover:bg-surface-2"
                }`}
              >
                <span className="size-2.5 shrink-0 rounded-full" style={{ background: colorOf(a), boxShadow: `0 0 8px ${colorOf(a)}` }} />
                <span className="flex-1 truncate font-mono text-sm">{a.ip}</span>
                {a.breached && <span className="rounded-full bg-danger/15 px-2 py-0.5 text-[11px] font-medium text-danger">got in</span>}
                {a.scanner && <span className="rounded-full bg-warn/15 px-2 py-0.5 text-[11px] font-medium text-warn">scanner</span>}
                <span className="tabular-nums text-muted">{a.events.toLocaleString("en-US")}</span>
              </Link>
            </li>
          ))}
        </ul>
        <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 border-t border-line pt-4 text-xs text-muted">
          {[
            ["#f0616d", "Got in"],
            ["#e5a93d", "Scanner"],
            ["#8ba3c7", "Internal"],
            ["#e7eaf0", "Other"],
          ].map(([c, l]) => (
            <span key={l} className="flex items-center gap-2">
              <span className="size-2 rounded-full" style={{ background: c }} />
              {l}
            </span>
          ))}
          <span className="text-faint">Bigger dot, more events</span>
        </div>
      </div>
    </div>
  );
}
