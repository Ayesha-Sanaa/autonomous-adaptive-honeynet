export function LogoMark({ size = 32 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden="true">
      <path
        d="M16 2.5 L27.7 9.25 V22.75 L16 29.5 L4.3 22.75 V9.25 Z"
        stroke="#e5a93d"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <path d="M16 9.5 L22 13 V19 L16 22.5 L10 19 V13 Z" fill="#e5a93d" />
      <path
        d="M16 9.5 V2.5 M10 19 L4.3 22.75 M22 19 L27.7 22.75"
        stroke="#e5a93d"
        strokeWidth="1.4"
        strokeLinecap="round"
        opacity="0.7"
      />
    </svg>
  );
}

export function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <div className="flex items-center gap-3">
      <LogoMark size={compact ? 28 : 32} />
      {!compact && <span className="text-[17px] font-semibold tracking-tight">GuardNet</span>}
    </div>
  );
}
