"use client";

import { useEffect, useState, type PointerEvent, type ReactNode } from "react";

// Bottom of the stack first: the journey of a connection, from foundation to insight.
const LAYERS = [
  {
    id: "contain",
    name: "Containment",
    fact: "An isolated Kubernetes (kind) cluster whose strict NetworkPolicies deny outbound traffic from every decoy.",
  },
  {
    id: "entry",
    name: "Entry point",
    fact: "HAProxy is the only way in. It throttles floods and spreads connections across the decoys.",
  },
  {
    id: "decoys",
    name: "Decoys",
    fact: "SSH, a web portal, FTP, SMB shares, MariaDB and Telnet, all part of one fictional company.",
  },
  {
    id: "telemetry",
    name: "Telemetry",
    fact: "Normalized MongoDB telemetry and CRDT state replication keep every service aware of the attacker.",
  },
  {
    id: "response",
    name: "Response",
    fact: "A multi-seed PPO agent exported to ONNX Runtime adjusts deception responses and keeps deterministic safe fallbacks.",
  },
  {
    id: "intel",
    name: "Intelligence",
    fact: "Attacker behavior is tagged with MITRE ATT&CK techniques in real time and exported as STIX 2.1.",
  },
];

const N = LAYERS.length;
const SIZE = 250;
const BASE = 340;
const STEP = 64;
const TICK = 3600;

function Pattern({ id, on }: { id: string; on: boolean }) {
  const c = on ? "#e5a93d" : "#4a5568";
  if (id === "intel")
    return (
      <div className="absolute left-6 top-6 grid grid-cols-3 gap-2">
        {Array.from({ length: 9 }).map((_, i) => {
          const hot = i === 1 || i === 4 || i === 8;
          return (
            <span
              key={i}
              className="h-4 w-4 rounded-sm border"
              style={{ borderColor: hot ? c : "#313a49", background: hot ? c : "transparent" }}
            />
          );
        })}
      </div>
    );
  if (id === "response")
    return (
      <span className="absolute right-7 top-7 grid h-14 w-14 place-items-center rounded-full border-2" style={{ borderColor: c }}>
        <span className="h-2.5 w-2.5 rounded-full" style={{ background: c }} />
      </span>
    );
  if (id === "telemetry")
    return (
      <div className="absolute left-6 top-7 space-y-2.5">
        {[88, 132, 60].map((w) => (
          <span key={w} className="block h-1.5 rounded-full" style={{ width: w, background: c, opacity: 0.85 }} />
        ))}
      </div>
    );
  if (id === "decoys")
    return (
      <>
        {[
          [28, 26],
          [108, 46],
          [180, 22],
          [58, 106],
          [152, 98],
        ].map(([x, y], i) => (
          <span key={i} className="absolute h-5 w-5 rounded-sm border" style={{ left: x, top: y, borderColor: c }} />
        ))}
      </>
    );
  if (id === "entry")
    return (
      <>
        <span className="absolute left-0 top-1/2 h-20 w-1 -translate-y-1/2 rounded" style={{ background: c }} />
        <span className="absolute left-4 top-1/2 h-px w-28 -translate-y-1/2" style={{ background: c, opacity: 0.7 }} />
      </>
    );
  return null;
}

