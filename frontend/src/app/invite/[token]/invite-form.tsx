"use client";

import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";
import { ArrowRight, CheckCircle, Eye, EyeSlash, Lock, SpinnerGap, WarningCircle } from "@phosphor-icons/react";
import { acceptInviteAction, type InviteAcceptState } from "@/app/actions";

const initial: InviteAcceptState = { error: null, done: false };

const field =
  "smooth h-12 w-full rounded-lg border border-line-strong bg-bg pl-10 pr-20 text-sm text-fg placeholder:text-faint outline-none hover:border-faint focus:border-brand focus:ring-2 focus:ring-brand/20";

const LEVELS = [
  { label: "Too short", bar: "bg-danger", text: "text-danger" },
  { label: "Weak", bar: "bg-danger", text: "text-danger" },
  { label: "Fair", bar: "bg-warn", text: "text-warn" },
  { label: "Good", bar: "bg-brand", text: "text-brand" },
  { label: "Strong", bar: "bg-ok", text: "text-ok" },
];

function strength(p: string) {
  if (p.length < 12) return 0;
  let s = 1;
  if (p.length >= 16) s++;
  if (/[a-z]/.test(p) && /[A-Z]/.test(p)) s++;
  if (/\d/.test(p) && /[^A-Za-z0-9]/.test(p)) s++;
  return Math.min(4, s);
}

function SubmitBtn() {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="smooth group flex h-12 w-full items-center justify-center gap-2 rounded-full bg-brand px-4 text-sm font-semibold text-bg hover:bg-brand-strong disabled:cursor-not-allowed disabled:opacity-70"
    >
      {pending ? (
        <>
          <SpinnerGap size={16} className="animate-spin" /> Activating account
        </>
      ) : (
        <>
          Set password &amp; activate
          <ArrowRight size={16} weight="bold" className="smooth group-hover:translate-x-1" />
        </>
      )}
    </button>
  );
}

export function InviteForm({ token }: { token: string }) {
  const [state, action] = useActionState(acceptInviteAction, initial);
  const [show, setShow] = useState(false);
  const [pw, setPw] = useState("");
  const [again, setAgain] = useState("");

  const s = strength(pw);
  const level = LEVELS[s];
  const matches = again.length > 0 && again === pw;

  return (
    <form action={action} className="mt-8 space-y-5" noValidate>
      <input type="hidden" name="token" value={token} />
      {state.error && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-lg border border-danger/40 bg-danger/10 px-3 py-3 text-sm text-danger"
        >
          <WarningCircle size={16} className="mt-0.5 shrink-0" />
          <span>{state.error}</span>
        </div>
      )}

      <div className="space-y-2">
        <label htmlFor="password" className="text-sm font-medium">New password</label>
        <div className="relative">
          <Lock size={16} className="pointer-events-none absolute left-3 top-4 text-faint" />
          <input
            id="password"
            name="password"
            type={show ? "text" : "password"}
            autoComplete="new-password"
            minLength={12}
            required
            value={pw}
            onChange={(e) => setPw(e.target.value)}
            placeholder="At least 12 characters"
            className={field}
          />
          <button
            type="button"
            onClick={() => setShow((v) => !v)}
            aria-label={show ? "Hide password" : "Show password"}
            aria-pressed={show}
            className="smooth absolute right-1.5 top-1.5 flex h-9 items-center gap-1 rounded-md px-2 text-xs font-medium text-muted hover:bg-surface-2 hover:text-fg"
          >
            {show ? <EyeSlash size={16} /> : <Eye size={16} />}
            {show ? "Hide" : "Show"}
          </button>
        </div>

        <div className="pt-1" aria-live="polite">
          <div className="flex gap-1.5">
            {[1, 2, 3, 4].map((i) => (
              <span
                key={i}
                className={`h-1 flex-1 rounded-full transition-colors duration-300 ${
                  pw.length > 0 && s >= i ? level.bar : "bg-line-strong"
                }`}
              />
            ))}
          </div>
          <p className={`mt-1.5 text-xs ${pw.length > 0 ? level.text : "text-faint"}`}>
            {pw.length > 0 ? level.label : "Use 12 or more characters. A mix of cases, numbers and symbols is stronger."}
          </p>
        </div>
      </div>

      <div className="space-y-2">
        <label htmlFor="again" className="text-sm font-medium">Confirm password</label>
        <div className="relative">
          <Lock size={16} className="pointer-events-none absolute left-3 top-4 text-faint" />
          <input
            id="again"
            name="again"
            type={show ? "text" : "password"}
            autoComplete="new-password"
            minLength={12}
            required
            value={again}
            onChange={(e) => setAgain(e.target.value)}
            className={field}
          />
        </div>
        {again.length > 0 && (
          <p className={`flex items-center gap-1.5 text-xs ${matches ? "text-ok" : "text-warn"}`} aria-live="polite">
            {matches ? <CheckCircle size={14} weight="fill" /> : <WarningCircle size={14} />}
            {matches ? "Passwords match" : "Passwords do not match yet"}
          </p>
        )}
      </div>

      <SubmitBtn />
    </form>
  );
}
