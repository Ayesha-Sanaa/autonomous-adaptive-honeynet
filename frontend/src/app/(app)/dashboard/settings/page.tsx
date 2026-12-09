import type { Metadata } from "next";
import { CheckCircle, WarningCircle } from "@phosphor-icons/react/dist/ssr";
import { api, getCurrentUser } from "@/lib/api";
import type { AuditRow, User } from "@/lib/types";
import { formatTime } from "@/lib/format";
import { getTz } from "@/lib/tz";
import { Empty, PageHeader, Panel } from "@/components/ui";
import { PasswordForm } from "./password-form";
import { UserInviteAndTable } from "./invite-panel";

export const metadata: Metadata = { title: "Settings" };

const DONE: Record<string, string> = {
  role: "Role updated.",
  disabled: "Account disabled and active sessions revoked.",
  enabled: "Account re-enabled.",
  removed: "Account removed and signed out everywhere.",
};

const CAN = {
  admin: [
    "Everything an analyst can do",
    "Invite analysts and admins via single-use 24h links",
    "Regenerate invite links, disable/enable, or delete accounts",
    "Inspect audit log of admin actions and delete reports",
  ],
  analyst: [
    "View all honeynet telemetry, campaigns, honeytokens, and operations",
    "Investigate attackers, session timelines, and CRDT shared state",
    "Author incident reports and export STIX 2.1 threat bundles",
    "Cannot invite/manage accounts or view the admin audit log",
  ],
};

export default async function SettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; error?: string }>;
}) {
  const me = await getCurrentUser();
  const tz = await getTz();
  const { ok, error } = await searchParams;
  const isAdmin = me?.role === "admin";

  const [users, audit] = isAdmin
    ? await Promise.all([api<User[]>("/users"), api<AuditRow[]>("/audit")])
    : [[] as User[], [] as AuditRow[]];

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <PageHeader
        title="Settings"
        subtitle={isAdmin ? "Your account, invite-only user management, and admin audit log." : "Your account and role permissions."}
      />

      {ok && DONE[ok] && (
        <div role="status" className="flex items-center gap-2 rounded-lg border border-ok/40 bg-ok/10 px-4 py-3 text-sm text-ok">
          <CheckCircle size={18} weight="fill" /> {DONE[ok]}
        </div>
      )}
      {error && (
        <div role="alert" className="flex items-center gap-2 rounded-lg border border-danger/40 bg-danger/10 px-4 py-3 text-sm text-danger">
          <WarningCircle size={18} /> Action failed: {error.slice(0, 140)}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-5">
        <Panel title="Your account" className="lg:col-span-2">
          <dl className="space-y-3 text-sm">
            <div className="flex justify-between gap-4">
              <dt className="text-muted">Identifier</dt>
              <dd className="font-mono text-fg">{me?.username}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-muted">Name</dt>
              <dd className="text-fg">{me?.name || me?.username}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-muted">Role</dt>
              <dd className="capitalize text-brand">{me?.role}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-muted">Session window</dt>
              <dd className="text-right text-muted">8h idle / 24h max, HTTP-only cookie</dd>
            </div>
          </dl>
        </Panel>
        <Panel title="Change password" className="lg:col-span-3">
          <PasswordForm />
        </Panel>
      </div>

      <Panel title="Role permissions" hint={`you are ${me?.role}`}>
        <div className="grid gap-6 sm:grid-cols-2">
          {(["admin", "analyst"] as const).map((role) => (
            <div key={role} className={`rounded-lg border p-4 ${me?.role === role ? "border-brand/50 bg-brand/5" : "border-line"}`}>
              <h3 className="text-sm font-semibold capitalize">
                {role}
                {me?.role === role && <span className="ml-2 text-xs font-normal text-brand">current</span>}
              </h3>
              <ul className="mt-3 space-y-1.5 text-sm text-muted">
                {CAN[role].map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </Panel>

      {isAdmin && (
        <>
          <UserInviteAndTable users={users} selfUsername={me?.username || ""} tz={tz} />

          <Panel title="Admin audit log" hint={`latest actions (${tz})`} flush>
            {audit.length === 0 ? (
              <Empty title="Nothing yet">Invites, account activations, role changes, disables, and removals appear here.</Empty>
            ) : (
              <ul className="divide-y divide-line text-sm">
                {audit.map((a, i) => (
                  <li key={i} className="flex flex-wrap items-baseline gap-x-3 gap-y-1 px-4 py-2.5">
                    <span className="w-36 shrink-0 font-mono text-xs tabular-nums text-faint">
                      {formatTime(a.time, tz, true)}
                    </span>
                    <span>
                      <span className="font-mono">{a.actor}</span>{" "}
                      <span className="text-muted">{a.action}</span>{" "}
                      <span className="font-mono">{a.target}</span>
                      {a.detail && <span className="text-faint"> ({a.detail})</span>}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </>
      )}
    </div>
  );
}