export default function AboutExplorer({ children }: { children: ReactNode }) {
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);
  const [tilt, setTilt] = useState({ x: 0, y: 0 });

  useEffect(() => {
    if (paused) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = setInterval(() => setActive((a) => (a + 1) % N), TICK);
    return () => clearInterval(id);
  }, [paused]);

  const hover = (i: number) => {
    setActive(i);
    setPaused(true);
  };

  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - r.left) / r.width - 0.5;
    const ny = (e.clientY - r.top) / r.height - 0.5;
    setTilt({ x: nx * 18, y: -ny * 8 });
  };

  const cur = LAYERS[active];

  return (
    <div className="grid items-center gap-12 lg:grid-cols-[1fr_1.05fr]">
      <style>{`@keyframes gn-float{0%,100%{transform:translateY(0)}50%{transform:translateY(-8px)}}@keyframes gn-bar{from{width:0}to{width:100%}}@keyframes gn-fade{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}.gn-float{animation:gn-float 7s ease-in-out infinite}.gn-fade{animation:gn-fade .4s ease-out}@media (prefers-reduced-motion:reduce){.gn-float,.gn-fade{animation:none}}`}</style>

      <div>
        {children}

        <div className="mt-9" onMouseLeave={() => setPaused(false)}>
          <div className="flex flex-wrap gap-2" role="tablist" aria-label="Architecture layers">
            {LAYERS.map((l, i) => {
              const on = i === active;
              return (
                <button
                  key={l.id}
                  type="button"
                  role="tab"
                  aria-selected={on}
                  onMouseEnter={() => hover(i)}
                  onFocus={() => hover(i)}
                  onClick={() => hover(i)}
                  className={`smooth rounded-full border px-4 py-2 text-sm ${
                    on
                      ? "border-brand bg-brand/10 text-brand"
                      : "border-line text-muted hover:border-line-strong hover:text-fg"
                  }`}
                >
                  <span className="mr-2 font-mono text-xs opacity-60">0{i + 1}</span>
                  {l.name}
                </button>
              );
            })}
          </div>

          <div className="relative mt-4 min-h-[124px] overflow-hidden rounded-2xl border border-line bg-surface p-6">
            <div key={active} className="gn-fade">
              <p className="text-lg font-semibold tracking-tight">{cur.name}</p>
              <p className="mt-2 text-sm leading-relaxed text-muted">{cur.fact}</p>
            </div>
            <span
              key={`${active}-${paused}`}
              aria-hidden
              className="absolute bottom-0 left-0 h-0.5 bg-brand"
              style={paused ? { width: "100%" } : { animation: `gn-bar ${TICK}ms linear forwards` }}
            />
          </div>
        </div>
      </div>

      <div
        className="hidden h-[560px] lg:block"
        style={{ perspective: "1500px" }}
        onPointerMove={onMove}
        onPointerLeave={() => {
          setTilt({ x: 0, y: 0 });
          setPaused(false);
        }}
      >
        <div className="gn-float relative h-full w-full">
          <div
            className="absolute inset-0"
            style={{
              transformStyle: "preserve-3d",
              transform: `rotateX(${58 + tilt.y}deg) rotateZ(${-38 + tilt.x}deg)`,
              transition: "transform 400ms ease-out",
            }}
          >
            <div
              aria-hidden
              className="pointer-events-none absolute rounded-full"
              style={{
                left: "50%",
                top: "50%",
                width: 540,
                height: 540,
                marginLeft: -270,
                marginTop: -270,
                transform: "translateZ(-16px)",
                background: "radial-gradient(circle, rgba(229,169,61,0.16), transparent 65%)",
              }}
            />
            {LAYERS.map((l, i) => {
              const on = i === active;
              const isBase = l.id === "contain";
              const s = isBase ? BASE : SIZE;
              const z = i * STEP + (on ? 28 : 0);
              return (
                <div
                  key={l.id}
                  onPointerEnter={() => hover(i)}
                  className="absolute rounded-2xl border"
                  style={{
                    left: "50%",
                    top: "50%",
                    width: s,
                    height: s,
                    marginLeft: -s / 2,
                    marginTop: -s / 2,
                    transform: `translateZ(${z}px)`,
                    transition:
                      "transform 500ms ease, background 500ms, border-color 500ms, box-shadow 500ms, opacity 500ms",
                    background: on
                      ? "linear-gradient(135deg, rgba(229,169,61,0.26), rgba(229,169,61,0.08))"
                      : "linear-gradient(135deg, rgba(31,38,50,0.95), rgba(20,25,33,0.95))",
                    borderColor: on ? "#e5a93d" : "#313a49",
                    borderStyle: isBase ? "dashed" : "solid",
                    boxShadow: on ? "0 0 56px rgba(229,169,61,0.4)" : "inset 0 1px 0 rgba(255,255,255,0.04)",
                    opacity: on ? 1 : 0.88,
                  }}
                >
                  <Pattern id={l.id} on={on} />
                  <span
                    className="absolute bottom-3 left-5 text-[13px] font-medium tracking-wide"
                    style={{ color: on ? "#e5a93d" : "#8a94a6" }}
                  >
                    {l.name}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
