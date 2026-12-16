import { ArrowLeft, Footprints } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Logo } from './Logo.tsx'
import { CreatorBadge, CreatorMark } from './CreatorBadge.tsx'

export function PageHeader({ back = '/store', backLabel = 'Back to store' }: { back?: string; backLabel?: string }) {
  return (
    <header className="sticky top-0 z-30 border-b border-ink-200/70 bg-white/85 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <div className="flex items-center gap-3">
          <Link to="/" aria-label="Main menu">
            <Logo />
          </Link>
          <span className="hidden md:block">
            <CreatorBadge tone="light" size="sm" />
          </span>
          <span className="md:hidden">
            <CreatorMark className="h-8 w-8" />
          </span>
        </div>
        <Link to={back} className="btn-ghost text-sm">
          {back === '/store' ? <Footprints size={16} /> : <ArrowLeft size={16} />} {backLabel}
        </Link>
      </div>
    </header>
  )
}
