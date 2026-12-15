import { CheckCircle2, Clock, Footprints, Home, Info, MapPin, Package, Phone } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { PageHeader } from '../components/ui/PageHeader.tsx'
import { getOrder } from '../services/orders.ts'
import { DELIVERY_OPTIONS, PAYMENT_OPTIONS } from '../lib/pricing.ts'
import { formatUZS } from '../data/catalog.ts'
import type { Order } from '../types.ts'

const STATUS_LABEL: Record<Order['status'], string> = {
  received: 'Order received',
  pending_payment: 'Awaiting payment',
  confirmed: 'Confirmed',
  cancelled: 'Cancelled',
}

export default function OrderPage() {
  const { id } = useParams()
  const [order, setOrder] = useState<Order | null | undefined>(undefined)
  useEffect(() => {
    if (id) void getOrder(id).then(setOrder)
  }, [id])

  if (order === undefined) return <div className="min-h-full bg-ink-50"><PageHeader /></div>
  if (!order)
    return (
      <div className="min-h-full bg-ink-50">
        <PageHeader />
        <div className="mx-auto max-w-lg px-6 py-24 text-center">
          <h1 className="text-2xl font-bold">Order not found</h1>
          <p className="mt-2 text-ink-500">We couldn’t find this order on this device.</p>
          <Link to="/" className="btn-primary mt-6">Main menu</Link>
        </div>
      </div>
    )

  const d = DELIVERY_OPTIONS[order.delivery]
  return (
    <div className="min-h-full bg-ink-50">
      <PageHeader />
      <main className="mx-auto max-w-3xl px-4 py-10 sm:px-6 sm:py-14">
        <div className="rounded-3xl bg-white p-7 text-center ring-1 ring-ink-100 sm:p-10 animate-fade-up">
          <div className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-brand-50 text-brand-600">
            <CheckCircle2 size={34} />
          </div>
          <p className="mt-5 text-sm font-semibold uppercase tracking-widest text-brand-600">{STATUS_LABEL[order.status]}</p>
          <h1 className="mt-1 text-3xl font-bold" data-testid="order-number">Order {order.number}</h1>
          <p className="mt-2 text-ink-500">
            Thank you, {order.customer.fullName.split(' ')[0]}! {order.delivery === 'pickup' ? 'We’ll text you when it’s ready for pickup.' : `Estimated delivery: ${d.eta.toLowerCase()}.`}
          </p>
          {order.source === 'local' && (
            <p className="mx-auto mt-5 flex max-w-lg items-start gap-2 rounded-2xl bg-amber-50 p-4 text-left text-sm text-amber-900">
              <Info size={17} className="mt-0.5 shrink-0" />
              Demo mode: this order was validated and saved in your browser only. Connect Supabase (see README) for orders to reach the store.
            </p>
          )}
        </div>

        <div className="mt-6 grid gap-6 sm:grid-cols-2">
          <section className="rounded-3xl bg-white p-6 ring-1 ring-ink-100">
            <h2 className="font-bold">Delivery</h2>
            <ul className="mt-4 space-y-3 text-sm text-ink-600">
              <li className="flex gap-2"><Package size={16} className="mt-0.5 shrink-0 text-brand-600" /> {d.label}</li>
              <li className="flex gap-2"><Clock size={16} className="mt-0.5 shrink-0 text-brand-600" /> {d.eta}</li>
              {order.address && (
                <li className="flex gap-2"><MapPin size={16} className="mt-0.5 shrink-0 text-brand-600" /> {order.address.street}{order.address.apartment ? `, ${order.address.apartment}` : ''}, {order.address.district}, Tashkent</li>
              )}
              <li className="flex gap-2"><Phone size={16} className="mt-0.5 shrink-0 text-brand-600" /> {order.customer.phone}</li>
            </ul>
          </section>
          <section className="rounded-3xl bg-white p-6 ring-1 ring-ink-100">
            <h2 className="font-bold">Payment</h2>
            <p className="mt-4 text-sm text-ink-600">{PAYMENT_OPTIONS[order.payment].label}</p>
            <div className="mt-4 space-y-1.5 border-t border-ink-100 pt-4 text-sm">
              <div className="flex justify-between"><span className="text-ink-500">Subtotal</span><span className="tabular">{formatUZS(order.subtotal)}</span></div>
              <div className="flex justify-between"><span className="text-ink-500">Delivery</span><span className="tabular">{order.deliveryFee ? formatUZS(order.deliveryFee) : 'Free'}</span></div>
              <div className="flex justify-between pt-1 text-base font-bold"><span>Total</span><span className="tabular">{formatUZS(order.total)}</span></div>
            </div>
          </section>
        </div>

        <section className="mt-6 rounded-3xl bg-white p-6 ring-1 ring-ink-100">
          <h2 className="font-bold">Items</h2>
          <ul className="mt-3 divide-y divide-ink-100 text-sm">
            {order.lines.map((l) => (
              <li key={l.productId} className="flex justify-between gap-4 py-2.5">
                <span>{l.name} <span className="text-ink-400">× {l.unit === 'kg' ? `${l.qty} kg` : l.qty}</span></span>
                <span className="tabular font-medium">{formatUZS(l.price * l.qty)}</span>
              </li>
            ))}
          </ul>
        </section>

        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link to="/store" className="btn-primary"><Footprints size={17} /> Keep shopping</Link>
          <Link to="/" className="btn-ghost"><Home size={17} /> Main menu</Link>
        </div>
      </main>
    </div>
  )
}
