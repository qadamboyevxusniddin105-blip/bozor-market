import { create } from 'zustand'
import type { Product } from '../types.ts'
import { PRODUCTS } from '../data/catalog.ts'
import { fetchProducts } from '../services/products.ts'
import { isSupabaseConfigured } from '../lib/supabase.ts'

interface CatalogState {
  products: Product[]
  byId: Record<string, Product>
  source: 'local' | 'supabase'
  status: 'ready' | 'loading' | 'error'
  error: string | null
  load: () => Promise<void>
  decrementStock: (lines: { productId: string; qty: number }[]) => void
}

const index = (list: Product[]) => Object.fromEntries(list.map((p) => [p.id, p]))

export const useCatalog = create<CatalogState>((set, get) => ({
  products: PRODUCTS,
  byId: index(PRODUCTS),
  source: 'local',
  status: isSupabaseConfigured ? 'loading' : 'ready',
  error: null,
  async load() {
    if (!isSupabaseConfigured || get().source === 'supabase') return
    try {
      const list = await fetchProducts()
      if (list.length) set({ products: list, byId: index(list), source: 'supabase', status: 'ready' })
      else set({ status: 'ready' })
    } catch (e) {
      console.error('[catalog] Supabase load failed, using bundled catalog', e)
      set({ status: 'ready', error: e instanceof Error ? e.message : String(e) })
    }
  },
  decrementStock(lines) {
    const byId = { ...get().byId }
    for (const l of lines) {
      const p = byId[l.productId]
      if (p) byId[l.productId] = { ...p, stock: Math.max(0, p.stock - l.qty) }
    }
    set({ byId, products: get().products.map((p) => byId[p.id] ?? p) })
  },
}))
