import { Clock, Database, MapPin, Phone, Truck, X } from 'lucide-react'
import { STORE_INFO } from '../../data/catalog.ts'
import { useUI, type Quality } from '../../store/ui.ts'
import { useCatalog } from '../../store/catalog.ts'
import type { Layout } from '../../three/layout.ts'

export function InfoModal({ layout }: { layout: Layout }) {
  const open = useUI((s) => s.infoOpen)
  const setOpen = useUI((s) => s.setInfoOpen)
  const quality = useUI((s) => s.quality)
  const setQuality = useUI((s) => s.setQuality)
  const source = useCatalog((s) => s.source)
  const products = useCatalog((s) => s.products)
  if (!open) return null
  const rows = [
    { icon: MapPin, label: 'Address', value: STORE_INFO.address },
    { icon: Clock, label: 'Opening hours', value: STORE_INFO.hours },
    { icon: Phone, label: 'Phone', value: STORE_INFO.phone },
    { icon: Truck, label: 'Delivery', value: `${STORE_INFO.deliveryZone} · from 45 minutes` },
  ]
  return (
    <div className="absolute inset-0 z-[70] grid place-items-center bg-black/50 p-4 backdrop-blur-sm" onClick={() => setOpen(false)} data-hud>
      <div className="w-full max-w-lg overflow-hidden rounded-3xl bg-white shadow-2xl animate-pop" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Store information">
        <div className="relative bg-brand-900 px-6 pb-6 pt-7 text-white">
          <button onClick={() => setOpen(false)} className="absolute right-4 top-4 grid h-9 w-9 place-items-center rounded-full bg-white/10 hover:bg-white/20" aria-label="Close">
            <X size={18} />
          </button>
          <p className="text-xs font-semibold uppercase tracking-widest text-sun-400">Store information</p>
          <h2 className="mt-1 text-2xl font-bold">{STORE_INFO.name} · Yunusobod</h2>
          <p className="mt-1 text-sm text-white/60">{products.length} products · {layout.stats.items.toLocaleString('en-US')} items on display</p>
        </div>
        <div className="space-y-5 p-6">
          <ul className="space-y-3">
            {rows.map((r) => (
              <li key={r.label} className="flex gap-3">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-700">
                  <r.icon size={17} />
                </span>
                <span>
                  <span className="block text-xs text-ink-400">{r.label}</span>
                  <span className="block text-sm font-medium">{r.value}</span>
                </span>
              </li>
            ))}
          </ul>
          <div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-ink-400">Graphics quality</p>
            <div className="grid grid-cols-3 gap-1 rounded-xl bg-ink-100 p-1">
              {(['low', 'medium', 'high'] as Quality[]).map((q) => (
                <button
                  key={q}
                  onClick={() => setQuality(q)}
                  className={`rounded-lg py-2 text-sm font-semibold capitalize transition ${quality === q ? 'bg-white text-ink-900 shadow' : 'text-ink-500 hover:text-ink-800'}`}
                >
                  {q}
                </button>
              ))}
            </div>
            <p className="mt-2 text-xs text-ink-400">High adds ambient occlusion, bloom and sharper shadows. Use Low on older phones.</p>
          </div>
          <p className="flex items-center gap-2 rounded-xl bg-ink-50 px-3 py-2 text-xs text-ink-500">
            <Database size={14} />
            Catalog source: <b className="text-ink-700">{source === 'supabase' ? 'Supabase (live)' : 'Bundled demo catalog'}</b>
          </p>
        </div>
      </div>
    </div>
  )
}
