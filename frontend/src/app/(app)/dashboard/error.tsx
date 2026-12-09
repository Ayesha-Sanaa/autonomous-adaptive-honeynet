"use client";

export default function DashboardError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const apiDown = /unreachable|empty answer|fetch failed|ECONNREFUSED/i.test(error.message);
  return (
    <div className="mx-auto max-w-lg py-20 text-center">
      <span className="mx-auto grid size-14 place-items-center rounded-full border border-danger/40 bg-danger/10">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#f0616d" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
          <path d="M12 8v5M12 16.5v.01" />
          <circle cx="12" cy="12" r="9" />
        </svg>
      </span>
      <h1 className="mt-6 text-2xl font-semibold tracking-tight">The dashboard could not load</h1>
      <p className="mt-3 text-sm leading-relaxed text-muted">
        {apiDown
          ? "The API did not answer. Check that the API tunnel is still running, then try again."
          : "Something went wrong while loading this page. If the API tunnel was restarted, try again first."}
      </p>
      {!apiDown && error.digest && <p className="mt-2 font-mono text-xs text-faint">Error code {error.digest}</p>}
      <button
        onClick={reset}
        className="smooth mt-8 rounded-full bg-brand px-7 py-3 text-sm font-semibold text-bg hover:bg-brand-strong"
      >
        Try again
      </button>
    </div>
  );
}
