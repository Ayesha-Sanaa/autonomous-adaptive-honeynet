import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/api";
import LandingClient from "@/components/LandingClient";

export default async function Home() {
  if (await getCurrentUser()) redirect("/dashboard");
  return <LandingClient />;
}
