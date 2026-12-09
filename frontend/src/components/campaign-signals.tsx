import type { CSSProperties } from "react";

const SIGNALS = [
  "Shared honeytoken",
  "Same command prefix",
  "Same password list",
  "Same SSH fingerprint",
];

export default function CampaignSignals() {
  const tx = 430;
  const ty = 120;
  return (
    <div className="px-4 py-10 text-center">
      <svg viewBox="0 0 560 240" className="mx-auto w-full max-w-[560px]" role="img" aria-label="Sessions that share signals are grouped into a campaign">
        <style>{`
          @keyframes gn-sig{0%{transform:translate(0,0);opacity:0}15%{opacity:1}85%{opacity:1}100%{transform:translate(calc(var(--dx) * 1px),calc(var(--dy) * 1px));opacity:0}}
          @keyframes gn-sigpulse{0%{transform:scale(1);opacity:.5}100%{transform:scale(1.8);opacity:0}}
          .gn-sig{animation:gn-sig 2.8s ease-in-out infinite}
          .gn-sigpulse{transform-box:fill-box;transform-origin:center;animation:gn-sigpulse 3s ease-out infinite}
          @media (prefers-reduced-motion:reduce){.gn-sig,.gn-sigpulse{animation:none}}
        `}</style>
        {SIGNALS.map((s, i) => {
          const y = 32 + i * 58;
          const x0 = 196;
          const path = `M${x0},${y} C${x0 + 90},${y} ${tx - 110},${ty} ${tx - 40},${ty}`;
          return (
            <g key={s}>
              <path d={path} fill="none" stroke="#313a49" strokeDasharray="3 5" />
              <circle
                className="gn-sig"
                cx={x0}
                cy={y}
                r="3.5"
                fill="#e5a93d"
                style={{ "--dx": tx - 40 - x0, "--dy": ty - y, animationDelay: `${i * 0.6}s` } as CSSProperties}
              />
              <rect x="8" y={y - 17} width="188" height="34" rx="10" fill="#171c25" stroke="#313a49" />
              <circle cx="26" cy={y} r="4" fill="#e5a93d" />
              <text x="40" y={y + 4.5} fill="#e7eaf0" fontSize="13">
                {s}
              </text>
            </g>
          );
        })}
        <circle className="gn-sigpulse" cx={tx} cy={ty} r="40" fill="none" stroke="#e5a93d" />
        <circle cx={tx} cy={ty} r="40" fill="#11151c" stroke="#e5a93d" strokeWidth="2" strokeDasharray="5 5" style={{ filter: "drop-shadow(0 0 14px rgba(229,169,61,.5))" }} />
        <text x={tx} y={ty - 2} textAnchor="middle" fill="#e5a93d" fontSize="14" fontWeight="600">
          Campaign
        </text>
        <text x={tx} y={ty + 15} textAnchor="middle" fill="#9aa4b2" fontSize="10.5">
          2+ sessions
        </text>
      </svg>
      <p className="mt-6 text-base font-medium text-fg">No multi-session campaigns grouped yet</p>
      <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-muted">
        A campaign appears when two or more real sessions share any of the signals above.
      </p>
    </div>
  );
}
