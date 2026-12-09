"use client";

export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="mx-auto max-w-2xl rounded-2xl border border-danger/40 bg-surface p-8">
      <div className="flex items-start gap-4">
        <span className="grid size-10 shrink-0 place-items-center rounded-full border border-danger/40 bg-danger/10">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#f0616d" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            <path d="M12 8v5M12 16.5v.01" />
            <circle cx="12" cy="12" r="9" />
          </svg>
        </span>
        <div>
          <h2 className="text-lg font-semibold tracking-tight text-fg">Could not load this view</h2>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            {error.message || "The honeynet API did not respond in time."}
          </p>
          <button
            type="button"
            onClick={reset}
            className="smooth mt-5 rounded-full bg-brand px-6 py-2.5 text-sm font-semibold text-bg hover:bg-brand-strong"
          >
            Try again
          </button>
        </div>
      </div>
    </div>
  );
}
