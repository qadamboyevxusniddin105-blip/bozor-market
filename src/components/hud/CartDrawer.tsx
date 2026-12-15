import { ShoppingBasket, Trash2, X } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { useCart, cartTotals } from '../../store/cart.ts'
import { useCatalog } from '../../store/catalog.ts'
import { useUI } from '../../store/ui.ts'
import { formatUZS } from '../../data/catalog.ts'
import { DELIVERY_OPTIONS } from '../../lib/pricing.ts'
import { ProductImage } from '../ui/ProductImage.tsx'
import { QtyStepper } from '../ui/QtyStepper.tsx'

export function CartDrawer() {
  const open = useUI((s) => s.cartOpen)
  const setOpen = useUI((s) => s.setCartOpen)
  const lines = useCart((s) => s.lines)
  const setQty = useCart((s) => s.setQty)
  const remove = useCart((s) => s.remove)
  const byId = useCatalog((s) => s.byId)
  const navigate = useNavigate()
  const { subtotal, items } = cartTotals(lines, byId)
  const freeFrom = DELIVERY_OPTIONS.standard.freeFrom!
  const toFree = Math.max(0, freeFrom - subtotal)

  return (
    <div className={`absolute inset-0 z-50 ${open ? '' : 'pointer-events-none'}`} aria-hidden={!open}>
      <div className={`absolute inset-0 bg-black/40 transition-opacity duration-300 ${open ? 'opacity-100' : 'opacity-0'}`} onClick={() => setOpen(false)} />
      <aside
        className={`absolute bottom-0 right-0 top-0 flex w-full max-w-[420px] flex-col bg-white shadow-2xl transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${open ? 'translate-x-0' : 'translate-x-full'}`}
        data-testid="cart-drawer"
        role="dialog"
        aria-label="Shopping cart"
      >
        <header className="flex items-center justify-between border-b border-ink-100 px-5 py-4">
          <div>
            <h2 className="text-lg font-bold">Your cart</h2>
            <p className="text-xs text-ink-500">{items} {items === 1 ? 'item' : 'items'}</p>
          </div>
          <button onClick={() => setOpen(false)} className="grid h-9 w-9 place-items-center rounded-full hover:bg-ink-100" aria-label="Close cart">
            <X size={19} />
          </button>
        </header>
        {lines.length > 0 && (
          <div className="border-b border-ink-100 px-5 py-3">
            <p className="text-xs text-ink-600">
              {toFree > 0 ? (
                <>Add <b className="tabular">{formatUZS(toFree)}</b> more for free courier delivery</>
              ) : (
                <b className="text-brand-700">Free courier delivery unlocked</b>
              )}
            </p>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-ink-100">
              <div className="h-full rounded-full bg-brand-500 transition-[width] duration-500" style={{ width: `${Math.min(100, (subtotal / freeFrom) * 100)}%` }} />
            </div>
          </div>
        )}
        <div className="flex-1 overflow-y-auto">
          {lines.length === 0 ? (
            <div className="grid h-full place-items-center p-10 text-center">
              <div>
                <div className="mx-auto grid h-16 w-16 place-items-center rounded-2xl bg-brand-50 text-brand-600">
                  <ShoppingBasket size={28} />
                </div>
                <p className="mt-4 font-display font-semibold">Your cart is empty</p>
                <p className="mt-1 text-sm text-ink-500">Walk the aisles and pick products straight from the shelves.</p>
              </div>
            </div>
          ) : (
            <ul className="divide-y divide-ink-100">
              {lines.map((l) => {
                const p = byId[l.productId]
                if (!p) return null
                return (
                  <li key={l.productId} className="flex gap-3 px-5 py-4" data-testid="cart-line">
                    <ProductImage product={p} className="h-16 w-16 shrink-0 rounded-xl" />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold">{p.name}</p>
                          <p className="tabular text-xs text-ink-500">
                            {formatUZS(p.price)} {p.unit === 'kg' ? '/ kg' : '· ' + p.volume}
                          </p>
                        </div>
                        <button onClick={() => remove(p.id)} className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-ink-400 hover:bg-red-50 hover:text-red-600" aria-label={`Remove ${p.name}`}>
                          <Trash2 size={16} />
                        </button>
                      </div>
                      <div className="mt-2 flex items-center justify-between">
                        <QtyStepper product={p} value={l.qty} onChange={(v) => setQty(p, v)} size="sm" />
                        <p className="tabular text-sm font-bold">{formatUZS(p.price * l.qty)}</p>
                      </div>
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
        </div>
        <footer className="space-y-3 border-t border-ink-100 p-5">
          <div className="flex items-baseline justify-between">
            <span className="text-sm text-ink-500">Subtotal</span>
            <span className="tabular font-display text-2xl font-extrabold" data-testid="drawer-subtotal">{formatUZS(subtotal)}</span>
          </div>
          <button
            disabled={!lines.length}
            onClick={() => {
              setOpen(false)
              navigate('/checkout')
            }}
            className="btn-primary w-full"
            data-testid="checkout-button"
          >
            Proceed to checkout
          </button>
          <button onClick={() => { setOpen(false); navigate('/cart') }} className="btn-ghost w-full text-sm" disabled={!lines.length}>
            View full cart
          </button>
        </footer>
      </aside>
    </div>
  )
}
