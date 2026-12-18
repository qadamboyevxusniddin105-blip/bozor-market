import { ArrowRight, ShoppingBasket, Trash2 } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { PageHeader } from '../components/ui/PageHeader.tsx'
import { ProductImage } from '../components/ui/ProductImage.tsx'
import { QtyStepper } from '../components/ui/QtyStepper.tsx'
import { useCart, cartTotals } from '../store/cart.ts'
import { useCatalog } from '../store/catalog.ts'
import { enterGameScreen } from '../lib/gameScreen.ts'
import { CATEGORY_BY_ID, formatUZS } from '../data/catalog.ts'
import { DELIVERY_OPTIONS } from '../lib/pricing.ts'

export default function CartPage() {
  const lines = useCart((s) => s.lines)
  const setQty = useCart((s) => s.setQty)
  const remove = useCart((s) => s.remove)
  const clear = useCart((s) => s.clear)
  const byId = useCatalog((s) => s.byId)
  const navigate = useNavigate()
  const { subtotal, items } = cartTotals(lines, byId)
  const missing = lines.filter((l) => !byId[l.productId])

  return (
    <div className="min-h-full bg-ink-50">
      <PageHeader />
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-3xl font-bold sm:text-4xl">Shopping cart</h1>
            <p className="mt-1 text-ink-500">{items} {items === 1 ? 'item' : 'items'} in your cart</p>
          </div>
          {lines.length > 0 && (
            <button onClick={clear} className="btn-ghost text-sm text-red-600 hover:bg-red-50">
              <Trash2 size={16} /> Empty cart
            </button>
          )}
        </div>

        {lines.length === 0 ? (
          <div className="mt-10 rounded-3xl bg-white p-12 text-center ring-1 ring-ink-100">
            <div className="mx-auto grid h-16 w-16 place-items-center rounded-2xl bg-brand-50 text-brand-600">
              <ShoppingBasket size={28} />
            </div>
            <h2 className="mt-5 text-xl font-bold">Your cart is empty</h2>
            <p className="mt-1 text-ink-500">Head into the store and pick something from the shelves.</p>
            <Link to="/store" onClick={() => void enterGameScreen()} className="btn-primary mt-6">Enter the store <ArrowRight size={17} /></Link>
          </div>
        ) : (
          <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_360px]">
            <ul className="divide-y divide-ink-100 overflow-hidden rounded-3xl bg-white ring-1 ring-ink-100">
              {lines.map((l) => {
                const p = byId[l.productId]
                if (!p) return null
                return (
                  <li key={l.productId} className="flex gap-4 p-4 sm:p-5" data-testid="cart-page-line">
                    <ProductImage product={p} className="h-20 w-20 shrink-0 rounded-2xl sm:h-24 sm:w-24" />
                    <div className="flex min-w-0 flex-1 flex-col justify-between gap-2 sm:flex-row sm:items-center">
                      <div className="min-w-0">
                        <p className="text-xs font-medium" style={{ color: CATEGORY_BY_ID[p.category].color }}>{CATEGORY_BY_ID[p.category].name}</p>
                        <p className="truncate font-semibold">{p.name}</p>
                        <p className="tabular text-sm text-ink-500">{formatUZS(p.price)} {p.unit === 'kg' ? '/ kg' : `· ${p.volume}`}</p>
                      </div>
                      <div className="flex items-center justify-between gap-4 sm:justify-end">
                        <QtyStepper product={p} value={l.qty} onChange={(v) => setQty(p, v)} size="sm" />
                        <p className="tabular w-32 text-right font-bold">{formatUZS(p.price * l.qty)}</p>
                        <button onClick={() => remove(p.id)} className="grid h-9 w-9 place-items-center rounded-lg text-ink-400 hover:bg-red-50 hover:text-red-600" aria-label={`Remove ${p.name}`}>
                          <Trash2 size={17} />
                        </button>
                      </div>
                    </div>
                  </li>
                )
              })}
            </ul>
            <aside className="h-fit space-y-4 rounded-3xl bg-white p-6 ring-1 ring-ink-100 lg:sticky lg:top-24">
              <h2 className="text-lg font-bold">Summary</h2>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between"><span className="text-ink-500">Items</span><span className="tabular">{items}</span></div>
                <div className="flex justify-between"><span className="text-ink-500">Subtotal</span><span className="tabular font-semibold">{formatUZS(subtotal)}</span></div>
                <div className="flex justify-between"><span className="text-ink-500">Courier delivery</span><span className="tabular">{subtotal >= DELIVERY_OPTIONS.standard.freeFrom! ? 'Free' : `from ${formatUZS(DELIVERY_OPTIONS.standard.fee)}`}</span></div>
              </div>
              {missing.length > 0 && <p className="rounded-xl bg-amber-50 p-3 text-xs text-amber-800">{missing.length} item(s) are no longer sold and will be skipped.</p>}
              <div className="flex items-baseline justify-between border-t border-ink-100 pt-4">
                <span className="font-semibold">Total</span>
                <span className="tabular font-display text-2xl font-extrabold">{formatUZS(subtotal)}</span>
              </div>
              <button onClick={() => navigate('/checkout')} className="btn-primary w-full">Checkout <ArrowRight size={17} /></button>
              <p className="text-center text-xs text-ink-400">Your cart is saved on this device.</p>
            </aside>
          </div>
        )}
      </main>
    </div>
  )
}
