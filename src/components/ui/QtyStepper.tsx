import { Minus, Plus } from 'lucide-react'
import type { Product } from '../../types.ts'
import { formatQty, qtyStep } from '../../lib/pricing.ts'

export function QtyStepper({
  product,
  value,
  onChange,
  size = 'md',
  dark = false,
}: {
  product: Product
  value: number
  onChange: (v: number) => void
  size?: 'sm' | 'md'
  dark?: boolean
}) {
  const step = qtyStep(product)
  const btn = size === 'sm' ? 'h-8 w-8' : 'h-10 w-10'
  const base = dark ? 'bg-white/10 text-white hover:bg-white/20' : 'bg-ink-100 text-ink-800 hover:bg-ink-200'
  return (
    <div className="inline-flex items-center gap-1">
      <button type="button" aria-label="Decrease quantity" className={`${btn} ${base} grid place-items-center rounded-lg transition active:scale-95`} onClick={() => onChange(Math.round((value - step) * 10) / 10)}>
        <Minus size={16} />
      </button>
      <span className={`tabular min-w-[64px] text-center text-sm font-semibold ${dark ? 'text-white' : 'text-ink-900'}`}>{formatQty(product, value)}</span>
      <button
        type="button"
        aria-label="Increase quantity"
        disabled={value + step > product.stock}
        className={`${btn} ${base} grid place-items-center rounded-lg transition active:scale-95 disabled:opacity-40`}
        onClick={() => onChange(Math.round((value + step) * 10) / 10)}
      >
        <Plus size={16} />
      </button>
    </div>
  )
}
