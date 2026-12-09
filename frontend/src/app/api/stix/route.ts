import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { API_BASE } from "@/lib/api";
import { COOKIE } from "@/lib/session";

export async function GET() {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) {
    return NextResponse.json({ error: "not signed in" }, { status: 401 });
  }
  try {
    const res = await fetch(`${API_BASE}/export/stix`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    });
    const text = await res.text();
    if (!res.ok) {
      return new NextResponse(text, { status: res.status, headers: { "Content-Type": "application/json" } });
    }
    return new NextResponse(text, {
      status: 200,
      headers: {
        "Content-Type": "application/stix+json; version=2.1",
        "Content-Disposition": 'attachment; filename="guardnet-stix-2.1.json"',
      },
    });
  } catch {
    return NextResponse.json({ error: "API unreachable" }, { status: 502 });
  }
}
