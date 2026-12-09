"use client";

import Link from "next/link";
import dynamic from "next/dynamic";
import Reveal from "./Reveal";
import Logo from "./GuardLogo";
import GlowCard from "./GlowCard";
import SessionFeed from "./SessionFeed";
import ContainmentViz from "./ContainmentViz";

const Scene3D = dynamic(() => import("./Scene3D"), { ssr: false });

const TECH = [
  "Kubernetes",
  "HAProxy",
  "SSH",
  "HTTP",
  "FTP",
  "SMB",
  "MariaDB",
  "Telnet",
  "Network policies",
  "Honeytokens",
  "MITRE ATT&CK",
  "STIX 2.1",
  "ONNX",
  "CRDT sync",
];

const STAGES = [
  { t: "Probe", d: "A scan reaches the gateway and the very first connection is logged." },
  { t: "Break in", d: "Logins on the decoy services succeed on purpose. Credentials and commands are captured as they are typed." },
  { t: "Explore", d: "The attacker browses files and shares. Planted bait shows exactly what they are after." },
  { t: "Pivot", d: "Moves from one decoy to the next are flagged as lateral movement and tied to the same actor." },
  { t: "Report", d: "Sessions are grouped into campaigns and exported as STIX 2.1 bundles." },
];

const OFFSETS = ["lg:ml-0", "lg:ml-[8%]", "lg:ml-[16%]", "lg:ml-[24%]", "lg:ml-[32%]"];

const CAPS = [
  {
    k: "decoys",
    t: "Believable from every angle",
    d: "Remote access, a staff web portal, file transfer, shared drives and a database, all telling one consistent story.",
  },
  {
    k: "matrix",
    t: "Every move, mapped",
    d: "Events from every protocol share one schema and are labelled with MITRE ATT&CK techniques as they happen.",
  },
  {
    k: "token",
    t: "Bait that gives itself away",
    d: "Canary credentials and files reveal when, where and by whom stolen bait is used.",
  },
  {
    k: "dial",
    t: "Adaptive, within limits",
    d: "A policy model picks from four safe actions and falls back to a safe default whenever it is unsure.",
  },
];

const CONTAIN = [
  { t: "One door in.", d: "Every connection enters through a single gateway that throttles floods." },
  { t: "No way out.", d: "Outbound traffic from every decoy is denied by default." },
  { t: "Nothing real inside.", d: "Decoys hold only synthetic data, so there is nothing to steal." },
];

const FAQ = [
  {
    q: "What is a honeynet?",
    a: "A network of decoy systems that look real but hold no real data. Nobody has a legitimate reason to touch them, so every interaction is worth analysing.",
  },
  {
    q: "Does GuardNet block attackers?",
    a: "No. It observes and records. Its adaptive response only changes what an attacker sees, never what they can reach.",
  },
  {
    q: "Can an attacker reach real systems from a decoy?",
    a: "No. Decoys run in an isolated Kubernetes cluster behind a single gateway, and network policies deny all outbound traffic from them. They also hold only synthetic data.",
  },
  {
    q: "What does GuardNet record?",
    a: "Connection attempts, logins, commands and file access on every decoy. Events from all protocols are normalised into one schema and labelled with MITRE ATT&CK techniques.",
  },
  {
    q: "How are attackers attributed?",
    a: "Planted honeytokens show when bait is used elsewhere, cross-host movement links sessions together, and related sessions are grouped into campaigns. Labels such as bot or human are rule-based indicators, not proof of identity.",
  },
  {
    q: "Can I use the data in other tools?",
    a: "Yes. Campaigns can be exported as STIX 2.1 bundles, a standard format that threat intelligence platforms understand.",
  },
  {
    q: "Who can sign in?",
    a: "Access is by invitation only. Administrators issue single-use onboarding links from the console settings.",
  },
];

