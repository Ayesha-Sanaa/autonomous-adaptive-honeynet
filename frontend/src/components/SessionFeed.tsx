"use client";

import { useEffect, useState } from "react";

const EVENTS = [
  { t: "00:00", stage: "Probe", text: "Connection attempt reaches the gateway", tag: "T1595 Active Scanning" },
  { t: "00:07", stage: "Break in", text: "Login accepted on a decoy: admin", tag: "T1078 Valid Accounts" },
  { t: "00:21", stage: "Explore", text: "Directory listing: /srv/finance", tag: "T1083 File and Directory Discovery" },
  { t: "00:34", stage: "Explore", text: "Honeytoken opened: backup-credentials.txt", tag: "T1552 Unsecured Credentials" },
  { t: "00:52", stage: "Pivot", text: "SSH from one decoy to another", tag: "T1021 Remote Services" },
  { t: "01:10", stage: "Report", text: "Added to a campaign. STIX 2.1 bundle ready", tag: "STIX 2.1" },
];

export default function SessionFeed() {
  const [n, setN] = useState(0);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setN(EVENTS.length);
      return;
    }
    const id = setInterval(() => setN((v) => (v >= EVENTS.length + 2 ? 0 : v + 1)), 1500);
    return () => clearInterval(id);
  }, []);

  const shown = EVENTS.slice(Math.max(0, Math.min(n, EVENTS.length) - 4), Math.min(n, EVENTS.length));

  return (
    <div className="rounded-2xl border border-line bg-surface">
      <style>{`@keyframes gn-pop{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}.gn-pop{animation:gn-pop .45s ease-out}@media (prefers-reduced-motion:reduce){.gn-pop{animation:none}}`}</style>
      <div className="flex items-center justify-between border-b border-line px-4 py-3">
        <span className="flex items-center gap-2 text-xs text-muted">
          <span className="h-2 w-2 animate-pulse rounded-full bg-brand" aria-hidden />
          Example session
        </span>
        <span className="font-mono text-xs text-faint">203.0.113.24</span>
      </div>
      <ol className="min-h-[404px] space-y-3 p-4">
        {shown.map((e) => (
          <li key={e.t} className="gn-pop rounded-lg border border-line bg-bg p-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-mono text-faint">{e.t}</span>
              <span className="rounded-full border border-brand/40 px-2 py-0.5 text-brand">{e.stage}</span>
            </div>
            <p className="mt-2 text-sm text-fg">{e.text}</p>
            <p className="mt-1 font-mono text-xs text-muted">{e.tag}</p>
          </li>
        ))}
      </ol>
      <p className="border-t border-line px-4 py-2.5 text-xs text-faint">Illustrative example, not real data.</p>
    </div>
  );
}
