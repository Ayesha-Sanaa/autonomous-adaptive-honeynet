"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  SquaresFour,
  Pulse,
  Crosshair,
  TerminalWindow,
  Target,
  HardDrives,
  GearSix,
  Sparkle,
  ShareNetwork,
  FileText,
  Gauge,
  SignOut,
  Key,
  Graph,
} from "@phosphor-icons/react";
import { Brand } from "./logo";
import { TzToggle } from "./tz-toggle";
import { logout } from "@/app/actions";
import type { TzMode } from "@/lib/format";
import type { User } from "@/lib/types";

type Item = { href: string; label: string; icon: typeof SquaresFour };

const GROUPS: { title: string; items: Item[] }[] = [
  {
    title: "Monitor",
    items: [
      { href: "/dashboard", label: "Overview", icon: SquaresFour },
      { href: "/dashboard/events", label: "Events", icon: Pulse },
      { href: "/dashboard/attackers", label: "Attackers", icon: Crosshair },
      { href: "/dashboard/sessions", label: "Sessions", icon: TerminalWindow },
      { href: "/dashboard/campaigns", label: "Campaigns", icon: Graph },
    ],
  },
  {
    title: "Intelligence",
    items: [
      { href: "/dashboard/honeytokens", label: "Honeytokens", icon: Key },
      { href: "/dashboard/mitre", label: "MITRE ATT&CK", icon: Target },
      { href: "/dashboard/reports", label: "Reports", icon: FileText },
    ],
  },
  {
    title: "Platform",
    items: [
      { href: "/dashboard/decoys", label: "Decoys", icon: HardDrives },
      { href: "/dashboard/adaptive", label: "Adaptive Engine", icon: Sparkle },
      { href: "/dashboard/crdt", label: "Shared State", icon: ShareNetwork },
      { href: "/dashboard/ops", label: "Operations", icon: Gauge },
    ],
  },
];
const SETTINGS: Item = { href: "/dashboard/settings", label: "Settings", icon: GearSix };

function isActive(pathname: string, href: string) {
  return href === "/dashboard" ? pathname === href : pathname.startsWith(href);
}

function NavLink({ item, active }: { item: Item; active: boolean }) {
  const Icon = item.icon;
  return (
    <Link
      href={item.href}
      title={item.label}
      aria-current={active ? "page" : undefined}
      className={`smooth relative flex items-center gap-3 rounded-lg px-3 py-1.5 text-sm font-medium max-lg:justify-center ${
        active ? "bg-brand/10 text-fg" : "text-muted hover:bg-surface-2 hover:text-fg"
      }`}
    >
      {active && (
        <span
          aria-hidden
          className="absolute left-0 top-1/2 h-5 w-0.5 -translate-y-1/2 rounded-full bg-brand shadow-[0_0_10px_rgba(229,169,61,0.8)]"
        />
      )}
      <Icon size={18} weight={active ? "fill" : "regular"} className={`shrink-0 ${active ? "text-brand" : ""}`} />
      <span className="truncate max-lg:hidden">{item.label}</span>
    </Link>
  );
}

export function Sidebar({ user, tz }: { user: User; tz: TzMode }) {
  const pathname = usePathname();
  const initial = (user.name || user.username || "A")[0];
  const isAdmin = user.role === "admin";

  return (
    <aside className="sticky top-0 flex h-screen w-60 shrink-0 flex-col border-r border-line bg-surface p-3 max-lg:w-16">
      <div className="px-2 pt-1 max-lg:flex max-lg:justify-center">
        <span className="max-lg:hidden"><Brand /></span>
        <span className="hidden max-lg:block"><Brand compact /></span>
      </div>

      <nav className="mt-4 flex-1 overflow-y-auto" aria-label="Main">
        {GROUPS.map((g, gi) => (
          <div key={g.title} className={gi === 0 ? "" : "mt-4 max-lg:mt-3 max-lg:border-t max-lg:border-line max-lg:pt-3"}>
            <p className="mb-1 px-3 text-xs font-medium text-faint max-lg:hidden">{g.title}</p>
            <div className="space-y-0.5">
              {g.items.map((item) => (
                <NavLink key={item.href} item={item} active={isActive(pathname, item.href)} />
              ))}
            </div>
          </div>
        ))}
      </nav>

      <div className="mb-2 mt-3 flex items-center justify-between px-3 max-lg:hidden">
        <span className="text-xs text-faint">Timezone</span>
        <TzToggle tz={tz} />
      </div>

      <div className="mb-3">
        <NavLink item={SETTINGS} active={isActive(pathname, SETTINGS.href)} />
      </div>

      <div className="border-t border-line pt-3">
        <div className="flex items-center gap-3 rounded-xl border border-line bg-bg/40 p-2.5 max-lg:justify-center max-lg:border-0 max-lg:bg-transparent max-lg:p-0">
          <div className="grid size-9 shrink-0 place-items-center rounded-full bg-brand/15 text-sm font-semibold uppercase text-brand ring-1 ring-brand/30">
            {initial}
          </div>
          <div className="min-w-0 max-lg:hidden">
            <div className="truncate text-sm font-medium">{user.name || user.username}</div>
            <span
              className={`mt-0.5 inline-block rounded-full px-2 py-0.5 text-[11px] font-medium capitalize ${
                isAdmin ? "bg-brand/15 text-brand" : "bg-surface-2 text-muted"
              }`}
            >
              {user.role}
            </span>
          </div>
        </div>
        <form action={logout} className="mt-2">
          <button
            type="submit"
            title="Sign out"
            className="smooth flex w-full items-center gap-3 rounded-lg px-3 py-1.5 text-sm text-muted hover:bg-surface-2 hover:text-fg max-lg:justify-center"
          >
            <SignOut size={18} className="shrink-0" />
            <span className="max-lg:hidden">Sign out</span>
          </button>
        </form>
      </div>
    </aside>
  );
}
