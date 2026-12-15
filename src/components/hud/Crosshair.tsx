import { useUI } from '../../store/ui.ts'
import { useCatalog } from '../../store/catalog.ts'
import { formatUZS, unitLabel } from '../../data/catalog.ts'

export function Crosshair({ mobile }: { mobile: boolean }) {
  const hovered = useUI((s) => s.hovered)
  const locked = useUI((s) => s.locked)
  const selected = useUI((s) => s.selectedId)
  const p = useCatalog((s) => (hovered ? s.byId[hovered.productId] : null))
  const centred = locked || mobile
  return (
    <>
      {centred && (
        <div className="pointer-events-none absolute left-1/2 top-1/2 z-10 -translate-x-1/2 -translate-y-1/2">
          <div className={`rounded-full transition-all duration-150 ${p ? 'h-3.5 w-3.5 border-2 border-brand-400 bg-brand-400/25' : 'h-1.5 w-1.5 bg-white/90 shadow-[0_0_0_2px_rgba(0,0,0,0.25)]'}`} />
        </div>
      )}
      {p && !selected && (
        <div
          className={`pointer-events-none absolute z-10 -translate-x-1/2 ${centred ? 'left-1/2 top-[calc(50%+22px)]' : 'bottom-28 left-1/2'}`}
          data-testid="hover-tag"
        >
          <div className="glass flex items-center gap-3 rounded-xl px-3.5 py-2 text-white shadow-xl animate-pop">
            <div className="leading-tight">
              <p className="max-w-[240px] truncate text-[13px] font-semibold">{p.name}</p>
              <p className="text-[11px] text-white/60">{p.volume}</p>
            </div>
            <p className="tabular whitespace-nowrap font-display text-[15px] font-bold text-sun-400">
              {formatUZS(p.price)} <span className="text-[11px] font-medium text-white/60">{unitLabel(p)}</span>
            </p>
          </div>
          {!mobile && (
            <p className="mx-auto mt-1.5 w-fit rounded-full bg-black/55 px-2.5 py-1 text-center text-[11px] font-medium text-white/90 backdrop-blur">
              Click for details · <kbd className="rounded bg-white/20 px-1 font-sans">E</kbd> add to cart
            </p>
          )}
        </div>
      )}
    </>
  )
}
