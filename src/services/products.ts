import type { Product } from '../types.ts'
import { getSupabase } from '../lib/supabase.ts'

interface ProductRow {
  id: string
  name: string
  brand: string
  category: Product['category']
  price_uzs: number
  unit: Product['unit']
  volume: string
  image_url: string | null
  description: string
  stock: number
  barcode: string
  pack: Product['pack']
}

export function rowToProduct(r: ProductRow): Product {
  return {
    id: r.id,
    name: r.name,
    brand: r.brand,
    category: r.category,
    price: Number(r.price_uzs),
    unit: r.unit,
    volume: r.volume,
    image: r.image_url,
    description: r.description,
    stock: r.stock,
    barcode: r.barcode,
    pack: r.pack,
  }
}

export async function fetchProducts(): Promise<Product[]> {
  const sb = await getSupabase()
  if (!sb) return []
  const { data, error } = await sb
    .from('products')
    .select('id,name,brand,category,price_uzs,unit,volume,image_url,description,stock,barcode,pack')
    .eq('is_active', true)
    .order('category')
  if (error) throw error
  return (data as ProductRow[]).map(rowToProduct)
}
