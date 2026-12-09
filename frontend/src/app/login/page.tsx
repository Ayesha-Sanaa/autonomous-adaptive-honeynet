import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/api";
import Logo from "@/components/GuardLogo";
import ContainmentViz from "@/components/ContainmentViz";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Sign in" };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ activated?: string }>;
}) {
  if (await getCurrentUser()) redirect("/dashboard");
  const sp = await searchParams;

  return (
    <main className="relative grid min-h-screen overflow-hidden bg-bg lg:grid-cols-[1.1fr_1fr]">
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
          <p className="text-sm text-brand">Analyst console</p>
          <h1 className="mt-5 max-w-xl text-5xl font-semibold leading-[0.98] tracking-tighter xl:text-6xl">
            Every attack becomes intelligence.
          </h1>
          <p className="mt-6 max-w-md text-base leading-relaxed text-muted">
            Instrumented decoys running behind HAProxy, mapped live to MITRE ATT&amp;CK and adapted safely by a
            constrained policy model.
          </p>
          <div className="mt-10 max-w-lg">
            <ContainmentViz />
          </div>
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
            <h2 className="text-3xl font-semibold tracking-tight">Welcome back</h2>
            <p className="mt-2 text-sm leading-relaxed text-muted">
              Sign in with your analyst email or username to open the console.
            </p>

            {sp.activated === "1" && (
              <div
                role="status"
                className="mt-5 rounded-lg border border-ok/40 bg-ok/10 px-3 py-2.5 text-sm text-ok"
              >
                Account activated. Sign in with your new password.
              </div>
            )}

            <LoginForm />

            <p className="mt-8 border-t border-line pt-5 text-center text-xs leading-relaxed text-faint">
              Accounts are invite-only. Ask an administrator for a one-time onboarding link.
            </p>
          </div>

          <p className="mt-6 text-center text-sm text-muted">
            <Link href="/" className="smooth hover:text-fg">
              &larr; Back to home
            </Link>
          </p>
        </div>
      </section>
    </main>
  );
}
