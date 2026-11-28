import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/api";

const CAPABILITIES = [
  {
    index: "01",
    title: "Multi-protocol enterprise decoys",
    summary:
      "Consistent synthetic Alder Freight persona across SSH (jump01 & db01), Web Portal (web01), read-only FTP (ftp01), SMB file shares (nas01), isolated MariaDB inventory database, Telnet, and legacy SMB exploit capture.",
  },
  {
    index: "02",
    title: "Central gateway & strict containment",
    summary:
      "HAProxy throttles inbound floods on a single NodePort surface while Kubernetes NetworkPolicies deny outbound decoy egress.",
  },
  {
    index: "03",
    title: "Live MITRE ATT&CK & honeytoken attribution",
    summary:
      "Normalized events trigger canary credential detection, cross-host lateral movement alerts, campaign grouping, and STIX 2.1 bundles.",
  },
  {
    index: "04",
    title: "Constrained policy sidecar & CRDT sync",
    summary:
      "An ONNX PPO sidecar selects among four safe actions with automatic maintain fallback, while decoy sidecars merge seen IPs without a central coordinator.",
  },
];

const LIMITS = [
  "Simulated policy evaluation vs lab proof: the PPO agent was trained on a synthetic environment simulator where a fixed rule achieves similar scores; offline replay on captured lab sessions measures action selection, not causal deterrence.",
  "Recorded vs verified actuation: live adaptive actions write bounded flag files inside Cowrie only after actuation confirmation; other decoys run with static built-in file trees.",
  "Heuristic actor labels: bot-vs-human tags, skill tiers, and decision explanations come from deterministic threshold rules rather than explainability from neural weights.",
  "Cluster proxy addressing: NodePort and HAProxy forwarding present bridge/gateway RFC1918 source addresses unless PROXY protocol is enabled per service.",
  "Observational CRDT state: decoy sidecars synchronize observed attacker levels reliably across partitions without mutating firewall blocks on peer nodes.",
];

export default async function Home() {
  if (await getCurrentUser()) redirect("/dashboard");

  return (
    <div className="min-h-screen bg-bg text-fg">
      <header className="mx-auto flex max-w-6xl items-center justify-between gap-8 border-b border-line px-6 py-4">
        <Link href="/" className="text-lg font-semibold tracking-tight text-fg whitespace-nowrap shrink-0">
          GuardNet
        </Link>

        <nav className="hidden items-center gap-6 text-sm font-medium text-muted md:flex" aria-label="Primary">
          <a href="#capabilities" className="smooth hover:text-fg whitespace-nowrap shrink-0">Capabilities</a>
          <a href="#topology" className="smooth hover:text-fg whitespace-nowrap shrink-0">Decoy Topology</a>
          <a href="#limits" className="smooth hover:text-fg whitespace-nowrap shrink-0">Honest Limits</a>
          <Link href="/about" className="smooth hover:text-fg whitespace-nowrap shrink-0">About</Link>
        </nav>

        <div className="flex items-center gap-3 shrink-0">
          <Link
            href="/login"
            className="smooth rounded-md bg-brand px-4 py-2 text-xs font-semibold text-bg hover:bg-brand-strong whitespace-nowrap shrink-0"
          >
            Sign in
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 py-16 space-y-20">
        <section className="max-w-3xl space-y-6">
          <p className="font-mono text-xs text-muted">
            Isolated Kubernetes Honeynet · Alder Freight Lab Persona
          </p>
          <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl">
            Watch attacker tradecraft unfold inside instrumented enterprise decoys.
          </h1>
          <p className="max-w-2xl text-base leading-relaxed text-muted">
            GuardNet combines SSH jump hosts, web portals, FTP, SMB shares, and MariaDB under strict network containment. Telemetry normalizes into MITRE ATT&amp;CK, session campaigns, STIX 2.1 bundles, and live analyst reporting.
          </p>
          <div className="flex flex-wrap items-center gap-4 pt-2">
            <Link
              href="/login"
              className="smooth rounded-md bg-brand px-5 py-2.5 text-sm font-semibold text-bg hover:bg-brand-strong whitespace-nowrap"
            >
              Sign in to Console
            </Link>
            <Link
              href="/about"
              className="smooth text-sm text-muted underline decoration-line-strong underline-offset-4 hover:text-fg whitespace-nowrap"
            >
              Read Project Scope &amp; Limits
            </Link>
          </div>
          <p className="text-xs text-faint">
            Access is invite-only. Administrators issue single-use onboarding links from Settings.
          </p>
        </section>

        <section id="capabilities" className="grid gap-4 md:grid-cols-2">
          {CAPABILITIES.map((c) => (
            <div key={c.index} className="rounded-lg border border-line bg-surface p-6">
              <p className="font-mono text-xs text-brand">{c.index}</p>
              <h2 className="mt-2 text-base font-semibold text-fg">{c.title}</h2>
              <p className="mt-2 text-sm leading-relaxed text-muted">{c.summary}</p>
            </div>
          ))}
        </section>

        <section id="topology" className="rounded-lg border border-line bg-surface p-6">
          <div className="flex flex-col gap-1 border-b border-line pb-4 sm:flex-row sm:items-center sm:justify-between">
            <h2 className="text-base font-semibold">Simulated Lab Hosts &amp; Decoy Services</h2>
            <span className="font-mono text-xs text-faint">Single cluster · 127.0.0.1 isolated</span>
          </div>
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="border-t border-line pt-3">
              <div className="font-mono text-xs text-fg">jump01 · :2222</div>
              <div className="mt-1 text-xs text-muted">Cowrie interactive SSH + live breadcrumb hook</div>
            </div>
            <div className="border-t border-line pt-3">
              <div className="font-mono text-xs text-fg">web01 · :8080</div>
              <div className="mt-1 text-xs text-muted">Alder Freight staff portal credential trap</div>
            </div>
            <div className="border-t border-line pt-3">
              <div className="font-mono text-xs text-fg">ftp01 / nas01 · :2121 / :4445</div>
              <div className="mt-1 text-xs text-muted">Read-only partner FTP &amp; Finance SMB shares</div>
            </div>
            <div className="border-t border-line pt-3">
              <div className="font-mono text-xs text-fg">db01 · :2223 / :3306</div>
              <div className="mt-1 text-xs text-muted">Secondary SSH pivot target &amp; isolated MariaDB</div>
            </div>
          </div>
        </section>

        <section id="limits" className="rounded-lg border border-line bg-surface p-6">
          <h2 className="text-base font-semibold">Honest Technical Limits</h2>
          <p className="mt-1 text-sm text-muted">
            Every claim in GuardNet separates recorded telemetry from verified runtime guarantees:
          </p>
          <ul className="mt-4 list-disc space-y-2.5 pl-5 text-sm leading-relaxed text-muted">
            {LIMITS.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </section>
      </main>

      <footer className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 border-t border-line px-6 py-6 text-xs text-faint">
        <span>GuardNet · Autonomous Adaptive Honeynet Lab</span>
        <span>UTC / PKT telemetry · Invite-only access</span>
      </footer>
    </div>
  );
}