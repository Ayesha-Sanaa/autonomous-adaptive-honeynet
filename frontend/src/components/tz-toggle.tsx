"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { setTimezone } from "@/app/actions";
import type { TzMode } from "@/lib/format";

export function TzToggle({ tz }: { tz: TzMode }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  const pick = (next: TzMode) => {
    if (next === tz) return;
    startTransition(async () => {
      await setTimezone(next);
      router.refresh();
    });
  };

  return (
    <div className="inline-flex items-center rounded-md border border-line bg-bg p-0.5 text-xs" role="group" aria-label="Display timezone">
      {(["UTC", "PKT"] as const).map((mode) => {
        const active = tz === mode;
        return (
          <button
            key={mode}
            type="button"
            disabled={pending}
            onClick={() => pick(mode)}
            aria-pressed={active}
            className={`smooth rounded px-2 py-1 font-mono font-medium whitespace-nowrap shrink-0 ${
              active ? "bg-surface-2 text-brand" : "text-muted hover:text-fg"
            }`}
          >
            {mode}
          </button>
        );
      })}
    </div>
  );
}
