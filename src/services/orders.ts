import type { CartLine, CustomerInfo, DeliveryAddress, DeliveryMethod, Order, PaymentMethod, Product } from '../types.ts'
import { getSupabase, isSupabaseConfigured } from '../lib/supabase.ts'
import { deliveryFee } from '../lib/pricing.ts'

export interface OrderDraft {
  customer: CustomerInfo
  address: DeliveryAddress | null
  delivery: DeliveryMethod
  payment: PaymentMethod
  lines: CartLine[]
}

export class OrderError extends Error {}

const LOCAL_KEY = 'bozor-orders-v1'

function readLocal(): Order[] {
  try {
    return JSON.parse(localStorage.getItem(LOCAL_KEY) ?? '[]') as Order[]
  } catch {
    return []
  }
}

function orderNumber() {
  const d = new Date()
  const ymd = `${String(d.getFullYear()).slice(2)}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`
  return `BZ-${ymd}-${Math.floor(1000 + Math.random() * 9000)}`
}

/**
 * Places an order.
 * - With Supabase: calls the `place_order` RPC which re-prices every line from the database,
 *   checks and decrements stock in one transaction and computes the delivery fee server-side.
 * - Without Supabase: validates against the bundled catalog and stores the order in this browser only.
 */
export async function placeOrder(draft: OrderDraft, byId: Record<string, Product>): Promise<Order> {
  if (!draft.lines.length) throw new OrderError('Your cart is empty.')

  const sb = await getSupabase()
  if (sb) {
    const { data, error } = await sb.rpc('place_order', {
      p_customer: draft.customer,
      p_address: draft.address,
      p_delivery: draft.delivery,
      p_payment: draft.payment,
      p_items: draft.lines.map((l) => ({ product_id: l.productId, qty: l.qty })),
    })
    if (error) throw new OrderError(error.message)
    return mapRemoteOrder(data)
  }

  const lines = draft.lines.map((l) => {
    const p = byId[l.productId]
    if (!p) throw new OrderError('A product in your cart is no longer available.')
    if (l.qty > p.stock) throw new OrderError(`Only ${p.stock} × ${p.name} left in stock.`)
    return { productId: p.id, name: p.name, price: p.price, qty: l.qty, unit: p.unit }
  })
  const subtotal = Math.round(lines.reduce((s, l) => s + l.price * l.qty, 0))
  const fee = deliveryFee(draft.delivery, subtotal)
  const order: Order = {
    id: crypto.randomUUID(),
    number: orderNumber(),
    createdAt: new Date().toISOString(),
    status: 'received',
    customer: draft.customer,
    address: draft.address,
    delivery: draft.delivery,
    payment: draft.payment,
    lines,
    subtotal,
    deliveryFee: fee,
    total: subtotal + fee,
    source: 'local',
  }
  localStorage.setItem(LOCAL_KEY, JSON.stringify([order, ...readLocal()].slice(0, 30)))
  return order
}

export async function getOrder(id: string): Promise<Order | null> {
  const local = readLocal().find((o) => o.id === id)
  if (local) return local
  if (!isSupabaseConfigured) return null
  const sb = await getSupabase()
  const { data, error } = await sb!.rpc('get_order', { p_id: id })
  if (error || !data) return null
  return mapRemoteOrder(data)
}

export function recentLocalOrders(): Order[] {
  return readLocal()
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function mapRemoteOrder(r: any): Order {
  const order: Order = {
    id: r.id,
    number: r.number,
    createdAt: r.created_at,
    status: r.status,
    customer: r.customer,
    address: r.address,
    delivery: r.delivery,
    payment: r.payment,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    lines: (r.lines ?? []).map((l: any) => ({ productId: l.product_id, name: l.name, price: Number(l.price_uzs), qty: Number(l.qty), unit: l.unit })),
    subtotal: Number(r.subtotal_uzs),
    deliveryFee: Number(r.delivery_fee_uzs),
    total: Number(r.total_uzs),
    source: 'supabase',
  }
  // cache so the confirmation page works offline / after refresh
  localStorage.setItem(LOCAL_KEY, JSON.stringify([order, ...readLocal().filter((o) => o.id !== order.id)].slice(0, 30)))
  return order
}
