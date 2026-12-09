"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import type { EventRow } from "@/lib/types";
import { visible } from "@/lib/format";
import { createReport, type ReportState } from "./actions";

const initial: ReportState = { error: null, done: false };
const field = "smooth w-full rounded-md border border-line-strong bg-bg px-3 py-2 text-sm text-fg outline-none focus:border-brand focus:ring-2 focus:ring-brand/20";

function Save() {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} className="smooth h-10 rounded-md bg-brand px-4 text-sm font-semibold text-bg hover:bg-brand-strong disabled:opacity-70">
      {pending ? "Saving" : "Save report"}
    </button>
  );
}

export function ReportForm({
  defaultIp = "",
  defaultSession = "",
  recentEvents = [],
}: {
  defaultIp?: string;
  defaultSession?: string;
  recentEvents?: EventRow[];
}) {
  const [state, action] = useActionState(createReport, initial);
  return (
    <form key={state.done ? "done" : "open"} action={action} className="space-y-4" noValidate>
      {state.error && (
        <div role="alert" className="rounded-md border border-danger/40 bg-danger/10 px-3 py-2.5 text-sm text-danger">{state.error}</div>
      )}
      {state.done && (
        <div role="status" className="rounded-md border border-ok/40 bg-ok/10 px-3 py-2.5 text-sm text-ok">Report saved.</div>
      )}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="space-y-1.5 sm:col-span-2">
          <label htmlFor="title" className="text-sm font-medium">Title</label>
          <input id="title" name="title" maxLength={120} required className={field} />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="severity" className="text-sm font-medium">Severity</label>
          <select id="severity" name="severity" defaultValue="medium" className={field}>
            <option value="low">Low</option>
            <option value="medium">Medium</option>
            <option value="high">High</option>
          </select>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <label htmlFor="src_ip" className="text-sm font-medium">Attacker IP (optional)</label>
          <input id="src_ip" name="src_ip" defaultValue={defaultIp} maxLength={64} className={`${field} font-mono`} />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="session" className="text-sm font-medium">Session ID (optional)</label>
          <input id="session" name="session" defaultValue={defaultSession} maxLength={80} className={`${field} font-mono`} placeholder="e.g. cowrie-..." />
        </div>
      </div>

      <div className="space-y-1.5">
        <label htmlFor="event_ids" className="text-sm font-medium">Event IDs (optional, comma-separated)</label>
        <input id="event_ids" name="event_ids" maxLength={400} className={`${field} font-mono text-xs`} placeholder="Optional extra event IDs" />
      </div>

      {recentEvents.length > 0 && (
        <fieldset className="space-y-2">
          <legend className="text-xs font-medium text-muted">Quick-link recent events</legend>
          <div className="max-h-36 space-y-1 overflow-y-auto rounded-md border border-line bg-bg p-2">
            {recentEvents.slice(0, 12).map((ev) => (
              <label key={ev._id} className="flex cursor-pointer items-center gap-2 rounded px-1.5 py-1 text-xs hover:bg-surface-2">
                <input type="checkbox" name="event_pick" value={ev._id} className="rounded border-line-strong" />
                <span className="font-mono text-faint">{ev.decoy}</span>
                <span>{ev.event_type.replace(/_/g, " ")}</span>
                <span className="truncate font-mono text-muted">{visible(ev.command || ev.username || ev.src_ip || "")}</span>
              </label>
            ))}
          </div>
        </fieldset>
      )}

      <div className="space-y-1.5">
        <label htmlFor="notes" className="text-sm font-medium">What happened and what to do next</label>
        <textarea id="notes" name="notes" rows={5} maxLength={4000} required className={field} />
      </div>
      <Save />
    </form>
  );
}