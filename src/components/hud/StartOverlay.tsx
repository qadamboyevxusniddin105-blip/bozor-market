import { MousePointer2, Move, ShoppingBasket, Hand } from 'lucide-react'
import { useUI } from '../../store/ui.ts'
import { STORE_INFO } from '../../data/catalog.ts'

function Key({ children }: { children: React.ReactNode }) {
  return <kbd className="inline-flex h-7 min-w-7 items-center justify-center rounded-lg border border-white/20 bg-white/10 px-1.5 font-sans text-[11px] font-semibold text-white shadow-[inset_0_-2px_0_rgba(0,0,0,0.3)]">{children}</kbd>
}

export function StartOverlay({ mobile, onEnter }: { mobile: boolean; onEnter: () => void }) {
  const started = useUI((s) => s.started)
  if (started) return null
  return (
    <div className="absolute inset-0 z-[65] grid place-items-center overflow-y-auto bg-gradient-to-b from-black/50 via-black/30 to-black/60 p-4 short:p-3" data-hud>
      <div className="glass w-full max-w-md rounded-3xl p-7 text-white short:max-w-2xl short:rounded-2xl short:p-5 shadow-2xl animate-fade-up">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-sun-400">Xush kelibsiz · Welcome</p>
        <h1 className="mt-2 text-3xl font-extrabold leading-tight short:mt-1 short:text-xl">You are at the entrance of {STORE_INFO.name}</h1>
        <p className="mt-2 text-sm text-white/65 short:hidden">Push your cart down the aisles and pick anything off the shelves — it lands in the cart. When you’re done, roll into a checkout lane (Kassa): the cashier scans it all and you leave with a receipt.</p>
        <ul className="mt-6 space-y-3 text-sm short:mt-3 short:grid short:grid-cols-3 short:gap-2 short:space-y-0 short:text-xs">
          {mobile ? (
            <>
              <li className="flex items-center gap-3"><Move size={18} className="text-brand-400" /> Left joystick to walk</li>
              <li className="flex items-center gap-3"><Hand size={18} className="text-brand-400" /> Drag anywhere to look around</li>
              <li className="flex items-center gap-3"><MousePointer2 size={18} className="text-brand-400" /> Tap a product to see details</li>
            </>
          ) : (
            <>
              <li className="flex items-center gap-3">
                <span className="flex w-[124px] shrink-0 gap-1"><Key>W</Key><Key>A</Key><Key>S</Key><Key>D</Key></span>
                <span className="text-white/80">Walk — hold <Key>Shift</Key> to go faster</span>
              </li>
              <li className="flex items-center gap-3">
                <span className="flex w-[124px] shrink-0"><Key>Mouse</Key></span>
                <span className="text-white/80">Look around · click a product for details</span>
              </li>
              <li className="flex items-center gap-3">
                <span className="flex w-[124px] shrink-0"><Key>E</Key></span>
                <span className="text-white/80">Add the product you’re looking at</span>
              </li>
              <li className="flex items-center gap-3">
                <span className="flex w-[124px] shrink-0 gap-1"><Key>C</Key><Key>Esc</Key></span>
                <span className="text-white/80">Open cart · release the mouse</span>
              </li>
            </>
          )}
        </ul>
        <button onClick={onEnter} className="mt-7 flex w-full items-center justify-center gap-2 rounded-2xl bg-sun-400 py-3.5 short:mt-4 short:py-3 font-display text-base font-bold text-ink-950 transition hover:bg-sun-300 active:scale-[0.98]" data-testid="enter-store">
          <ShoppingBasket size={20} /> Start shopping
        </button>
      </div>
    </div>
  )
}

export function ResumeHint({ mobile }: { mobile: boolean }) {
  const started = useUI((s) => s.started)
  const locked = useUI((s) => s.locked)
  const selected = useUI((s) => s.selectedId)
  const cart = useUI((s) => s.cartOpen)
  if (mobile || !started || locked || selected || cart) return null
  return (
    <div className="pointer-events-none absolute bottom-6 left-1/2 z-20 -translate-x-1/2">
      <p className="glass rounded-full px-4 py-2 text-xs font-medium text-white/85 shadow-xl">
        Click the store to look around · drag to turn · <b>WASD</b> to walk
      </p>
    </div>
  )
}
