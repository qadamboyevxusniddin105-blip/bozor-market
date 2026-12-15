import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { CartLine, Product } from '../types.ts'
import { qtyStep } from '../lib/pricing.ts'

interface CartState {
  lines: CartLine[]
  add: (p: Product, qty?: number) => number
  setQty: (p: Product, qty: number) => void
  remove: (productId: string) => void
  clear: () => void
}

const round = (n: number) => Math.round(n * 10) / 10

export const useCart = create<CartState>()(
  persist(
    (set, get) => ({
      lines: [],
      /** Adds qty (clamped to stock). Returns the quantity actually added. */
      add(p, qty = qtyStep(p)) {
        const existing = get().lines.find((l) => l.productId === p.id)
        const current = existing?.qty ?? 0
        const next = round(Math.min(p.stock, current + qty))
        const added = round(next - current)
        if (added <= 0) return 0
        set({
          lines: existing
            ? get().lines.map((l) => (l.productId === p.id ? { ...l, qty: next } : l))
            : [...get().lines, { productId: p.id, qty: next }],
        })
        return added
      },
      setQty(p, qty) {
        const q = round(Math.min(p.stock, qty))
        if (q <= 0) return get().remove(p.id)
        set({ lines: get().lines.map((l) => (l.productId === p.id ? { ...l, qty: q } : l)) })
      },
      remove(productId) {
        set({ lines: get().lines.filter((l) => l.productId !== productId) })
      },
      clear() {
        set({ lines: [] })
      },
    }),
    { name: 'bozor-cart-v1', version: 1 },
  ),
)

export function cartTotals(lines: CartLine[], byId: Record<string, Product>) {
  let subtotal = 0
  let items = 0
  for (const l of lines) {
    const p = byId[l.productId]
    if (!p) continue
    subtotal += p.price * l.qty
    items += p.unit === 'kg' ? 1 : l.qty
  }
  return { subtotal: Math.round(subtotal), items }
}