const FOOTER_COLS: { title: string; links?: { label: string; href: string }[]; items?: string[] }[] = [
  {
    title: "Product",
    links: [
      { label: "The lure", href: "#lure" },
      { label: "How it works", href: "#how" },
      { label: "Capabilities", href: "#capabilities" },
      { label: "Containment", href: "#containment" },
      { label: "FAQ", href: "#faq" },
    ],
  },
  {
    title: "Access",
    links: [
      { label: "Sign in", href: "/login" },
      { label: "About the project", href: "/about" },
    ],
  },
  { title: "Built on", items: ["Kubernetes", "HAProxy", "MITRE ATT&CK", "STIX 2.1"] },
];

const H2 = "text-[clamp(2.4rem,5.4vw,5rem)] font-semibold leading-[0.98] tracking-tighter";
const LABEL = "text-sm text-brand";
const YEAR = new Date().getFullYear();

function Glyph({ k }: { k: string }) {
  const c = "#e5a93d";
  const m = "#313a49";
  const common = { width: 40, height: 40, viewBox: "0 0 40 40", fill: "none", "aria-hidden": true } as const;
  if (k === "decoys")
    return (
      <svg {...common}>
        <rect x="4" y="6" width="32" height="8" rx="3" stroke={c} strokeWidth="1.5" />
        <rect x="4" y="16" width="32" height="8" rx="3" stroke={m} strokeWidth="1.5" />
        <rect x="4" y="26" width="32" height="8" rx="3" stroke={m} strokeWidth="1.5" />
        <circle cx="10" cy="10" r="1.6" fill={c} />
      </svg>
    );
  if (k === "matrix")
    return (
      <svg {...common}>
        {[0, 1, 2].flatMap((r) =>
          [0, 1, 2].map((q) => {
            const hot = (r === 0 && q === 1) || (r === 1 && q === 1) || (r === 2 && q === 2);
            return (
              <rect
                key={`${r}${q}`}
                x={5 + q * 11}
                y={5 + r * 11}
                width="8"
                height="8"
                rx="1.5"
                fill={hot ? c : "none"}
                stroke={hot ? c : m}
                strokeWidth="1.5"
              />
            );
          }),
        )}
      </svg>
    );
  if (k === "token")
    return (
      <svg {...common}>
        <circle cx="20" cy="20" r="17" stroke={m} strokeWidth="1.5" strokeDasharray="3 3" />
        <circle cx="20" cy="20" r="10" stroke={c} strokeWidth="1.5" />
        <circle cx="20" cy="20" r="3" fill={c} />
      </svg>
    );
  return (
    <svg {...common}>
      <circle cx="20" cy="20" r="15" stroke={m} strokeWidth="1.5" />
      <path d="M20 20 L29 11" stroke={c} strokeWidth="2" strokeLinecap="round" />
      <circle cx="20" cy="20" r="2.5" fill={c} />
    </svg>
  );
}

function FakePortal() {
  return (
    <div className="relative rounded-2xl border border-line bg-surface p-2 shadow-[0_30px_80px_-30px_rgba(0,0,0,0.8)]">
      <div className="flex items-center gap-1.5 px-3 py-2">
        <span className="h-2.5 w-2.5 rounded-full bg-line-strong" />
        <span className="h-2.5 w-2.5 rounded-full bg-line-strong" />
        <span className="h-2.5 w-2.5 rounded-full bg-line-strong" />
        <span className="ml-3 flex-1 rounded-md bg-bg px-3 py-1 text-xs text-faint">portal.alderfreight.example</span>
      </div>
      <div className="rounded-xl bg-bg p-8">
        <p className="text-sm font-semibold tracking-tight">Alder Freight</p>
        <p className="mt-1 text-xs text-muted">Staff portal</p>
        <div className="mt-6 space-y-3">
          <div className="rounded-md border border-line-strong px-3 py-2.5 text-sm text-faint">Username</div>
          <div className="rounded-md border border-line-strong px-3 py-2.5 text-sm text-faint">Password</div>
          <div className="rounded-md bg-brand px-3 py-2.5 text-center text-sm font-semibold text-bg">Sign in</div>
        </div>
      </div>
      <span className="absolute -right-3 -top-3 rounded-full border border-brand/50 bg-bg px-3 py-1 text-xs font-medium text-brand">
        Decoy
      </span>
    </div>
  );
}

