"use client";

import { useActionState, useState, useTransition } from "react";
import { CheckCircle, Copy, LinkSimple, WarningCircle } from "@phosphor-icons/react";
import { formatTime, relativeTime, type TzMode } from "@/lib/format";
import type { User } from "@/lib/types";
import { ConfirmSubmit } from "@/components/confirm-submit";
import {
  changeRole,
  createInviteAction,
  regenerateInviteDirect,
  removeUser,
  toggleDisableUser,
  type InviteIssueResult,
} from "./actions";

const emptyInvite: InviteIssueResult = { ok: false, error: null, token: null, email: null, expiresAt: null };
const field = "smooth h-9 w-full rounded-md border border-line-strong bg-bg px-3 text-sm text-fg outline-none focus:border-brand";
const selectCls = "smooth h-8 rounded-md border border-line-strong bg-bg px-2 text-xs text-fg outline-none focus:border-brand";
const smallBtn = "smooth h-8 rounded-md border border-line-strong bg-surface-2 px-3 text-xs font-medium text-fg hover:bg-line whitespace-nowrap";

export function UserInviteAndTable({
  users,
  selfUsername,
  tz,
}: {
  users: User[];
  selfUsername: string;
  tz: TzMode;
}) {
  const [inviteState, inviteFormAction] = useActionState(createInviteAction, emptyInvite);
  const [issued, setIssued] = useState<InviteIssueResult | null>(null);
  const [copied, setCopied] = useState(false);
  const [pendingRegen, startRegen] = useTransition();

  const activeIssue = issued?.token ? issued : inviteState.token ? inviteState : null;
  const inviteUrl =
    activeIssue?.token && typeof window !== "undefined"
      ? `${window.location.origin}/invite/${encodeURIComponent(activeIssue.token)}`
      : activeIssue?.token
        ? `/invite/${encodeURIComponent(activeIssue.token)}`
        : null;

  const copyLink = async () => {
    if (!inviteUrl) return;
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* user can manually select the input text */
    }
  };

  const handleRegen = (username: string) => {
    startRegen(async () => {
      const res = await regenerateInviteDirect(username);
      setIssued(res);
      setCopied(false);
    });
  };

  const now = Date.now();

  return (
    <div className="space-y-6">
      <div className="rounded-lg border border-line bg-surface p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3">
          <h2 className="text-sm font-semibold">Invite analyst or admin</h2>
          <span className="text-xs text-faint">One-time 24h link · shown once</span>
        </div>

        <form
          action={(fd) => {
            setIssued(null);
            setCopied(false);
            return inviteFormAction(fd);
          }}
          className="mt-4 grid gap-4 sm:grid-cols-4 sm:items-end"
        >
          <div className="space-y-1">
            <label htmlFor="inv-name" className="text-xs font-medium text-muted">Full name</label>
            <input id="inv-name" name="name" required placeholder="Ayesha Khan" className={field} />
          </div>
          <div className="space-y-1">
            <label htmlFor="inv-email" className="text-xs font-medium text-muted">Email address</label>
            <input id="inv-email" name="email" type="email" required placeholder="ayesha@alderfreight.lab" className={field} />
          </div>
          <div className="space-y-1">
            <label htmlFor="inv-role" className="text-xs font-medium text-muted">Role</label>
            <select id="inv-role" name="role" defaultValue="analyst" className={field}>
              <option value="analyst">Analyst</option>
              <option value="admin">Admin</option>
            </select>
          </div>
          <button
            type="submit"
            className="smooth h-9 rounded-md bg-brand px-4 text-xs font-semibold text-bg hover:bg-brand-strong whitespace-nowrap"
          >
            Create invite link
          </button>
        </form>

        {(inviteState.error || issued?.error) && (
          <div role="alert" className="mt-4 flex items-center gap-2 rounded-md border border-danger/40 bg-danger/10 px-3 py-2 text-xs text-danger">
            <WarningCircle size={15} />
            <span>{issued?.error || inviteState.error}</span>
          </div>
        )}

        {inviteUrl && (
          <div role="status" className="mt-4 rounded-md border border-brand/40 bg-brand/10 p-4 space-y-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-brand">
              <CheckCircle size={16} weight="fill" />
              <span>One-time onboarding link for {activeIssue?.email} (copy now — shown once only)</span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                readOnly
                value={inviteUrl}
                onFocus={(e) => e.currentTarget.select()}
                className="flex-1 min-w-[220px] rounded border border-line-strong bg-bg px-3 py-1.5 font-mono text-xs text-fg"
              />
              <button type="button" onClick={copyLink} className={smallBtn}>
                <span className="inline-flex items-center gap-1.5">
                  <Copy size={14} /> {copied ? "Copied" : "Copy link"}
                </span>
              </button>
            </div>
            <p className="text-xs text-muted">
              Send this link directly to the user. It expires in 24 hours and stops working immediately after password setup or regeneration.
            </p>
          </div>
        )}
      </div>

      <section className="overflow-hidden rounded-lg border border-line bg-surface">
        <div className="flex items-center justify-between border-b border-line px-4 py-3">
          <h2 className="text-sm font-semibold">Accounts ({users.length})</h2>
          <span className="text-xs text-faint">Invite status &amp; role enforcement</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[780px] text-left text-sm">
            <thead className="border-b border-line text-xs text-faint">
              <tr>
                <th className="px-4 py-2 font-normal">User</th>
                <th className="px-4 py-2 font-normal">Status</th>
                <th className="px-4 py-2 font-normal">Role</th>
                <th className="px-4 py-2 font-normal">Created ({tz})</th>
                <th className="px-4 py-2 font-normal">Last sign-in</th>
                <th className="px-4 py-2 text-right font-normal">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {users.map((u) => {
                const self = u.username === selfUsername;
                const status = u.status || (u.disabled ? "disabled" : "active");
                return (
                  <tr key={u.username} className="smooth hover:bg-surface-2">
                    <td className="px-4 py-3">
                      <div className="font-medium text-fg">
                        {u.name || u.username}
                        {self && <span className="ml-2 text-xs text-brand">you</span>}
                      </div>
                      <div className="font-mono text-xs text-muted">{u.email || u.username}</div>
                    </td>
                    <td className="px-4 py-3 text-xs">
                      <span
                        className={
                          status === "active"
                            ? "text-ok font-medium"
                            : status === "invited"
                              ? "text-brand font-medium"
                              : "text-danger font-medium"
                        }
                      >
                        {status}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      {self ? (
                        <span className="capitalize text-muted">{u.role}</span>
                      ) : (
                        <form action={changeRole} className="flex items-center gap-2">
                          <input type="hidden" name="username" value={u.username} />
                          <select name="role" defaultValue={u.role} className={selectCls} aria-label={`Role for ${u.username}`}>
                            <option value="analyst">Analyst</option>
                            <option value="admin">Admin</option>
                          </select>
                          <button type="submit" className={smallBtn}>Save</button>
                        </form>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 font-mono text-xs tabular-nums text-muted">
                      {u.created_at ? formatTime(u.created_at, tz) : "-"}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-xs text-muted">
                      {u.last_login ? relativeTime(u.last_login, now) : status === "invited" ? "pending setup" : "never"}
                    </td>
                    <td className="px-4 py-3">
                      {!self && (
                        <div className="flex items-center justify-end gap-2">
                          {!u.disabled && (
                            <button
                              type="button"
                              disabled={pendingRegen}
                              onClick={() => handleRegen(u.username)}
                              className={smallBtn}
                              title="Invalidate old link and generate a new 24h invite link"
                            >
                              <span className="inline-flex items-center gap-1">
                                <LinkSimple size={13} /> New link
                              </span>
                            </button>
                          )}
                          <form action={toggleDisableUser}>
                            <input type="hidden" name="username" value={u.username} />
                            <input type="hidden" name="disabled" value={u.disabled ? "0" : "1"} />
                            <button type="submit" className={smallBtn}>
                              {u.disabled ? "Enable" : "Disable"}
                            </button>
                          </form>
                          <form action={removeUser}>
                            <input type="hidden" name="username" value={u.username} />
                            <ConfirmSubmit
                              message={`Remove ${u.username}? They will be signed out immediately.`}
                              className="smooth h-8 rounded-md px-3 text-xs font-medium text-danger hover:bg-danger/10"
                            >
                              Remove
                            </ConfirmSubmit>
                          </form>
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
