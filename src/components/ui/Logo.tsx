export function LogoMark({ className = 'h-9 w-9' }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden>
      <rect width="64" height="64" rx="18" fill="#0f7a4a" />
      <path d="M14 25h36l-4.2 21.2A4 4 0 0 1 41.9 49H22.1a4 4 0 0 1-3.9-2.8z" fill="#fff" />
      <path d="M25 25l6-11M39 25l-6-11" stroke="#ffd23f" strokeWidth="4.2" strokeLinecap="round" />
      <path d="M24 33v8M32 33v8M40 33v8" stroke="#0f7a4a" strokeWidth="3" strokeLinecap="round" />
    </svg>
  )
}

export function Logo({ light = false, compact = false }: { light?: boolean; compact?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <LogoMark className={compact ? 'h-8 w-8' : 'h-9 w-9'} />
      {!compact && (
        <span className={`font-display text-[19px] font-extrabold leading-none tracking-tight ${light ? 'text-white' : 'text-ink-900'}`}>
          Bozor<span className="text-sun-400">.</span>
          <span className={`ml-1 font-semibold ${light ? 'text-white/70' : 'text-ink-500'}`}>Market</span>
        </span>
      )}
    </span>
  )
}
