import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { getCurrentUser } from "@/lib/api";
import { getTz } from "@/lib/tz";
import { Sidebar } from "@/components/sidebar";
import { DemoBanner } from "@/components/demo-banner";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const c = await cookies();
  const isDemo = c.get("demo_mode")?.value === "1";
  const tz = await getTz();

  return (
    <div className="relative flex min-h-screen">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-[420px]"
        style={{ background: "radial-gradient(50% 100% at 70% 0%, rgba(229,169,61,0.06), transparent 70%)" }}
      />
      <a
        href="#content"
        className="sr-only rounded-md bg-brand px-3 py-2 text-sm font-semibold text-bg focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50"
      >
        Skip to content
      </a>
      <Sidebar user={user} tz={tz} />
      <main id="content" className="relative min-w-0 flex-1 px-6 py-8 lg:px-10">
        <div className="mx-auto w-full max-w-[1500px]">
          <DemoBanner isDemo={isDemo} />
          {children}
        </div>
      </main>
    </div>
  );
}
