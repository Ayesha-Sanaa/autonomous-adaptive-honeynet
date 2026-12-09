"use client";

import { usePathname } from "next/navigation";

export default function NotFoundLog() {
  const path = usePathname() || "/";
  return (
    <p className="mx-auto flex max-w-full items-center justify-center gap-3 font-mono text-sm text-muted">
      <span className="h-2 w-2 shrink-0 animate-pulse rounded-full bg-danger" aria-hidden />
      <span className="truncate">GET {path}</span>
      <span className="text-faint">&rarr;</span>
      <span className="shrink-0 text-danger">no decoy answered</span>
    </p>
  );
}