export default function LandingClient() {
  return (
    <div className="relative min-h-screen bg-bg text-fg">
      <style>{`@keyframes gn-marquee{to{transform:translateX(-50%)}}@media (prefers-reduced-motion:reduce){.gn-m{animation:none!important}}@media (prefers-reduced-motion:no-preference){html{scroll-behavior:smooth}}`}</style>

      <header className="fixed inset-x-0 top-4 z-40 px-4">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between rounded-full border border-line-strong bg-bg/70 pl-5 pr-2 backdrop-blur-xl">
          <Link href="/" aria-label="GuardNet home">
            <Logo size={26} />
          </Link>
          <nav className="hidden items-center gap-8 text-sm text-muted md:flex" aria-label="Primary">
            <a href="#how" className="smooth hover:text-fg">How it works</a>
            <a href="#capabilities" className="smooth hover:text-fg">Capabilities</a>
            <a href="#containment" className="smooth hover:text-fg">Containment</a>
            <a href="#faq" className="smooth hover:text-fg">FAQ</a>
            <Link href="/about" className="smooth hover:text-fg">About</Link>
          </nav>
          <Link
            href="/login"
            className="smooth rounded-full bg-brand px-5 py-2.5 text-sm font-semibold text-bg hover:bg-brand-strong"
          >
            Sign in
          </Link>
        </div>
      </header>

      <main className="relative z-10">
        <section className="relative flex min-h-screen items-center px-6 pb-32 pt-24">
          <Scene3D />
          <div className="pointer-events-none absolute inset-0 z-[1] bg-bg/50 lg:hidden" />
          <div className="relative z-10 mx-auto w-full max-w-7xl">
            <div className="lg:max-w-[58%]">
              <h1 className="text-[clamp(2.8rem,6.6vw,6.4rem)] font-semibold uppercase leading-[0.9] tracking-tighter">
                Every attack
                <br />
                <span style={{ WebkitTextStroke: "1.5px var(--color-brand)", color: "transparent" }}>
                  becomes intelligence.
                </span>
              </h1>
              <p className="mt-8 max-w-xl text-base leading-relaxed text-muted sm:text-lg">
                GuardNet runs realistic decoy systems in a sealed environment, records every move an attacker makes, and
                maps it to MITRE ATT&amp;CK in real time.
              </p>
              <Link
                href="/login"
                className="smooth mt-10 inline-block rounded-full bg-brand px-8 py-4 text-sm font-semibold text-bg hover:bg-brand-strong"
              >
                Open dashboard
              </Link>
            </div>
          </div>

          <div className="absolute inset-x-0 bottom-8 z-10">
            <div className="px-6">
              <p className="mx-auto max-w-7xl text-xs text-faint">Built on</p>
            </div>
            <div className="mt-3 overflow-hidden [mask-image:linear-gradient(to_right,transparent,#000_8%,#000_92%,transparent)]">
              <div className="gn-m flex w-max" style={{ animation: "gn-marquee 50s linear infinite" }}>
                {[...TECH, ...TECH, ...TECH, ...TECH].map((x, i) => (
                  <span
                    key={i}
                    className="mr-2 whitespace-nowrap rounded-full border border-line bg-bg/70 px-3.5 py-1.5 text-xs text-muted backdrop-blur-sm"
                  >
                    {x}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </section>

        <section id="lure" className="scroll-mt-10 px-6 py-36">
          <div className="mx-auto grid max-w-7xl items-center gap-16 lg:grid-cols-2">
            <Reveal>
              <p className={LABEL}>The lure</p>
              <h2 className={`${H2} mt-5`}>A company that does not exist.</h2>
              <p className="mt-8 max-w-xl text-lg leading-relaxed text-muted">
                To an attacker it looks like an easy win: a working company with open doors and tempting files. In
                reality, every door is a sensor and every file is bait.
              </p>
            </Reveal>
            <Reveal delay={120} className="hidden lg:block">
              <FakePortal />
            </Reveal>
          </div>
        </section>

        <section id="how" className="scroll-mt-10 px-6 py-28">
          <div className="mx-auto max-w-7xl">
            <Reveal>
              <p className={LABEL}>How it works</p>
              <h2 className={`${H2} mt-5 lg:max-w-[58%]`}>From first probe to final report.</h2>
            </Reveal>
            <div className="relative mt-16">
              <div className="space-y-4">
                {STAGES.map((s, i) => (
                  <Reveal key={s.t} delay={i * 60} className={OFFSETS[i]}>
                    <GlowCard className="lg:max-w-[46%]">
                      <div className="flex items-start gap-6 p-6">
                        <span
                          className="text-5xl font-semibold leading-none text-transparent"
                          style={{ WebkitTextStroke: "1px var(--color-brand)" }}
                        >
                          {i + 1}
                        </span>
                        <div>
                          <h3 className="text-xl font-semibold tracking-tight">{s.t}</h3>
                          <p className="mt-2 text-sm leading-relaxed text-muted">{s.d}</p>
                        </div>
                      </div>
                    </GlowCard>
                  </Reveal>
                ))}
              </div>
              <div className="pointer-events-none absolute inset-y-0 right-0 hidden w-[33%] lg:block">
                <div className="pointer-events-auto sticky top-28">
                  <SessionFeed />
                </div>
              </div>
            </div>
          </div>
        </section>

        <section id="capabilities" className="scroll-mt-10 px-6 py-28">
          <div className="mx-auto max-w-7xl">
            <Reveal>
              <p className={LABEL}>Capabilities</p>
              <h2 className={`${H2} mt-5 lg:max-w-[58%]`}>Built to be believed.</h2>
            </Reveal>
            <div className="mt-16 grid gap-4 md:grid-cols-2">
              {CAPS.map((c, i) => (
                <Reveal key={c.t} delay={i * 70} className="h-full">
                  <GlowCard className="h-full">
                    <div className="p-8">
                      <Glyph k={c.k} />
                      <h3 className="mt-6 text-xl font-semibold tracking-tight">{c.t}</h3>
                      <p className="mt-3 max-w-md text-sm leading-relaxed text-muted">{c.d}</p>
                    </div>
                  </GlowCard>
                </Reveal>
              ))}
            </div>
          </div>
        </section>

        <section id="containment" className="scroll-mt-10 px-6 py-28">
          <div className="mx-auto grid max-w-7xl items-center gap-16 lg:grid-cols-2">
            <div>
              <Reveal>
                <p className={LABEL}>Containment</p>
                <h2 className={`${H2} mt-5`}>Nothing leaves.</h2>
              </Reveal>
              <div className="mt-14 grid gap-10">
                {CONTAIN.map((c, i) => (
                  <Reveal key={c.t} delay={i * 80}>
                    <div className="border-l-2 border-brand pl-6">
                      <h3 className="text-2xl font-semibold tracking-tight sm:text-3xl">{c.t}</h3>
                      <p className="mt-2 max-w-md text-sm leading-relaxed text-muted">{c.d}</p>
                    </div>
                  </Reveal>
                ))}
              </div>
            </div>
            <Reveal delay={120}>
              <ContainmentViz />
            </Reveal>
          </div>
        </section>

        <section id="faq" className="scroll-mt-10 px-6 py-28">
          <div className="mx-auto max-w-7xl">
            <Reveal>
              <p className={LABEL}>FAQ</p>
              <h2 className={`${H2} mt-5`}>Questions, answered.</h2>
            </Reveal>
            <div className="mt-14 grid gap-10 lg:grid-cols-[1.7fr_1fr]">
              <div className="divide-y divide-line border-y border-line">
                {FAQ.map((f) => (
                  <details key={f.q} className="group py-6">
                    <summary className="flex cursor-pointer list-none items-center justify-between gap-6 text-lg font-medium [&::-webkit-details-marker]:hidden">
                      {f.q}
                      <span className="smooth text-2xl text-brand group-open:rotate-45" aria-hidden>
                        +
                      </span>
                    </summary>
                    <p className="mt-3 max-w-xl text-sm leading-relaxed text-muted">{f.a}</p>
                  </details>
                ))}
              </div>
              <div className="hidden lg:block">
                <div className="sticky top-28">
                  <GlowCard>
                    <div className="p-8">
                      <h3 className="text-xl font-semibold tracking-tight">Want the full picture?</h3>
                      <p className="mt-3 text-sm leading-relaxed text-muted">
                        The About page covers the project scope, the architecture and the documented limits.
                      </p>
                      <Link
                        href="/about"
                        className="smooth mt-6 inline-block text-sm font-medium text-brand hover:text-brand-strong"
                      >
                        Read the project scope
                      </Link>
                    </div>
                  </GlowCard>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="relative overflow-hidden px-6 pb-32 pt-24">
          <div className="pointer-events-none absolute right-[8%] top-1/2 hidden -translate-y-1/2 opacity-[0.14] lg:block">
            <Logo size={340} text={false} />
          </div>
          <div className="relative mx-auto max-w-7xl">
            <Reveal>
              <div className="lg:max-w-[58%]">
                <h2 className="text-[clamp(2.8rem,7vw,6.5rem)] font-semibold uppercase leading-[0.9] tracking-tighter">
                  See what they do next.
                </h2>
                <p className="mt-6 max-w-md text-base text-muted">
                  Access is by invitation. Ask your administrator for an onboarding link.
                </p>
                <Link
                  href="/login"
                  className="smooth mt-8 inline-block rounded-full bg-brand px-8 py-4 text-sm font-semibold text-bg hover:bg-brand-strong"
                >
                  Open dashboard
                </Link>
              </div>
            </Reveal>
          </div>
        </section>
      </main>

      <footer className="relative z-10 border-t border-line bg-bg">
        <div className="mx-auto grid max-w-7xl gap-12 px-6 py-16 md:grid-cols-[1.6fr_1fr_1fr_1fr]">
          <div>
            <Logo size={28} />
            <p className="mt-4 max-w-xs text-sm leading-relaxed text-muted">
              Autonomous adaptive honeynet. Realistic decoys, sealed containment and attacker intelligence in one console.
            </p>
            <p className="mt-5 inline-flex items-center gap-2 rounded-full border border-line px-3 py-1.5 text-xs text-muted">
              <span className="h-1.5 w-1.5 rounded-full bg-brand" aria-hidden />
              Invite-only access
            </p>
          </div>
          {FOOTER_COLS.map((col) => (
            <div key={col.title}>
              <p className="text-sm font-medium">{col.title}</p>
              <ul className="mt-4 space-y-3 text-sm text-muted">
                {col.links?.map((l) => (
                  <li key={l.label}>
                    {l.href.startsWith("#") ? (
                      <a href={l.href} className="smooth hover:text-fg">{l.label}</a>
                    ) : (
                      <Link href={l.href} className="smooth hover:text-fg">{l.label}</Link>
                    )}
                  </li>
                ))}
                {col.items?.map((x) => (
                  <li key={x}>{x}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <div className="border-t border-line">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-6 py-5 text-xs text-faint">
            <span>&copy; {YEAR} GuardNet &middot; Autonomous Adaptive Honeynet</span>
            <span>UTC / PKT telemetry &middot; Invite-only access</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
