import type { Metadata } from "next";
import Link from "next/link";
import Logo from "@/components/GuardLogo";
import AboutExplorer from "@/components/AboutExplorer";

export const metadata: Metadata = { title: "About" };

const HIGHLIGHTS = [
  {
    tag: "Containment",
    t: "Zero-egress isolation",
    d: "All decoy pods run inside a hardened Kubernetes (kind) namespace with strict NetworkPolicies blocking outbound lateral movement.",
  },
  {
    tag: "Adaptive policy",
    t: "ONNX-powered decisions",
    d: "A multi-seed PPO agent exported to ONNX Runtime dynamically adjusts deception responses while preserving deterministic safe fallbacks.",
  },
  {
    tag: "Threat intelligence",
    t: "Live ATT&CK mapping",
    d: "Normalized MongoDB telemetry and CRDT state replication feed directly into the SOC dashboard with real-time MITRE ATT&CK tagging.",
  },
];

export default function About() {
  return (
    <div className="relative min-h-screen overflow-hidden bg-bg text-fg">
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-[700px]">
        <div
          className="absolute inset-0"
          style={{ background: "radial-gradient(55% 60% at 85% 20%, rgba(229,169,61,0.10), transparent 70%)" }}
        />
      </div>

      <header className="fixed inset-x-0 top-4 z-40 px-4">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between rounded-full border border-line-strong bg-bg/70 pl-5 pr-2 backdrop-blur-xl">
          <Link href="/" aria-label="GuardNet home">
            <Logo size={26} />
          </Link>
          <nav className="hidden items-center gap-8 text-sm text-muted md:flex" aria-label="Primary">
            <Link href="/#how" className="smooth hover:text-fg">How it works</Link>
            <Link href="/#capabilities" className="smooth hover:text-fg">Capabilities</Link>
            <Link href="/#containment" className="smooth hover:text-fg">Containment</Link>
            <Link href="/#faq" className="smooth hover:text-fg">FAQ</Link>
            <Link href="/about" className="text-brand">About</Link>
          </nav>
          <Link
            href="/login"
            className="smooth rounded-full bg-brand px-5 py-2.5 text-sm font-semibold text-bg hover:bg-brand-strong"
          >
            Sign in
          </Link>
        </div>
      </header>

      <main className="relative z-10 px-6 pb-20 pt-32">
        <div className="mx-auto max-w-6xl">
          <AboutExplorer>
            <p className="text-sm text-brand">About GuardNet</p>
            <h1 className="mt-4 text-[clamp(2.4rem,4.6vw,4rem)] font-semibold leading-[1] tracking-tighter">
              A honeynet that adapts as attackers do.
            </h1>
            <p className="mt-6 max-w-xl text-base leading-relaxed text-muted sm:text-lg">
              GuardNet is an autonomous adaptive honeynet running inside a sealed Kubernetes cluster. Every connection
              enters through HAProxy, engages realistic decoys, shares state across services via CRDTs, adapts using a
              PPO policy on ONNX Runtime, and maps attacker behavior to MITRE ATT&amp;CK in real time.
            </p>
          </AboutExplorer>

          <div className="mt-20 grid gap-10 border-t border-line pt-12 md:grid-cols-3">
            {HIGHLIGHTS.map((h) => (
              <div key={h.t}>
                <p className="text-sm text-brand">{h.tag}</p>
                <h2 className="mt-2 text-xl font-semibold tracking-tight">{h.t}</h2>
                <p className="mt-3 text-sm leading-relaxed text-muted">{h.d}</p>
              </div>
            ))}
          </div>
        </div>
      </main>

      <footer className="relative z-10 border-t border-line">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-6 py-8">
          <Logo size={24} />
          <div className="flex items-center gap-6 text-sm text-muted">
            <Link href="/" className="smooth hover:text-fg">Home</Link>
            <Link href="/login" className="smooth hover:text-fg">Sign in</Link>
            <span className="text-xs text-faint">Invite-only access</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
