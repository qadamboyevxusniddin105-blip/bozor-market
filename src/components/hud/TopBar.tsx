import { ArrowLeft, Info, ShoppingBasket } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { LogoMark } from '../ui/Logo.tsx'
import { CreatorMark } from '../ui/CreatorBadge.tsx'
import { SearchBox } from './SearchBox.tsx'
import { useCart, cartTotals } from '../../store/cart.ts'
import { useCatalog } from '../../store/catalog.ts'
import { useUI } from '../../store/ui.ts'
import { formatUZS } from '../../data/catalog.ts'

export function TopBar({ onFind }: { onFind: (productId: string) => void }) {
  const lines = useCart((s) => s.lines)
  const byId = useCatalog((s) => s.byId)
  const { subtotal, items } = cartTotals(lines, byId)
  const setCartOpen = useUI((s) => s.setCartOpen)
  const setInfoOpen = useUI((s) => s.setInfoOpen)
  const [bump, setBump] = useState(false)
  const prev = useRef(items)
  useEffect(() => {
    if (items > prev.current) {
      setBump(true)
      const t = setTimeout(() => setBump(false), 450)
      prev.current = items
      return () => clearTimeout(t)
    }
    prev.current = items
  }, [items])

  return (
    <header className="pointer-events-none absolute inset-x-0 top-0 z-30 flex items-start gap-2 p-2.5 sm:gap-3 sm:p-4">
      <div className="pointer-events-auto glass flex h-12 items-center gap-1 rounded-2xl pl-1.5 pr-3 text-white shadow-2xl shadow-black/20">
        <Link to="/" className="grid h-9 w-9 place-items-center rounded-xl text-white/80 transition hover:bg-white/10 hover:text-white" aria-label="Back to main menu" title="Main menu">
          <ArrowLeft size={18} />
        </Link>
        <LogoMark className="h-8 w-8" />
        <div className="ml-1 hidden leading-tight md:block">
          <p className="font-display text-[15px] font-bold">Bozor Market</p>
          <p className="text-[11px] text-white/55">Yunusobod · Open till 23:00</p>
        </div>
        <span className="mx-2 h-7 w-px bg-white/15" aria-hidden />
        <CreatorMark className="h-8 w-8" />
        <div className="ml-1 hidden leading-tight lg:block" data-testid="creator-credit">
          <p className="bg-gradient-to-r from-sun-300 to-sun-500 bg-clip-text font-display text-[14px] font-extrabold text-transparent">Xusniddin</p>
          <p className="text-[11px] text-white/55">tomonidan yaratilgan</p>
        </div>
      </div>

      <div className="pointer-events-auto mx-auto w-full max-w-xl min-w-0 flex-1">
        <SearchBox onFind={onFind} />
      </div>

      <div className="pointer-events-auto flex items-center gap-2">
        <button
          onClick={() => setInfoOpen(true)}
          className="glass hidden h-12 w-12 place-items-center rounded-2xl text-white/85 transition hover:text-white sm:grid"
          aria-label="Store information and settings"
          title="Store info & settings"
        >
          <Info size={19} />
        </button>
        <button
          onClick={() => setCartOpen(true)}
          className={`group flex h-12 items-center gap-2.5 rounded-2xl bg-sun-400 pl-3 pr-3.5 text-ink-950 shadow-xl shadow-black/25 transition hover:bg-sun-300 active:scale-[0.97] ${bump ? 'bump' : ''}`}
          aria-label={`Open cart, ${items} items`}
          data-testid="cart-button"
        >
          <span className="relative">
            <ShoppingBasket size={21} strokeWidth={2.2} />
            {items > 0 && (
              <span className="absolute -right-2.5 -top-2 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-ink-950 px-1 text-[10px] font-bold text-white tabular" data-testid="cart-count">
                {items}
              </span>
            )}
          </span>
          <span className="hidden text-left leading-tight sm:block">
            <span className="block text-[10px] font-semibold uppercase tracking-wide text-ink-950/60">Total</span>
            <span className="tabular block text-sm font-bold" data-testid="cart-total">{formatUZS(subtotal)}</span>
          </span>
        </button>
      </div>
    </header>
  )
}
