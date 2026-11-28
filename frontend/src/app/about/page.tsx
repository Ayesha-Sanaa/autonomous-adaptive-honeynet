import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "About" };

const LIMITS = [
  "The PPO policy was trained on a synthetic simulator where a deterministic baseline achieves similar scores; offline replay reports policy action preferences rather than causal deterrence.",
  "A live decoy action is treated as verified only when Cowrie's actuation log confirms the file change on disk; all other decoys expose fixed read-only decoys.",
  "Actor type labels, skill tiers, and top reasons beside each decision come from explicit threshold rules rather than neural weights.",
  "In a Kind cluster with HAProxy TCP forwarding, decoys record cluster bridge/proxy addresses unless PROXY protocol support is enabled per service.",
  "CRDT shared attacker state synchronizes observed threat levels peer-to-peer without automatically mutating firewall rules on peer pods.",
];

export default function About() {
  return (
    <main className="mx-auto max-w-3xl px-6 py-16">
      <Link href="/" className="text-xs text-muted hover:text-fg">&larr; Back to GuardNet</Link>
      <h1 className="mt-4 text-3xl font-semibold tracking-tight">About GuardNet</h1>
      <p className="mt-4 text-sm leading-relaxed text-muted">
        Autonomous Adaptive Honeynet (GuardNet) instruments SSH, web authentication, FTP, SMB shares, MariaDB, Telnet, and legacy exploit traps inside an isolated Kubernetes cluster. Traffic enters through HAProxy, normalizes into MongoDB and CRDT sidecars, maps to MITRE ATT&amp;CK, and surfaces in this dashboard.
      </p>
      <h2 className="mt-10 text-lg font-semibold">Honest technical limits</h2>
      <ul className="mt-3 list-disc space-y-2.5 pl-5 text-sm leading-relaxed text-muted">
        {LIMITS.map((l) => <li key={l}>{l}</li>)}
      </ul>
      <p className="mt-10 text-sm text-muted">
        Dashboard access is invite-only through a single-use administrator onboarding link.{" "}
        <Link href="/login" className="underline decoration-line-strong underline-offset-4 hover:text-fg">Sign in</Link>.
      </p>
    </main>
  );
}