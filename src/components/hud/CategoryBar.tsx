import { useState } from 'react'
import { ChevronDown, LayoutGrid } from 'lucide-react'
import { CATEGORIES } from '../../data/catalog.ts'
import type { CategoryId } from '../../types.ts'
import { useShortLandscape } from '../../lib/gameScreen.ts'

export function CategoryBar({ onGo, available }: { onGo: (id: CategoryId) => void; available: Set<CategoryId> }) {
  const short = useShortLandscape()
  const [open, setOpen] = useState(false)
  const cats = CATEGORIES.filter((c) => available.has(c.id))

  // Phone in landscape: keep the view clear — one chip that unfolds into the list.
  if (short && !open) {
    return (
      <nav className="pointer-events-none absolute inset-x-0 top-[50px] z-20 flex justify-center">
        <button
          onClick={() => setOpen(true)}
          className="glass pointer-events-auto flex items-center gap-1.5 rounded-lg px-3 py-1 text-[11.5px] font-semibold text-white/90 active:scale-95"
          data-testid="categories-toggle"
        >
          <LayoutGrid size={13} /> Bo‘limlar · Aisles <ChevronDown size={13} />
        </button>
      </nav>
    )
  }

  return (
    <nav className="pointer-events-none absolute inset-x-0 top-[68px] z-20 flex justify-center px-2 short:z-[22] sm:top-[84px] short:top-[50px] short:px-[max(0.5rem,env(safe-area-inset-left))]">
      <div className="no-scrollbar pointer-events-auto flex max-w-full gap-1.5 overflow-x-auto rounded-2xl p-1 short:gap-1">
        {cats.map((c) => (
          <button
            key={c.id}
            onClick={() => {
              onGo(c.id)
              setOpen(false)
            }}
            className="glass flex shrink-0 items-center gap-2 rounded-xl px-3 py-1.5 text-[13px] font-medium text-white/90 transition hover:bg-black/60 hover:text-white active:scale-95 short:gap-1.5 short:rounded-lg short:px-2.5 short:py-1 short:text-[11.5px]"
            title={`Walk to ${c.name}`}
          >
            <span className="h-2 w-2 rounded-full" style={{ background: c.color }} />
            {c.name}
          </button>
        ))}
        {short && (
          <button onClick={() => setOpen(false)} className="glass shrink-0 rounded-lg px-2.5 py-1 text-[11.5px] font-semibold text-white/70" aria-label="Hide aisles">
            ✕
          </button>
        )}
      </div>
    </nav>
  )
}
