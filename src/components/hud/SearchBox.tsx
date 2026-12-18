import { MapPin, Plus, Search, X } from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import { useCatalog } from '../../store/catalog.ts'
import { CATEGORY_BY_ID, formatUZS, unitLabel } from '../../data/catalog.ts'
import { ProductImage } from '../ui/ProductImage.tsx'
import { quickAddProduct } from '../scene/Player.tsx'

function normalise(s: string) {
  return s.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[ʻ'`’]/g, '')
}

export function SearchBox({ onFind }: { onFind: (productId: string) => void }) {
  const products = useCatalog((s) => s.products)
  const [q, setQ] = useState('')
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)

  const results = useMemo(() => {
    const terms = normalise(q).split(/\s+/).filter(Boolean)
    if (!terms.length) return []
    return products
      .map((p) => {
        const hay = normalise(`${p.name} ${p.brand} ${CATEGORY_BY_ID[p.category].name} ${CATEGORY_BY_ID[p.category].nameUz} ${p.pack.sub ?? ''} ${p.barcode}`)
        if (!terms.every((t) => hay.includes(t))) return null
        const score = (normalise(p.name).startsWith(terms[0]) ? 0 : 1) + (normalise(p.brand).startsWith(terms[0]) ? 0 : 0.5)
        return { p, score }
      })
      .filter((x): x is { p: (typeof products)[number]; score: number } => !!x)
      .sort((a, b) => a.score - b.score)
      .slice(0, 7)
      .map((x) => x.p)
  }, [q, products])

  const choose = (id: string) => {
    onFind(id)
    setOpen(false)
    inputRef.current?.blur()
  }

  return (
    <div className="relative">
      <div className="glass flex h-12 items-center gap-2 rounded-2xl px-3.5 text-white short:h-10 short:rounded-xl shadow-2xl shadow-black/20 focus-within:ring-2 focus-within:ring-brand-400/60">
        <Search size={18} className="shrink-0 text-white/60" />
        <input
          ref={inputRef}
          value={q}
          onChange={(e) => {
            setQ(e.target.value)
            setActive(0)
            setOpen(true)
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 150)}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown') setActive((a) => Math.min(results.length - 1, a + 1))
            else if (e.key === 'ArrowUp') setActive((a) => Math.max(0, a - 1))
            else if (e.key === 'Enter' && results[active]) choose(results[active].id)
            else if (e.key === 'Escape') inputRef.current?.blur()
            e.stopPropagation()
          }}
          placeholder="Search products, brands, categories…"
          className="h-full min-w-0 flex-1 bg-transparent text-[15px] text-white outline-none placeholder:text-white/45"
          aria-label="Search products"
          data-testid="search-input"
        />
        {q && (
          <button onClick={() => setQ('')} className="grid h-7 w-7 place-items-center rounded-lg text-white/60 hover:bg-white/10" aria-label="Clear search">
            <X size={16} />
          </button>
        )}
      </div>
      {open && q.trim() && (
        <div className="absolute inset-x-0 top-14 overflow-hidden rounded-2xl bg-white short:right-auto short:top-12 short:w-[min(420px,calc(100vw-280px))] short:min-w-full shadow-2xl shadow-black/30 ring-1 ring-black/5 animate-pop">
          {results.length === 0 ? (
            <p className="px-4 py-5 text-sm text-ink-500">No products match “{q}”.</p>
          ) : (
            <ul className="max-h-[60vh] overflow-auto py-1.5 short:max-h-[calc(100dvh-64px)]" role="listbox">
              {results.map((p, i) => (
                <li
                  key={p.id}
                  role="option"
                  aria-selected={i === active}
                  onMouseEnter={() => setActive(i)}
                  onMouseDown={(e) => e.preventDefault()}
                  className={`flex items-center gap-3 px-2.5 py-2 ${i === active ? 'bg-ink-50' : ''}`}
                >
                  <button className="flex min-w-0 flex-1 items-center gap-3 text-left" onClick={() => choose(p.id)} data-testid="search-result">
                    <ProductImage product={p} className="h-12 w-12 shrink-0 rounded-xl" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold text-ink-900">{p.name}</span>
                      <span className="block truncate text-xs text-ink-500">
                        {p.volume} · {CATEGORY_BY_ID[p.category].name}
                      </span>
                    </span>
                    <span className="tabular shrink-0 text-right text-sm font-bold text-ink-900">
                      {formatUZS(p.price)}
                      <span className="block text-[11px] font-medium text-ink-400">{unitLabel(p)}</span>
                    </span>
                  </button>
                  <button title="Show on the shelf" onClick={() => choose(p.id)} className="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-brand-700 hover:bg-brand-50" aria-label={`Find ${p.name} in store`}>
                    <MapPin size={17} />
                  </button>
                  <button title="Add to cart" onClick={() => quickAddProduct(p)} className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-brand-600 text-white hover:bg-brand-700" aria-label={`Add ${p.name} to cart`}>
                    <Plus size={17} />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  )
}
