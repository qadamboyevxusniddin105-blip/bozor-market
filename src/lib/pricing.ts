import type { DeliveryMethod, PaymentMethod, Product } from '../types.ts'

export const DELIVERY_OPTIONS: Record<
  DeliveryMethod,
  { label: string; eta: string; fee: number; freeFrom: number | null; description: string }
> = {
  standard: { label: 'Courier delivery', eta: 'Within 2 hours', fee: 15000, freeFrom: 300000, description: 'Free for orders over 300 000 so\'m' },
  express: { label: 'Express delivery', eta: '45–60 minutes', fee: 25000, freeFrom: null, description: 'Priority picking and a dedicated courier' },
  pickup: { label: 'Pickup in store', eta: 'Ready in 30 minutes', fee: 0, freeFrom: null, description: 'Collect at the customer service desk' },
}

export const PAYMENT_OPTIONS: Record<PaymentMethod, { label: string; description: string; online: boolean }> = {
  cash: { label: 'Cash on delivery', description: 'Pay the courier in cash', online: false },
  card_on_delivery: { label: 'Card on delivery', description: 'Uzcard / Humo / Visa via courier terminal', online: false },
  payme: { label: 'Payme', description: 'Pay online with Payme', online: true },
  click: { label: 'Click', description: 'Pay online with Click', online: true },
}

export function deliveryFee(method: DeliveryMethod, subtotal: number): number {
  const o = DELIVERY_OPTIONS[method]
  if (o.freeFrom !== null && subtotal >= o.freeFrom) return 0
  return o.fee
}

/** Quantity step: weighed goods are sold in 0.5 kg steps. */
export function qtyStep(p: Product): number {
  return p.unit === 'kg' ? 0.5 : 1
}

export function formatQty(p: Product, qty: number): string {
  return p.unit === 'kg' ? `${qty.toLocaleString('en-US', { maximumFractionDigits: 1 })} kg` : `${qty} pcs`
}
