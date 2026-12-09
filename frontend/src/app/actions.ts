"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { apiAcceptInvite, apiLogin, apiLogout } from "@/lib/api";
import { COOKIE, getToken } from "@/lib/session";

export type LoginState = { error: string | null; username: string };

export async function login(_prev: LoginState, form: FormData): Promise<LoginState> {
  const username = String(form.get("username") ?? "").trim();
  const password = String(form.get("password") ?? "");
  if (!username || !password) return { error: "Enter your email/username and password.", username };

  const result = await apiLogin(username, password);
  if (!result.ok) {
    return {
      error:
        result.reason === "invalid"
          ? "Invalid email/username or password."
          : "Cannot reach the honeynet API right now. Try again in a moment.",
      username,
    };
  }

  const secureFlag = process.env.COOKIE_SECURE === "true";
  (await cookies()).set(COOKIE, result.token, {
    httpOnly: true,
    sameSite: "lax",
    secure: secureFlag,
    path: "/",
    expires: new Date(result.expiresAt),
  });
  redirect("/dashboard");
}

export async function logout() {
  const token = await getToken();
  if (token) await apiLogout(token);
  (await cookies()).delete(COOKIE);
  redirect("/login");
}

export async function toggleDemoMode(enabled: boolean) {
  const c = await cookies();
  if (enabled) {
    c.set("demo_mode", "1", { path: "/", sameSite: "lax" });
  } else {
    c.delete("demo_mode");
  }
  redirect("/dashboard");
}

export async function setTimezone(tz: "UTC" | "PKT") {
  const c = await cookies();
  c.set("tz", tz === "PKT" ? "PKT" : "UTC", { path: "/", sameSite: "lax" });
}

export type InviteAcceptState = { error: string | null; done: boolean };

export async function acceptInviteAction(_prev: InviteAcceptState, form: FormData): Promise<InviteAcceptState> {
  const token = String(form.get("token") ?? "").trim();
  const password = String(form.get("password") ?? "");
  const again = String(form.get("again") ?? "");

  if (!token) return { error: "This invite link is invalid or has expired.", done: false };
  if (password.length < 12) return { error: "Password must be at least 12 characters.", done: false };
  if (password !== again) return { error: "The two passwords do not match.", done: false };

  const res = await apiAcceptInvite(token, password);
  if (!res.ok) return { error: res.error, done: false };
  redirect("/login?activated=1");
}
