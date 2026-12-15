import { CATEGORIES } from '../../data/catalog.ts'
import type { CategoryId } from '../../types.ts'

export function CategoryBar({ onGo, available }: { onGo: (id: CategoryId) => void; available: Set<CategoryId> }) {
  return (
    <nav className="pointer-events-none absolute inset-x-0 top-[68px] z-20 flex justify-center px-2 sm:top-[84px]">
      <div className="no-scrollbar pointer-events-auto flex max-w-full gap-1.5 overflow-x-auto rounded-2xl p-1">
        {CATEGORIES.filter((c) => available.has(c.id)).map((c) => (
          <button
            key={c.id}
            onClick={() => onGo(c.id)}
            className="glass flex shrink-0 items-center gap-2 rounded-xl px-3 py-1.5 text-[13px] font-medium text-white/90 transition hover:bg-black/60 hover:text-white active:scale-95"
            title={`Walk to ${c.name}`}
          >
            <span className="h-2 w-2 rounded-full" style={{ background: c.color }} />
            {c.name}
          </button>
        ))}
      </div>
    </nav>
  )
}
