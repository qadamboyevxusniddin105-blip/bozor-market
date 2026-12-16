const LOGO = `${import.meta.env.BASE_URL}xusniddin-logo.png`

/** "Xusniddin tomonidan yaratilgan" — the author's credit with their logo. */
export function CreatorBadge({ tone = 'dark', size = 'md', className = '' }: { tone?: 'dark' | 'light'; size?: 'sm' | 'md'; className?: string }) {
  const dark = tone === 'dark'
  return (
    <span
      className={`inline-flex items-center gap-2.5 rounded-full py-1 pl-1 pr-3.5 ${
        dark ? 'border border-white/15 bg-white/[0.06] text-white backdrop-blur-md' : 'border border-ink-200 bg-white text-ink-900 shadow-sm'
      } ${className}`}
      title="Xusniddin tomonidan yaratilgan"
      data-testid="creator-badge"
    >
      <img src={LOGO} alt="Xusniddin logo" className={`${size === 'sm' ? 'h-7 w-7' : 'h-8 w-8'} rounded-full object-cover ring-1 ${dark ? 'ring-white/20' : 'ring-ink-900/10'}`} />
      <span className={`whitespace-nowrap leading-none ${size === 'sm' ? 'text-[12px]' : 'text-[13px]'}`}>
        <span className={`bg-gradient-to-r bg-clip-text font-display font-extrabold text-transparent ${dark ? 'from-sun-300 to-sun-500' : 'from-brand-600 to-brand-800'}`}>Xusniddin</span>
        <span className={dark ? 'text-white/70' : 'text-ink-500'}> tomonidan yaratilgan</span>
      </span>
    </span>
  )
}

/** Logo only, for tight spots (store HUD on small screens). */
export function CreatorMark({ className = 'h-8 w-8' }: { className?: string }) {
  return <img src={LOGO} alt="Xusniddin tomonidan yaratilgan" title="Xusniddin tomonidan yaratilgan" className={`rounded-full object-cover ring-1 ring-white/20 ${className}`} />
}
