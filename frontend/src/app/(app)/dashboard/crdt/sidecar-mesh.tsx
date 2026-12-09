import type { CSSProperties } from "react";

type MeshNode = { name: string; up: boolean; ips: number };

export default function SidecarMesh({ nodes }: { nodes: MeshNode[] }) {
  const cx = 300;
  const cy = 170;
  const n = Math.max(1, nodes.length);
  const pts = nodes.map((node, i) => {
    const a = (-90 + (360 / n) * i) * (Math.PI / 180);
    return { ...node, x: cx + 215 * Math.cos(a), y: cy + 112 * Math.sin(a) };
  });

  const edges: [number, number][] = [];
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) edges.push([i, j]);
  }
  const flows: [number, number][] = [];
  for (let i = 0; i < n; i++) {
    flows.push([i, (i + 1) % n]);
    flows.push([i, (i + 2) % n]);
  }

  return (
    <svg viewBox="0 0 600 340" className="w-full" role="img" aria-label="Decoy sidecars sharing attacker state with each other">
      <style>{`
        @keyframes gn-gossip{0%{transform:translate(0,0);opacity:0}12%{opacity:1}88%{opacity:1}100%{transform:translate(calc(var(--dx) * 1px),calc(var(--dy) * 1px));opacity:0}}
        @keyframes gn-mpulse{0%{transform:scale(1);opacity:.55}100%{transform:scale(1.7);opacity:0}}
        .gn-gossip{animation:gn-gossip 2.6s ease-in-out infinite}
        .gn-mpulse{transform-box:fill-box;transform-origin:center;animation:gn-mpulse 2.8s ease-out infinite}
        @media (prefers-reduced-motion:reduce){.gn-gossip,.gn-mpulse{animation:none}}
      `}</style>
      <defs>
        <radialGradient id="gn-meshglow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#e5a93d" stopOpacity="0.22" />
          <stop offset="100%" stopColor="#e5a93d" stopOpacity="0" />
        </radialGradient>
      </defs>
      <ellipse cx={cx} cy={cy} rx="230" ry="130" fill="url(#gn-meshglow)" />

      {edges.map(([i, j]) => (
        <line key={`${i}-${j}`} x1={pts[i].x} y1={pts[i].y} x2={pts[j].x} y2={pts[j].y} stroke="#313a49" strokeOpacity="0.8" />
      ))}

      {flows.map(([i, j], k) =>
        pts[i].up && pts[j].up ? (
          <circle
            key={`f${k}`}
            className="gn-gossip"
            cx={pts[i].x}
            cy={pts[i].y}
            r="3"
            fill="#e5a93d"
            style={
              {
                "--dx": pts[j].x - pts[i].x,
                "--dy": pts[j].y - pts[i].y,
                animationDelay: `${(k % 6) * 0.45}s`,
              } as CSSProperties
            }
          />
        ) : null,
      )}

      {pts.map((p, i) => {
        const c = p.up ? "#5cc98a" : "#f0616d";
        return (
          <g key={p.name}>
            {p.up && <circle className="gn-mpulse" cx={p.x} cy={p.y} r="30" fill="none" stroke={c} style={{ animationDelay: `${i * 0.4}s` }} />}
            <circle cx={p.x} cy={p.y} r="30" fill="#11151c" stroke={c} strokeWidth="2" style={{ filter: `drop-shadow(0 0 10px ${c}88)` }} />
            <text x={p.x} y={p.y + 6} textAnchor="middle" fill="#e7eaf0" fontSize="18" fontWeight="600" fontFamily="var(--font-mono), monospace">
              {p.up ? p.ips : "-"}
            </text>
            <text x={p.x} y={p.y + 50} textAnchor="middle" fill="#e7eaf0" fontSize="12.5" fontWeight="500">
              {p.name}
            </text>
            <text x={p.x} y={p.y + 65} textAnchor="middle" fill={p.up ? "#6f7a8a" : "#f0616d"} fontSize="11">
              {p.up ? "IPs known" : "unreachable"}
            </text>
          </g>
        );
      })}

      <text x={cx} y={cy - 4} textAnchor="middle" fill="#e5a93d" fontSize="15" fontWeight="600">
        CRDT mesh
      </text>
      <text x={cx} y={cy + 14} textAnchor="middle" fill="#9aa4b2" fontSize="11">
        merged with no coordinator
      </text>
    </svg>
  );
}
