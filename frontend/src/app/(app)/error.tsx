"use client";

export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="mx-auto max-w-2xl rounded-lg border border-danger/40 bg-surface p-6">
      <h2 className="text-lg font-semibold text-fg">Could not load this view</h2>
      <p className="mt-2 text-sm text-muted">
        {error.message || "The honeynet API did not respond in time."}
      </p>
      <button
        type="button"
        onClick={reset}
        className="smooth mt-4 rounded-md bg-brand px-4 py-2 text-sm font-semibold text-bg hover:bg-brand-strong"
      >
        Try again
      </button>
    </div>
  );
}
