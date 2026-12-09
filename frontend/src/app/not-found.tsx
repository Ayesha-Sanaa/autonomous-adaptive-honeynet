import Link from "next/link";
import Logo from "@/components/GuardLogo";
import NotFoundLog from "@/components/NotFoundLog";

const OUTLINE = { WebkitTextStroke: "2px var(--color-brand)", color: "transparent" } as const;

function Globe() {
  return (
    <svg viewBox="0 0 100 100" className="h-[0.72em] w-[0.72em] shrink-0" fill="none" aria-hidden="true">
      <circle cx="50" cy="50" r="44" stroke="#e5a93d" strokeWidth="2" />
      <ellipse cx="50" cy="50" rx="44" ry="12" stroke="#e5a93d" strokeOpacity="0.45" />
      <ellipse cx="50" cy="26" rx="34" ry="8" stroke="#e5a93d" strokeOpacity="0.3" />
      <ellipse cx="50" cy="74" rx="34" ry="8" stroke="#e5a93d" strokeOpacity="0.3" />
      <ellipse className="gn-mer" cx="50" cy="50" rx="44" ry="44" stroke="#e5a93d" strokeOpacity="0.6" />
      <ellipse className="gn-mer" cx="50" cy="50" rx="44" ry="44" stroke="#e5a93d" strokeOpacity="0.6" style={{ animationDelay: "-3s" }} />
      <g className="gn-orbit">
        <circle cx="94" cy="50" r="3.5" fill="#e5a93d" />
      </g>
      <circle className="gn-dot" cx="82" cy="17" r="4" fill="#f0616d" />
    </svg>
  );
}

export default function NotFound() {
  return (
    <main className="relative flex min-h-screen flex-col overflow-hidden bg-bg text-fg">
      <style>{`
        @keyframes gn-mer{0%,100%{transform:scaleX(1)}50%{transform:scaleX(0.04)}}
        @keyframes gn-orbit{to{transform:rotate(360deg)}}
        @keyframes gn-dot{0%,100%{opacity:1}50%{opacity:.2}}
        @keyframes gn-rise{from{opacity:0;transform:translateY(16px)}to{opacity:1;transform:none}}
        .gn-mer{transform-box:fill-box;transform-origin:center;animation:gn-mer 6s ease-in-out infinite}
        .gn-orbit{transform-origin:50px 50px;animation:gn-orbit 8s linear infinite}
        .gn-dot{animation:gn-dot 1.2s ease-in-out infinite}
        .gn-rise{animation:gn-rise .7s ease-out both}
        @media (prefers-reduced-motion:reduce){.gn-mer,.gn-orbit,.gn-dot,.gn-rise{animation:none}}
      `}</style>

      <div aria-hidden className="pointer-events-none absolute inset-0">
        <div
          className="absolute inset-0"
          style={{ background: "radial-gradient(50% 50% at 50% 38%, rgba(229,169,61,0.12), transparent 70%)" }}
        />
        <div
          className="absolute inset-0 opacity-60"
          style={{
            backgroundImage:
              "linear-gradient(to right, rgba(49,58,73,0.35) 1px, transparent 1px), linear-gradient(to bottom, rgba(49,58,73,0.35) 1px, transparent 1px)",
            backgroundSize: "56px 56px",
            maskImage: "radial-gradient(ellipse at 50% 40%, #000 0%, transparent 70%)",
            WebkitMaskImage: "radial-gradient(ellipse at 50% 40%, #000 0%, transparent 70%)",
          }}
        />
      </div>

      <header className="relative z-10 px-6 py-6 sm:px-10">
        <Link href="/" aria-label="GuardNet home" className="inline-flex">
          <Logo size={28} />
        </Link>
      </header>

      <section className="relative z-10 flex flex-1 flex-col items-center justify-center px-6 pb-20 text-center">
        <div
          role="img"
          aria-label="404"
          className="gn-rise flex items-center justify-center text-[clamp(6rem,19vw,14rem)] font-semibold leading-none tracking-tighter"
        >
          <span style={OUTLINE}>4</span>
          <Globe />
          <span style={OUTLINE}>4</span>
        </div>

        <h1 className="gn-rise mt-8 text-3xl font-semibold tracking-tight sm:text-4xl" style={{ animationDelay: "0.1s" }}>
          This path leads nowhere.
        </h1>
        <p className="gn-rise mt-4 max-w-md text-base leading-relaxed text-muted" style={{ animationDelay: "0.2s" }}>
          The page you are looking for does not exist or has moved.
        </p>

        <div className="gn-rise mt-8 flex flex-wrap items-center justify-center gap-4" style={{ animationDelay: "0.3s" }}>
          <Link
            href="/"
            className="smooth rounded-full bg-brand px-8 py-4 text-sm font-semibold text-bg hover:bg-brand-strong"
          >
            Back to home
          </Link>
          <Link
            href="/login"
            className="smooth rounded-full border border-line-strong px-8 py-4 text-sm font-semibold text-fg hover:border-brand"
          >
            Sign in
          </Link>
        </div>

        <div className="gn-rise mt-14 w-full max-w-xl" style={{ animationDelay: "0.4s" }}>
          <NotFoundLog />
        </div>
      </section>
    </main>
  );
}
