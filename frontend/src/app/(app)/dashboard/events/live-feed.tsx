"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

type LiveEvent = {
  _id: string;
  timestamp: string;
  decoy: string;
  event_type: string;
  src_ip?: string;
  command?: string;
  username?: string;
  attack?: { id: string; name: string }[];
};

type LiveDecision = {
  _id: string;
  timestamp: string;
  src_ip: string;
  session: string | null;
  action: string;
  fallback: boolean;
};

const EV: Record<string, string> = {
  connect: "#8ba3c7",
  session_end: "#6f7a8a",
  request: "#5cc98a",
  login_attempt: "#e5a93d",
  login_success: "#f0616d",
  command: "#e7eaf0",
};
const evColor = (t: string) => EV[t] ?? (t.includes("login") ? "#e5a93d" : t.includes("command") ? "#e7eaf0" : "#9aa4b2");

const ACTION: Record<string, string> = {
  maintain: "#8ba3c7",
  escalate_tier: "#e5a93d",
  plant_breadcrumb: "#b794f6",
  observe_only: "#5cc98a",
};

function hhmmss(ts: string) {
  const d = new Date(ts);
  return Number.isNaN(d.getTime()) ? "--:--:--" : d.toISOString().slice(11, 19);
}

export default function LiveFeed() {
  const router = useRouter();
  const [status, setStatus] = useState<"connecting" | "live" | "offline">("connecting");
  const [events, setEvents] = useState<LiveEvent[]>([]);
  const [decisions, setDecisions] = useState<LiveDecision[]>([]);

  useEffect(() => {
    const es = new EventSource("/api/stream");
    let timer: ReturnType<typeof setTimeout> | null = null;
    const refreshSoon = () => {
      if (timer) return;
      timer = setTimeout(() => {
        timer = null;
        router.refresh();
      }, 2000);
    };
    es.onopen = () => setStatus("live");
    es.onerror = () => setStatus(es.readyState === EventSource.CLOSED ? "offline" : "connecting");
    es.addEventListener("event", (m) => {
      const e = JSON.parse((m as MessageEvent).data) as LiveEvent;
      setEvents((prev) => [e, ...prev.filter((x) => x._id !== e._id)].slice(0, 12));
      refreshSoon();
    });
    es.addEventListener("decision", (m) => {
      const d = JSON.parse((m as MessageEvent).data) as LiveDecision;
      setDecisions((prev) => [d, ...prev.filter((x) => x._id !== d._id)].slice(0, 6));
    });
    return () => {
      if (timer) clearTimeout(timer);
      es.close();
    };
  }, [router]);

  const dot = status === "live" ? "bg-ok" : status === "connecting" ? "bg-warn" : "bg-danger";

  return (
    <section className="overflow-hidden rounded-xl border border-line bg-surface">
      <style>{`@keyframes gn-newline{from{background:rgba(229,169,61,.22);transform:translateX(-6px);opacity:0}to{background:transparent;transform:none;opacity:1}}@keyframes gn-caret{0%,49%{opacity:1}50%,100%{opacity:0}}.gn-newline{animation:gn-newline 1.2s ease-out}.gn-caret{animation:gn-caret 1s steps(1) infinite}@media (prefers-reduced-motion:reduce){.gn-newline,.gn-caret{animation:none}}`}</style>
      <div className="flex items-center justify-between border-b border-line bg-surface-2/40 px-5 py-3">
        <div className="flex items-center gap-3">
          <span className="flex gap-1.5" aria-hidden>
            <span className="size-2.5 rounded-full bg-line-strong" />
            <span className="size-2.5 rounded-full bg-line-strong" />
            <span className="size-2.5 rounded-full bg-line-strong" />
          </span>
          <h2 className="font-mono text-xs text-muted">honeynet / live stream</h2>
        </div>
        <span className="flex items-center gap-2 text-xs text-muted">
          <span className="relative flex size-2">
            {status === "live" && <span className={`absolute inline-flex size-full animate-ping rounded-full opacity-60 ${dot}`} />}
            <span className={`relative inline-flex size-2 rounded-full ${dot}`} />
          </span>
          {status === "live" ? "Connected" : status === "connecting" ? "Connecting" : "Disconnected"}
        </span>
      </div>

      <div className="grid gap-px bg-line lg:grid-cols-3">
        <div className="bg-bg p-5 lg:col-span-2">
          <div className="mb-3 text-xs text-faint">Events that arrived after you opened this page</div>
          {events.length === 0 ? (
            <p className="font-mono text-sm text-muted">
              Waiting for new events<span className="gn-caret ml-1 inline-block h-4 w-2 translate-y-0.5 bg-brand" />
              <span className="mt-2 block text-xs text-faint">Try connecting to a decoy and it will appear here.</span>
            </p>
          ) : (
            <ul className="space-y-0.5 font-mono text-xs">
              {events.map((e) => (
                <li key={e._id} className="gn-newline flex flex-wrap items-baseline gap-x-3 rounded px-2 py-1">
                  <span className="text-faint">{hhmmss(e.timestamp)}</span>
                  <span className="text-muted">{e.decoy}</span>
                  <span className="font-semibold" style={{ color: evColor(e.event_type) }}>
                    {e.event_type.replace(/_/g, " ")}
                  </span>
                  <span className="text-fg">{e.src_ip ?? "unknown"}</span>
                  {e.command ? <span className="max-w-[320px] truncate text-brand">$ {e.command}</span> : null}
                  {e.attack && e.attack.length > 0 ? (
                    <span className="rounded bg-surface-2 px-1.5 text-muted">{e.attack.map((t) => t.id).join(", ")}</span>
                  ) : null}
                </li>
              ))}
              <li className="px-2 pt-1 text-brand">
                <span className="gn-caret inline-block h-3.5 w-2 translate-y-0.5 bg-brand" />
              </li>
            </ul>
          )}
        </div>

        <div className="bg-bg p-5">
          <div className="mb-3 text-xs text-faint">New RL decisions</div>
          {decisions.length === 0 ? (
            <p className="text-sm text-muted">None yet. A decision appears when an SSH session ends.</p>
          ) : (
            <ul className="space-y-1 font-mono text-xs">
              {decisions.map((d) => {
                const c = ACTION[d.action] ?? "#9aa4b2";
                return (
                  <li key={d._id} className="gn-newline flex flex-wrap items-center gap-x-2 rounded px-2 py-1">
                    <span className="text-faint">{hhmmss(d.timestamp)}</span>
                    <span className="text-fg">{d.src_ip}</span>
                    <span className="text-faint">&rarr;</span>
                    <span className="rounded border px-1.5" style={{ color: c, borderColor: `${c}55`, background: `${c}14` }}>
                      {d.action}
                    </span>
                    {d.fallback ? <span className="text-danger">fallback</span> : null}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}
