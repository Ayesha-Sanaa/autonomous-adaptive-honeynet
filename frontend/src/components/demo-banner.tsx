"use client";

import { useTransition } from "react";
import { toggleDemoMode } from "@/app/actions";

export function DemoBanner({ isDemo }: { isDemo: boolean }) {
  const [isPending, startTransition] = useTransition();
  const dot = isDemo ? "bg-brand" : "bg-ok";

  return (
    <div
      className={`mb-6 flex items-center justify-between gap-4 rounded-xl border px-4 py-2.5 text-sm ${
        isDemo ? "border-brand/40 bg-brand/10" : "border-line bg-surface"
      }`}
    >
      <div className="flex items-center gap-3">
        <span className="relative flex h-2 w-2" aria-hidden>
          <span className={`absolute inline-flex h-full w-full animate-ping rounded-full opacity-60 ${dot}`} />
          <span className={`relative inline-flex h-2 w-2 rounded-full ${dot}`} />
        </span>
        <span className="text-muted">
          <strong className={`font-semibold ${isDemo ? "text-brand" : "text-fg"}`}>
            {isDemo ? "Demo Mode Active:" : "Live Telemetry:"}
          </strong>{" "}
          {isDemo ? "Showing synthetic honeynet attack data." : "Showing real live events."}
        </span>
      </div>
      <button
        disabled={isPending}
        onClick={() => {
          startTransition(async () => {
            await toggleDemoMode(!isDemo);
          });
        }}
        className="smooth rounded-full border border-line-strong bg-surface-2 px-4 py-1.5 text-xs font-medium text-fg hover:border-brand hover:text-brand disabled:opacity-50"
      >
        {isPending ? "Switching..." : isDemo ? "Switch to Real Data" : "Switch to Demo Data"}
      </button>
    </div>
  );
}
