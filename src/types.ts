export type CategoryId =
  | 'drinks' | 'water' | 'juices' | 'dairy' | 'snacks' | 'sweets'
  | 'bakery' | 'fruits' | 'vegetables' | 'meat' | 'grocery' | 'household'

/** Physical packaging used to build the 3D model and the product packshot. */
export type PackShape =
  | 'can' | 'bottle' | 'glass' | 'carton' | 'box' | 'bag' | 'jar' | 'tub' | 'tube'
  | 'bar' | 'jug' | 'pack' | 'tray' | 'loaf' | 'flatbread' | 'sausage'
  | 'round' | 'long' | 'cone' | 'banana' | 'grapes' | 'greens'

export interface PackSpec {
  shape: PackShape
  /** width, height, depth in metres */
  size: [number, number, number]
  /** primary, secondary, accent */
  colors: [string, string, string]
  /** large text printed on the pack (defaults to brand) */
  text?: string
  /** small variant line printed on the pack */
  sub?: string
}

export interface Product {
  id: string
  name: string
  brand: string
  category: CategoryId
  /** price in UZS (per piece, or per kg when unit === 'kg') */
  price: number
  unit: 'pcs' | 'kg'
  volume: string
  /** remote image URL; when null a packshot is rendered from `pack` */
  image: string | null
  description: string
  stock: number
  barcode: string
  pack: PackSpec
}

export interface Category {
  id: CategoryId
  name: string
  nameUz: string
  color: string
}

export interface CartLine {
  productId: string
  qty: number
}

export type DeliveryMethod = 'standard' | 'express' | 'pickup'
export type PaymentMethod = 'cash' | 'card_on_delivery' | 'payme' | 'click'

export interface CustomerInfo {
  fullName: string
  phone: string
  email: string
}

export interface DeliveryAddress {
  district: string
  street: string
  apartment: string
  comment: string
}

export interface OrderLine {
  productId: string
  name: string
  price: number
  qty: number
  unit: 'pcs' | 'kg'
}

export interface Order {
  id: string
  number: string
  createdAt: string
  status: 'received' | 'pending_payment' | 'confirmed' | 'cancelled'
  customer: CustomerInfo
  address: DeliveryAddress | null
  delivery: DeliveryMethod
  payment: PaymentMethod
  lines: OrderLine[]
  subtotal: number
  deliveryFee: number
  total: number
  /** where the order was stored */
  source: 'supabase' | 'local'
}
