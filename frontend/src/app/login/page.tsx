import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/api";
import { LogoMark } from "@/components/logo";
import { LoginForm } from "./login-form";
import { HexField } from "./hex-field";
import "./login.css";

export const metadata: Metadata = { title: "Sign in" };

const SERVICES = [
  { name: "cowrie", what: "SSH jump01 & db01", color: "#2dd4bf" },
  { name: "web-portal", what: "Alder Freight login", color: "#a3e635" },
  { name: "ftp01 / nas01", what: "FTP & SMB file shares", color: "#fbbf24" },
  { name: "mariadb / legacy", what: "Inventory DB & Telnet", color: "#34d399" },
];

function LoginBrand({ tagline = false }: { tagline?: boolean }) {
  return (
    <div className="flex items-center gap-3">
      <LogoMark size={32} />
      <span className="text-lg font-semibold">Guardnet</span>
      {tagline && (
        <>
          <span className="h-4 w-px bg-line-strong" />
          <span className="text-sm text-muted">Autonomous Adaptive Honeynet</span>
        </>
      )}
    </div>
  );
}

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ activated?: string }>;
}) {
  if (await getCurrentUser()) redirect("/dashboard");
  const sp = await searchParams;

  return (
    <main className="relative grid min-h-screen overflow-hidden lg:grid-cols-2">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        <HexField />
        <div
          className="absolute inset-0"
          style={{ background: "linear-gradient(to right, rgba(17,21,28,0.45), rgba(17,21,28,0.85))" }}
        />
      </div>

      <section className="relative z-10 hidden flex-col p-12 lg:flex">
        <div className="relative flex items-center justify-between">
          <LoginBrand tagline />
          <Link href="/" className="text-xs text-muted hover:text-fg whitespace-nowrap shrink-0">
            Architecture
          </Link>
        </div>

        <div className="relative mt-16 max-w-xl">
          <h1 className="text-5xl font-semibold leading-tight tracking-tight xl:text-6xl">
            Let them in. Watch everything.
          </h1>
          <p className="mt-4 max-w-md text-base text-muted">
            Instrumented decoys running behind HAProxy, mapped live to MITRE ATT&amp;CK and adapted safely by a constrained policy sidecar.
          </p>
        </div>

        <ul className="relative mt-auto grid grid-cols-2 gap-6 xl:grid-cols-4">
          {SERVICES.map((s) => (
            <li key={s.name} className="border-t border-line pt-3 text-xs">
              <p className="font-mono font-medium" style={{ color: s.color }}>
                {s.name}
              </p>
              <p className="mt-1 text-muted">{s.what}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="relative z-10 flex items-center justify-center px-6 py-12">
        <div className="w-full max-w-sm rounded-xl border border-line bg-surface p-8">
          <div className="mb-8 lg:hidden"><LoginBrand /></div>
          <h2 className="text-2xl font-semibold">Sign in</h2>
          <p className="mt-2 text-sm text-muted">Use your analyst email or username to open the telemetry console.</p>

          {sp.activated === "1" && (
            <div role="status" className="mt-4 rounded-md border border-ok/40 bg-ok/10 px-3 py-2.5 text-sm text-ok">
              Account activated. Sign in with your new password.
            </div>
          )}

          <LoginForm />

          <p className="mt-6 border-t border-line pt-4 text-center text-xs text-faint">
            Accounts are invite-only. Ask an administrator for a one-time onboarding link.
          </p>
        </div>
      </section>
    </main>
  );
}
