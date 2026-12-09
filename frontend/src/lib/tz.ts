import "server-only";
import { cookies } from "next/headers";
import type { TzMode } from "./format";

export async function getTz(): Promise<TzMode> {
  const v = (await cookies()).get("tz")?.value;
  return v === "PKT" ? "PKT" : "UTC";
}
