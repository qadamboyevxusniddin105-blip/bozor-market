import { ScanLine, ShoppingCart } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import type { Layout } from '../../three/layout.ts'
import { LAST_KASSA_KEY, player, useUI } from '../../store/ui.ts'
import { cartTotals, useCart } from '../../store/cart.ts'
import { useCatalog } from '../../store/catalog.ts'
import { formatUZS } from '../../data/catalog.ts'
import { cartUnits } from '../scene/Trolley.tsx'

function laneAt(layout: Layout) {
  return layout.lanes.findIndex((l) => player.x > l.queue.minX && player.x < l.queue.maxX && player.z > l.queue.minZ && player.z < l.queue.maxZ)
}

/** Shows up when the shopper pushes the cart into a checkout lane: unload it onto the belt, then pay. */
export function KassaPrompt({ layout, mobile }: { layout: Layout; mobile: boolean }) {
  const [lane, setLane] = useState(-1)
  const kassa = useUI((s) => s.kassa)
  const lines = useCart((s) => s.lines)
  const byId = useCatalog((s) => s.byId)
  const { subtotal, items } = cartTotals(lines, byId)
  const navigate = useNavigate()

  useEffect(() => {
    const t = setInterval(() => setLane(laneAt(layout)), 150)
    return () => clearInterval(t)
  }, [layout])

  const start = () => {
    const ui = useUI.getState()
    if (ui.kassa || lane < 0 || items <= 0) return
    const l = layout.lanes[lane]
    if (document.pointerLockElement) document.exitPointerLock()
    ui.select(null)
    ui.setCartOpen(false)
    // cart goes alongside the belt, the shopper stands behind it looking at the belt and the cashier
    ui.requestTeleport({ x: l.x - 0.86, z: l.beltZ0 - 0.62, yaw: Math.PI + 0.55, pitch: -0.42 })
    ui.setKassa({ lane, startedAt: Date.now() })
    try {
      localStorage.setItem(LAST_KASSA_KEY, JSON.stringify({ lane: lane + 1, cashier: l.cashier.name, at: Date.now() }))
    } catch {
      /* receipt just won't name the cashier */
    }
  }

  // after the items are on the belt, go to the till screen
  useEffect(() => {
    if (!kassa) return
    const units = cartUnits(useCart.getState().lines, useCatalog.getState().byId)
    const t = setTimeout(() => navigate('/checkout'), 900 + units * 85 + 520 + 1500)
    return () => clearTimeout(t)
  }, [kassa, navigate])

  useEffect(() => () => useUI.getState().setKassa(null), [])

  useEffect(() => {
    if (lane < 0) return
    const down = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) return
      if (e.code === 'Space') start()
    }
    window.addEventListener('keydown', down)
    return () => window.removeEventListener('keydown', down)
  })

  if (lane < 0 && !kassa) return null
  const n = kassa ? kassa.lane + 1 : lane + 1
  const cashier = layout.lanes[n - 1].cashier.name

  return (
    <div
      className={`pointer-events-none absolute left-1/2 z-20 w-[min(92vw,400px)] -translate-x-1/2 ${mobile ? 'bottom-[188px] short:bottom-3 short:w-[min(52vw,420px)]' : 'bottom-20'}`}
      data-hud
      data-testid="kassa-prompt"
    >
      <div className="glass pointer-events-auto flex items-center gap-3 rounded-2xl p-2.5 pl-3 text-white shadow-2xl animate-pop">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-brand-600 font-display text-lg font-extrabold">{n}</span>
        {kassa ? (
          <div className="min-w-0 flex-1 leading-tight">
            <p className="flex items-center gap-1.5 text-sm font-semibold"><ScanLine size={16} className="text-sun-400" /> {cashier} is scanning your items…</p>
            <p className="mt-0.5 text-xs text-white/60">Kassa {n} · unloading the cart onto the belt</p>
          </div>
        ) : items > 0 ? (
          <>
            <div className="min-w-0 flex-1 leading-tight">
              <p className="truncate text-sm font-semibold">Kassa {n} · {cashier}</p>
              <p className="mt-0.5 truncate text-xs text-white/60">“Assalomu alaykum! Mahsulotlarni lentaga qo‘ying”</p>
            </div>
            <button
              onClick={start}
              className="flex h-11 shrink-0 items-center gap-2 rounded-xl bg-sun-400 px-3.5 text-sm font-bold text-ink-950 transition hover:bg-sun-300 active:scale-[0.97]"
              data-testid="kassa-pay"
            >
              <span className="tabular whitespace-nowrap">Pay {formatUZS(subtotal)}</span>
              {!mobile && <kbd className="rounded bg-ink-950/15 px-1.5 py-0.5 font-sans text-[10px] font-semibold">Space</kbd>}
            </button>
          </>
        ) : (
          <div className="min-w-0 flex-1 leading-tight">
            <p className="flex items-center gap-1.5 text-sm font-semibold"><ShoppingCart size={16} className="text-sun-400" /> Kassa {n} · {cashier}</p>
            <p className="mt-0.5 text-xs text-white/60">Your cart is empty — pick something from the shelves first</p>
          </div>
        )}
      </div>
    </div>
  )
}
