"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { api } from "@/lib/api";

const text = (f: FormData, key: string) => String(f.get(key) ?? "");
const enc = encodeURIComponent;

async function run(path: string, method: "POST" | "DELETE", body: object | undefined, done: string): Promise<never> {
  let error: string | null = null;
  try {
    await api(path, { method, body: body ? JSON.stringify(body) : undefined });
  } catch (e) {
    error = e instanceof Error ? e.message : "Something went wrong";
  }
  redirect(error ? `/dashboard/settings?error=${enc(error.slice(0, 120))}` : `/dashboard/settings?ok=${done}`);
}

export async function changeRole(f: FormData) {
  await run(`/users/${enc(text(f, "username"))}/role`, "POST", { role: text(f, "role") }, "role");
}

export async function toggleDisableUser(f: FormData) {
  const username = text(f, "username");
  const disabled = text(f, "disabled") === "1";
  await run(`/users/${enc(username)}/disable`, "POST", { disabled }, disabled ? "disabled" : "enabled");
}

export async function removeUser(f: FormData) {
  await run(`/users/${enc(text(f, "username"))}`, "DELETE", undefined, "removed");
}

export type InviteIssueResult = {
  ok: boolean;
  error: string | null;
  token: string | null;
  email: string | null;
  expiresAt: string | null;
};

export async function createInviteAction(
  _prev: InviteIssueResult,
  f: FormData
): Promise<InviteIssueResult> {
  const name = text(f, "name").trim();
  const email = text(f, "email").trim();
  const role = text(f, "role") || "analyst";
  try {
    const res = await api<{
      email: string;
      invite_token: string;
      invite_expires_at: string;
    }>("/users/invite", {
      method: "POST",
      body: JSON.stringify({ name, email, role }),
    });
    revalidatePath("/dashboard/settings");
    return {
      ok: true,
      error: null,
      token: res.invite_token,
      email: res.email,
      expiresAt: res.invite_expires_at,
    };
  } catch (e) {
    return {
      ok: false,
      error: e instanceof Error ? e.message : "Could not create invite",
      token: null,
      email: null,
      expiresAt: null,
    };
  }
}

export async function regenerateInviteDirect(username: string): Promise<InviteIssueResult> {
  try {
    const res = await api<{
      email: string;
      invite_token: string;
      invite_expires_at: string;
    }>(`/users/${enc(username)}/invite/regenerate`, {
      method: "POST",
      body: JSON.stringify({}),
    });
    revalidatePath("/dashboard/settings");
    return {
      ok: true,
      error: null,
      token: res.invite_token,
      email: res.email,
      expiresAt: res.invite_expires_at,
    };
  } catch (e) {
    return {
      ok: false,
      error: e instanceof Error ? e.message : "Could not regenerate invite",
      token: null,
      email: null,
      expiresAt: null,
    };
  }
}

export type PasswordState = { error: string | null; done: boolean };

export async function changePassword(_prev: PasswordState, f: FormData): Promise<PasswordState> {
  const current = text(f, "current");
  const next = text(f, "next");
  if (!current || !next) return { error: "Fill in every field.", done: false };
  if (next !== text(f, "again")) return { error: "The two new passwords do not match.", done: false };
  try {
    await api("/auth/password", { method: "POST", body: JSON.stringify({ current, next }) });
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Something went wrong", done: false };
  }
  return { error: null, done: true };
}
