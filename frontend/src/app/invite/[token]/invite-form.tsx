"use client";

import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";
import { Eye, EyeSlash, Lock, SpinnerGap, WarningCircle } from "@phosphor-icons/react";
import { acceptInviteAction, type InviteAcceptState } from "@/app/actions";

const initial: InviteAcceptState = { error: null, done: false };
const field =
  "smooth h-11 w-full rounded-md border border-line-strong bg-bg pl-10 pr-20 text-sm text-fg placeholder:text-faint outline-none focus:border-brand focus:ring-2 focus:ring-brand/20";

function SubmitBtn() {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="smooth flex h-11 w-full items-center justify-center gap-2 rounded-md bg-brand px-4 text-sm font-semibold text-bg hover:bg-brand-strong disabled:opacity-70"
    >
      {pending ? <><SpinnerGap size={16} className="animate-spin" /> Activating account</> : "Set password & activate"}
    </button>
  );
}

export function InviteForm({ token }: { token: string }) {
  const [state, action] = useActionState(acceptInviteAction, initial);
  const [show, setShow] = useState(false);

  return (
    <form action={action} className="mt-6 space-y-5" noValidate>
      <input type="hidden" name="token" value={token} />
      {state.error && (
        <div role="alert" className="flex items-start gap-2 rounded-md border border-danger/40 bg-danger/10 px-3 py-3 text-sm text-danger">
          <WarningCircle size={16} className="mt-0.5 shrink-0" />
          <span>{state.error}</span>
        </div>
      )}

      <div className="space-y-2">
        <label htmlFor="password" className="text-sm font-medium">New password (at least 12 characters)</label>
        <div className="relative">
          <Lock size={16} className="pointer-events-none absolute left-3 top-3.5 text-faint" />
          <input id="password" name="password" type={show ? "text" : "password"} autoComplete="new-password" minLength={12} required className={field} />
          <button
            type="button"
            onClick={() => setShow((s) => !s)}
            className="smooth absolute right-1 top-1 flex h-9 items-center gap-1 rounded-md px-2 text-xs text-muted hover:bg-surface-2 hover:text-fg"
          >
            {show ? <EyeSlash size={16} /> : <Eye size={16} />}
            {show ? "Hide" : "Show"}
          </button>
        </div>
      </div>

      <div className="space-y-2">
        <label htmlFor="again" className="text-sm font-medium">Confirm password</label>
        <div className="relative">
          <Lock size={16} className="pointer-events-none absolute left-3 top-3.5 text-faint" />
          <input id="again" name="again" type={show ? "text" : "password"} autoComplete="new-password" minLength={12} required className={field} />
        </div>
      </div>

      <SubmitBtn />
    </form>
  );
}
