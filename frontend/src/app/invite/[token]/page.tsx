import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/api";
import Logo from "@/components/GuardLogo";
import { InviteForm } from "./invite-form";

export const metadata: Metadata = { title: "Activate account" };

const STEPS = [
  { t: "Invitation received", d: "An administrator invited you to the GuardNet console.", state: "done" },
  { t: "Set your password", d: "Choose a strong password to activate your analyst account.", state: "now" },
  { t: "Open the console", d: "Sign in and start reviewing live attacker activity.", state: "next" },
] as const;

export default async function InvitePage({ params }: { params: Promise<{ token: string }> }) {
  if (await getCurrentUser()) redirect("/dashboard");
  const { token } = await params;

  return (
    <main className="relative grid min-h-screen overflow-hidden bg-bg lg:grid-cols-[1fr_1.05fr]">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        <div
          className="absolute inset-0"
          style={{ background: "radial-gradient(60% 55% at 15% 15%, rgba(229,169,61,0.10), transparent 70%)" }}
        />
        <div
          className="absolute inset-0 opacity-60"
          style={{
            backgroundImage:
              "linear-gradient(to right, rgba(49,58,73,0.35) 1px, transparent 1px), linear-gradient(to bottom, rgba(49,58,73,0.35) 1px, transparent 1px)",
            backgroundSize: "56px 56px",
            maskImage: "radial-gradient(ellipse at 30% 30%, #000 0%, transparent 70%)",
            WebkitMaskImage: "radial-gradient(ellipse at 30% 30%, #000 0%, transparent 70%)",
          }}
        />
      </div>

      <section className="relative z-10 hidden flex-col justify-between p-12 lg:flex xl:p-16">
        <Link href="/" aria-label="GuardNet home" className="w-fit">
          <Logo size={30} />
        </Link>

        <div>
          <p className="text-sm text-brand">Analyst onboarding</p>
          <h1 className="mt-5 max-w-xl text-5xl font-semibold leading-[0.98] tracking-tighter xl:text-6xl">
            Welcome aboard.
          </h1>
          <p className="mt-6 max-w-md text-base leading-relaxed text-muted">
            You have been invited to review live attacker activity captured by GuardNet. One step stands between you
            and the console.
          </p>

          <ol className="mt-12 max-w-md space-y-0">
            {STEPS.map((s, i) => (
              <li key={s.t} className="relative flex gap-5 pb-9 last:pb-0">
                {i < STEPS.length - 1 && (
                  <span
                    aria-hidden
                    className={`absolute left-[15px] top-8 h-[calc(100%-2rem)] w-px ${
                      s.state === "done" ? "bg-brand/60" : "bg-line-strong"
                    }`}
                  />
                )}
                <span
                  className={`relative z-10 grid h-8 w-8 shrink-0 place-items-center rounded-full border font-mono text-xs ${
                    s.state === "done"
                      ? "border-brand bg-brand text-bg"
                      : s.state === "now"
                        ? "border-brand bg-bg text-brand shadow-[0_0_0_4px_rgba(229,169,61,0.15),0_0_22px_rgba(229,169,61,0.35)]"
                        : "border-line-strong bg-bg text-faint"
                  }`}
                >
                  {s.state === "done" ? "\u2713" : i + 1}
                </span>
                <div>
                  <p className={`text-base font-semibold tracking-tight ${s.state === "next" ? "text-muted" : "text-fg"}`}>
                    {s.t}
                  </p>
                  <p className="mt-1 text-sm leading-relaxed text-muted">{s.d}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>

        <p className="text-xs text-faint">Invite-only access &middot; UTC / PKT telemetry</p>
      </section>

      <section className="relative z-10 flex flex-col items-center justify-center px-6 py-12">
        <div className="w-full max-w-md">
          <div className="mb-8 lg:hidden">
            <Link href="/" aria-label="GuardNet home" className="w-fit">
              <Logo size={30} />
            </Link>
          </div>

          <div className="rounded-2xl border border-line-strong bg-surface/80 p-8 shadow-[0_30px_80px_-30px_rgba(0,0,0,0.8)] backdrop-blur sm:p-10">
            <h2 className="text-3xl font-semibold tracking-tight">Set your password</h2>
            <p className="mt-2 text-sm leading-relaxed text-muted">
              Choose a password of at least 12 characters to activate your invited analyst account.
            </p>
            <p className="mt-4 inline-flex items-center gap-2 rounded-full border border-line px-3 py-1.5 text-xs text-muted">
              <span className="h-1.5 w-1.5 rounded-full bg-brand" aria-hidden />
              This link works once and expires after 24 hours
            </p>

            <InviteForm token={decodeURIComponent(token)} />

            <p className="mt-8 border-t border-line pt-5 text-center text-xs text-muted">
              Already activated?{" "}
              <Link href="/login" className="font-medium text-brand underline decoration-brand/40 underline-offset-4">
                Sign in
              </Link>
            </p>
          </div>
        </div>
      </section>
    </main>
  );
}
