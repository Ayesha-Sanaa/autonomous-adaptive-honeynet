export default function ContainmentViz() {
  const out = [
    { a: -38, d: 0 },
    { a: 0, d: 0.9 },
    { a: 38, d: 1.8 },
  ];
  const inbound = [0, 1.1, 2.2];
  const nodes = [20, 92, 164, 236, 308].map((a) => {
    const r = (a * Math.PI) / 180;
    return { x: 260 + Math.cos(r) * 62, y: 180 + Math.sin(r) * 62 };
  });

  return (
    <svg
      viewBox="0 0 520 340"
      className="w-full"
      role="img"
      aria-label="Diagram: attackers enter through one gate, outbound traffic is blocked, and the real network stays untouched"
    >
      <style>{`
        @keyframes gn-in{0%{transform:translateX(0);opacity:0}8%{opacity:1}85%{transform:translateX(240px);opacity:1}100%{transform:translateX(240px);opacity:0}}
        @keyframes gn-out{0%{transform:translateX(0);opacity:0}10%{opacity:1}70%{transform:translateX(120px);opacity:1}76%,100%{transform:translateX(120px);opacity:0}}
        @keyframes gn-x{0%,70%{opacity:0;transform:scale(.6)}78%{opacity:1;transform:scale(1.15)}88%{opacity:1;transform:scale(1)}100%{opacity:0;transform:scale(1)}}
        @keyframes gn-spin{to{transform:rotate(360deg)}}
        .gn-in{opacity:0;animation:gn-in 3.4s linear infinite}
        .gn-out{opacity:0;animation:gn-out 2.8s linear infinite}
        .gn-x{opacity:0;transform-box:fill-box;transform-origin:center;animation:gn-x 2.8s ease-out infinite}
        .gn-spin{animation:gn-spin 90s linear infinite}
        @media (prefers-reduced-motion:reduce){.gn-in,.gn-out,.gn-spin{animation:none}.gn-x{animation:none;opacity:1}}
      `}</style>
      <defs>
        <radialGradient id="gn-core" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#e5a93d" stopOpacity="0.4" />
          <stop offset="100%" stopColor="#e5a93d" stopOpacity="0" />
        </radialGradient>
      </defs>

      <circle cx="260" cy="170" r="120" fill="url(#gn-core)" />
      <circle cx="260" cy="170" r="120" fill="none" stroke="#e5a93d" strokeOpacity="0.5" strokeDasharray="4 6" />

      <g transform="translate(0 -10)">
        <g className="gn-spin" style={{ transformOrigin: "260px 180px" }}>
          {nodes.map((n, i) => (
            <g key={i}>
              <line x1="260" y1="180" x2={n.x} y2={n.y} stroke="#9aa4b2" strokeOpacity="0.35" />
              <circle cx={n.x} cy={n.y} r="5" fill="#e7eaf0" />
            </g>
          ))}
        </g>
        <circle cx="260" cy="180" r="10" fill="#e5a93d" />

        <line x1="20" y1="180" x2="140" y2="180" stroke="#9aa4b2" strokeOpacity="0.35" strokeDasharray="3 5" />
        <line x1="140" y1="180" x2="260" y2="180" stroke="#e5a93d" strokeOpacity="0.4" />
        <line x1="140" y1="166" x2="140" y2="194" stroke="#e5a93d" strokeWidth="3" strokeLinecap="round" />
        {inbound.map((d, i) => (
          <circle key={i} className="gn-in" cx="20" cy="180" r="3.5" fill="#e5a93d" style={{ animationDelay: `${d}s` }} />
        ))}
        <text x="80" y="206" textAnchor="middle" fill="#9aa4b2" fontSize="12" fontFamily="inherit">
          HAProxy: one gate in
        </text>

        {out.map((o, i) => (
          <g key={i} transform={`rotate(${o.a} 260 180)`}>
            <line x1="260" y1="180" x2="380" y2="180" stroke="#9aa4b2" strokeOpacity="0.25" strokeDasharray="3 5" />
            <circle className="gn-out" cx="260" cy="180" r="3.5" fill="#9aa4b2" style={{ animationDelay: `${o.d}s` }} />
            <g transform={`translate(380 180) rotate(${-o.a})`}>
              <g className="gn-x" style={{ animationDelay: `${o.d}s` }}>
                <path d="M-6 -6 L6 6 M-6 6 L6 -6" stroke="#f0616d" strokeWidth="2.4" strokeLinecap="round" />
              </g>
            </g>
          </g>
        ))}
        <text x="398" y="184" fill="#f0616d" fontSize="12" fontFamily="inherit">
          Egress denied
        </text>
      </g>

      <g transform="translate(445 60)">
        <ellipse cx="0" cy="0" rx="36" ry="15" fill="none" stroke="#5cc98a" strokeOpacity="0.6" />
        <rect x="-32" y="-6" width="12" height="12" rx="2" fill="none" stroke="#5cc98a" />
        <rect x="20" y="-6" width="12" height="12" rx="2" fill="none" stroke="#5cc98a" />
        <rect x="-6" y="-28" width="12" height="12" rx="2" fill="none" stroke="#5cc98a" />
        <path d="M-26 -6 L-4 -16 M26 -6 L4 -16 M-20 0 L20 0" stroke="#5cc98a" strokeOpacity="0.5" />
      </g>
      <text x="445" y="98" textAnchor="middle" fill="#e7eaf0" fontSize="13" fontWeight="500" fontFamily="inherit">
        Real network
      </text>
      <text x="445" y="115" textAnchor="middle" fill="#5cc98a" fontSize="12" fontFamily="inherit">
        isolated and safe
      </text>
    </svg>
  );
}
