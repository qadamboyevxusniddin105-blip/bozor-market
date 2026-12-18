import { Barcode, Check, PackageCheck, ShoppingBasket, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useUI } from '../../store/ui.ts'
import { useCatalog } from '../../store/catalog.ts'
import { useCart } from '../../store/cart.ts'
import { CATEGORY_BY_ID, formatUZS, unitLabel } from '../../data/catalog.ts'
import { formatQty, qtyStep } from '../../lib/pricing.ts'
import { getProductImage } from '../../lib/packshot.ts'
import { ProductImage } from '../ui/ProductImage.tsx'
import { QtyStepper } from '../ui/QtyStepper.tsx'

export function ProductPanel() {
  const id = useUI((s) => s.selectedId)
  const select = useUI((s) => s.select)
  const toast = useUI((s) => s.toast)
  const p = useCatalog((s) => (id ? s.byId[id] : null))
  const inCart = useCart((s) => s.lines.find((l) => l.productId === id)?.qty ?? 0)
  const add = useCart((s) => s.add)
  const [qty, setQty] = useState(1)
  const [justAdded, setJustAdded] = useState(false)

  useEffect(() => {
    if (p) setQty(qtyStep(p))
    setJustAdded(false)
  }, [p?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!p) return null
  const cat = CATEGORY_BY_ID[p.category]
  const available = Math.max(0, p.stock - inCart)
  const low = available > 0 && available <= 10

  const onAdd = () => {
    const added = add(p, qty)
    if (added > 0) {
      setJustAdded(true)
      toast({ title: 'Added to cart', body: `${p.name} · ${formatQty(p, added)}`, image: getProductImage(p) })
      setTimeout(() => setJustAdded(false), 1400)
    } else toast({ title: 'Stock limit reached', body: `You already have all ${p.stock} available.` })
  }

  return (
    <aside
      className="absolute inset-x-0 bottom-0 z-40 max-h-[82vh] overflow-y-auto rounded-t-3xl bg-white shadow-2xl shadow-black/40 animate-fade-up sm:inset-x-auto sm:bottom-auto sm:right-4 sm:top-[132px] sm:w-[380px] sm:rounded-3xl sm:animate-slide-in short:top-[52px] short:right-[max(0.5rem,env(safe-area-inset-right))] short:max-h-[calc(100dvh-60px)] short:w-[340px] short:rounded-2xl"
      data-testid="product-panel"
      onMouseDown={(e) => e.stopPropagation()}
    >
      <div className="relative">
        <ProductImage product={p} className="h-44 w-full sm:h-64 short:h-32" />
        <button onClick={() => select(null)} className="absolute right-3 top-3 grid h-9 w-9 place-items-center rounded-full bg-white/90 text-ink-700 shadow-md transition hover:bg-white" aria-label="Close product details">
          <X size={18} />
        </button>
        <span className="absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-full bg-white/90 px-2.5 py-1 text-[11px] font-semibold text-ink-700 shadow-sm">
          <span className="h-1.5 w-1.5 rounded-full" style={{ background: cat.color }} />
          {cat.name}
        </span>
      </div>
      <div className="space-y-4 p-5">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-brand-600">{p.brand}</p>
          <h2 className="mt-0.5 text-xl font-bold leading-snug text-ink-950">{p.name}</h2>
          <p className="text-sm text-ink-500">{p.volume}</p>
        </div>
        <div className="flex items-end justify-between">
          <p className="tabular font-display text-[28px] font-extrabold leading-none text-ink-950" data-testid="panel-price">
            {formatUZS(p.price)}
            <span className="ml-1 text-sm font-semibold text-ink-400">{unitLabel(p)}</span>
          </p>
          <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold ${available === 0 ? 'bg-red-50 text-red-600' : low ? 'bg-amber-50 text-amber-700' : 'bg-brand-50 text-brand-700'}`}>
            <PackageCheck size={13} />
            {available === 0 ? 'Out of stock' : low ? `Only ${p.unit === 'kg' ? `${available} kg` : available} left` : 'In stock'}
          </span>
        </div>
        <p className="text-[14px] leading-relaxed text-ink-600">{p.description}</p>
        <dl className="grid grid-cols-2 gap-2 text-xs">
          <div className="rounded-xl bg-ink-50 px-3 py-2">
            <dt className="text-ink-400">Barcode</dt>
            <dd className="mt-0.5 flex items-center gap-1 font-mono font-medium text-ink-800">
              <Barcode size={13} /> {p.barcode}
            </dd>
          </div>
          <div className="rounded-xl bg-ink-50 px-3 py-2">
            <dt className="text-ink-400">Stock</dt>
            <dd className="mt-0.5 font-medium text-ink-800">
              {p.stock} {p.unit === 'kg' ? 'kg' : 'pcs'} in store
            </dd>
          </div>
        </dl>
        {inCart > 0 && (
          <p className="text-xs font-medium text-brand-700">
            <Check size={13} className="mr-1 inline" />
            {formatQty(p, inCart)} already in your cart
          </p>
        )}
        <div className="flex items-center gap-3 pt-1">
          <QtyStepper product={p} value={qty} onChange={(v) => setQty(Math.max(qtyStep(p), Math.min(v, Math.max(qtyStep(p), available))))} />
          <button onClick={onAdd} disabled={available === 0} className="btn-primary flex-1" data-testid="add-to-cart">
            {justAdded ? <Check size={18} /> : <ShoppingBasket size={18} />}
            {justAdded ? 'Added' : 'Add to cart'}
          </button>
        </div>
      </div>
    </aside>
  )
}
