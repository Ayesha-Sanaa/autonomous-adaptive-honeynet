import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/api";
import { LogoMark } from "@/components/logo";
import { InviteForm } from "./invite-form";

export const metadata: Metadata = { title: "Activate Account" };

export default async function InvitePage({ params }: { params: Promise<{ token: string }> }) {
  if (await getCurrentUser()) redirect("/dashboard");
  const { token } = await params;

  return (
    <main className="flex min-h-screen items-center justify-center bg-bg px-6 py-12">
      <div className="w-full max-w-md rounded-xl border border-line bg-surface p-8">
        <div className="flex items-center gap-3">
          <LogoMark size={32} />
          <span className="text-lg font-semibold">Guardnet</span>
        </div>
        <h1 className="mt-6 text-2xl font-semibold">Set your password</h1>
        <p className="mt-2 text-sm text-muted">
          Choose a password of at least 12 characters to activate your invited analyst account. This link works once and expires after 24 hours.
        </p>

        <InviteForm token={decodeURIComponent(token)} />

        <p className="mt-6 border-t border-line pt-4 text-center text-xs text-muted">
          Already activated?{" "}
          <Link href="/login" className="font-medium text-brand underline decoration-brand/40 underline-offset-4">
            Sign in
          </Link>
        </p>
      </div>
    </main>
  );
}
