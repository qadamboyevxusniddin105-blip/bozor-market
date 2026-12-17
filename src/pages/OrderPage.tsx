import { CheckCircle2, Clock, Footprints, Home, Info, MapPin, Package, Phone } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { PageHeader } from '../components/ui/PageHeader.tsx'
import { getOrder } from '../services/orders.ts'
import { DELIVERY_OPTIONS, PAYMENT_OPTIONS } from '../lib/pricing.ts'
import { formatUZS, STORE_INFO } from '../data/catalog.ts'
import { LAST_KASSA_KEY } from '../store/ui.ts'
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
        <div className="text-center animate-fade-up">
          <div className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-brand-50 text-brand-600">
            <CheckCircle2 size={30} />
          </div>
          <p className="mt-4 text-sm font-semibold uppercase tracking-widest text-brand-600">{STATUS_LABEL[order.status]}</p>
          <h1 className="mt-1 text-3xl font-bold" data-testid="order-number">Order {order.number}</h1>
          <p className="mt-2 text-ink-500">
            Thank you, {order.customer.fullName.split(' ')[0]}! Here is your receipt. {order.delivery === 'pickup' ? 'We’ll text you when it’s ready for pickup.' : `Estimated delivery: ${d.eta.toLowerCase()}.`}
          </p>
        </div>

        <Receipt order={order} />

        {order.source === 'local' && (
          <p className="mx-auto mt-6 flex max-w-md items-start gap-2 rounded-2xl bg-amber-50 p-4 text-left text-sm text-amber-900">
            <Info size={17} className="mt-0.5 shrink-0" />
            Demo mode: this order was validated and saved in your browser only, and the receipt is not a fiscal document. Connect Supabase (see README) for orders to reach the store.
          </p>
        )}

        <section className="mx-auto mt-6 max-w-md rounded-3xl bg-white p-6 ring-1 ring-ink-100">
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

        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link to="/store" className="btn-primary"><Footprints size={17} /> Keep shopping</Link>
          <Link to="/" className="btn-ghost"><Home size={17} /> Main menu</Link>
        </div>
      </main>
    </div>
  )
}

/* ───────────── the receipt ───────────── */

function lastKassa(order: Order): { lane: number; cashier: string } | null {
  try {
    const raw = localStorage.getItem(LAST_KASSA_KEY)
    if (!raw) return null
    const k = JSON.parse(raw) as { lane: number; cashier: string; at: number }
    // only if this order came from that trip to the till (placed within 2 hours of it)
    const placed = new Date(order.createdAt).getTime()
    return placed >= k.at && placed - k.at < 2 * 3600_000 ? k : null
  } catch {
    return null
  }
}

/** EAN-ish bars derived from the order number (decorative, not scannable). */
function Bars({ seed }: { seed: string }) {
  const bars: number[] = []
  let h = 7
  for (let i = 0; i < 46; i++) {
    h = (h * 31 + seed.charCodeAt(i % seed.length)) % 997
    bars.push(1 + (h % 3))
  }
  return (
    <div className="flex h-12 items-stretch justify-center gap-[2px]" aria-hidden>
      {bars.map((w, i) => (
        <span key={i} className={i % 2 ? 'bg-transparent' : 'bg-ink-950'} style={{ width: w * 1.5 }} />
      ))}
    </div>
  )
}

function Row({ left, right, bold = false }: { left: React.ReactNode; right: React.ReactNode; bold?: boolean }) {
  return (
    <div className={`flex items-baseline justify-between gap-3 ${bold ? 'font-bold' : ''}`}>
      <span className="min-w-0">{left}</span>
      <span className="tabular shrink-0 whitespace-nowrap">{right}</span>
    </div>
  )
}

const Rule = () => <div className="my-3 border-t-2 border-dashed border-ink-300" />

function Receipt({ order }: { order: Order }) {
  const kassa = lastKassa(order)
  const when = new Date(order.createdAt).toLocaleString('ru-RU', { timeZone: 'Asia/Tashkent', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit' })
  const units = order.lines.reduce((n, l) => n + (l.unit === 'kg' ? 1 : l.qty), 0)
  return (
    // the paper feeds out from under the printer slot
    <div className="mx-auto mt-8 max-w-md" data-testid="receipt">
      <div className="relative z-10 mx-auto h-4 w-[calc(100%+24px)] -translate-x-3 rounded-full bg-ink-900 shadow-lg shadow-black/20" aria-hidden />
      <div className="-mt-2 overflow-hidden px-2 pb-6">
        <div className="animate-print drop-shadow-[0_10px_18px_rgba(0,0,0,0.12)]">
          <div className="receipt-paper bg-[#fffdf8] px-6 pt-6 font-mono text-[13px] leading-relaxed text-ink-900 sm:px-8">
            <div className="text-center">
              <p className="font-mono text-[44px] font-black leading-none tracking-[0.35em] text-red-600" data-testid="receipt-demo">DEMO</p>
              <p className="mt-1 text-[11px] uppercase tracking-wider text-red-600/80">Haqiqiy chek emas · Not a fiscal receipt</p>
            </div>
            <Rule />
            <div className="text-center">
              <p className="text-base font-bold tracking-widest">{STORE_INFO.name.toUpperCase()}</p>
              <p className="text-[12px] text-ink-500">{STORE_INFO.address}</p>
              <p className="text-[12px] text-ink-500">Tel: {STORE_INFO.phone}</p>
            </div>
            <Rule />
            <Row left="Chek №" right={order.number} />
            <Row left="Sana / Date" right={when} />
            {kassa && <Row left="Kassa" right={`${kassa.lane} · Kassir: ${kassa.cashier}`} />}
            <Rule />
            <div className="space-y-2">
              {order.lines.map((l) => (
                <div key={l.productId}>
                  <p className="font-semibold">{l.name}</p>
                  <Row left={<span className="text-ink-500">{l.unit === 'kg' ? `${l.qty} kg` : `${l.qty} dona`} × {formatUZS(l.price)}</span>} right={formatUZS(l.price * l.qty)} />
                </div>
              ))}
            </div>
            <Rule />
            <Row left={`Mahsulotlar (${units})`} right={formatUZS(order.subtotal)} />
            <Row left="Yetkazib berish" right={order.deliveryFee ? formatUZS(order.deliveryFee) : 'Bepul'} />
            <div className="mt-2 border-t-2 border-ink-900 pt-2 text-[17px]">
              <Row bold left="JAMI / TOTAL" right={formatUZS(order.total)} />
            </div>
            <Row left="To‘lov" right={PAYMENT_OPTIONS[order.payment].label} />
            <Row left="Holati" right={STATUS_LABEL[order.status]} />
            <Rule />
            <Bars seed={order.number} />
            <p className="mt-1 text-center tracking-[0.3em]">{order.number}</p>
            <p className="mt-3 text-center font-bold">Xaridingiz uchun rahmat!</p>
            <p className="text-center text-[11px] text-ink-400">Xusniddin tomonidan yaratilgan</p>
          </div>
        </div>
      </div>
    </div>
  )
}
