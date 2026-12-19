import { AlertCircle, Banknote, CreditCard, Loader2, Lock, MapPin, ShieldCheck, Smartphone, Store, Truck, Zap } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { PageHeader } from '../components/ui/PageHeader.tsx'
import { ProductImage } from '../components/ui/ProductImage.tsx'
import { useCart, cartTotals } from '../store/cart.ts'
import { useCatalog } from '../store/catalog.ts'
import { formatUZS } from '../data/catalog.ts'
import { DELIVERY_OPTIONS, PAYMENT_OPTIONS, deliveryFee, formatQty } from '../lib/pricing.ts'
import { placeOrder } from '../services/orders.ts'
import { onlinePaymentStatus, startOnlinePayment, type OnlineProvider } from '../services/payments.ts'
import type { DeliveryMethod, PaymentMethod } from '../types.ts'
import { isSupabaseConfigured } from '../lib/supabase.ts'
import { formatPhone } from '../lib/phone.ts'
import { useAuth } from '../store/auth.ts'

const DISTRICTS = [
  'Bektemir', 'Chilonzor', 'Mirobod', "Mirzo Ulug'bek", 'Olmazor', 'Sergeli', 'Shayxontohur',
  'Uchtepa', 'Yakkasaroy', 'Yangihayot', 'Yashnobod', 'Yunusobod',
]

const DELIVERY_ICONS = { standard: Truck, express: Zap, pickup: Store }
const PAYMENT_ICONS = { cash: Banknote, card_on_delivery: CreditCard, payme: Smartphone, click: Smartphone }

type Errors = Partial<Record<'fullName' | 'phone' | 'email' | 'district' | 'street' | 'form', string>>

export default function CheckoutPage() {
  const lines = useCart((s) => s.lines)
  const clear = useCart((s) => s.clear)
  const byId = useCatalog((s) => s.byId)
  const decrementStock = useCatalog((s) => s.decrementStock)
  const navigate = useNavigate()
  const online = onlinePaymentStatus()

  const [fullName, setFullName] = useState('')
  const [phone, setPhone] = useState('+998 ')
  const [email, setEmail] = useState('')
  const [delivery, setDelivery] = useState<DeliveryMethod>('standard')
  const [district, setDistrict] = useState('')
  const [street, setStreet] = useState('')
  const [apartment, setApartment] = useState('')
  const [comment, setComment] = useState('')
  const [payment, setPayment] = useState<PaymentMethod>('cash')
  const [attempted, setAttempted] = useState(false)
  // signed-in shoppers: prefill contact details from the account
  const profile = useAuth((s) => s.profile)
  useEffect(() => {
    if (!profile) return
    setFullName((v) => v || `${profile.firstName} ${profile.lastName}`)
    setPhone((v) => (v.replace(/\D/g, '').length > 3 ? v : profile.phone))
    setEmail((v) => v || profile.email)
  }, [profile])
  const [formError, setFormError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const valid = lines.filter((l) => byId[l.productId])
  const { subtotal, items } = cartTotals(valid, byId)
  const fee = deliveryFee(delivery, subtotal)
  const total = subtotal + fee

  const stockIssues = useMemo(() => valid.filter((l) => l.qty > byId[l.productId].stock), [valid, byId])

  const validate = (): Errors => {
    const e: Errors = {}
    if (fullName.trim().length < 2) e.fullName = 'Enter your full name'
    if (phone.replace(/\D/g, '').length !== 12) e.phone = 'Enter a valid Uzbek number: +998 XX XXX XX XX'
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) e.email = 'Enter a valid email or leave it empty'
    if (delivery !== 'pickup') {
      if (!district) e.district = 'Choose your district'
      if (street.trim().length < 4) e.street = 'Enter street and house number'
    }
    return e
  }

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const errors: Errors = useMemo(() => ({ ...(attempted ? validate() : {}), ...(formError ? { form: formError } : {}) }), [attempted, formError, fullName, phone, email, delivery, district, street])

  const submit = async (ev: React.FormEvent) => {
    ev.preventDefault()
    setAttempted(true)
    setFormError(null)
    const e = validate()
    if (Object.keys(e).length) {
      await new Promise((r) => requestAnimationFrame(r))
      document.querySelector('[aria-invalid="true"]')?.scrollIntoView({ behavior: 'smooth', block: 'center' })
      return
    }
    if (PAYMENT_OPTIONS[payment].online && !online.available) {
      setFormError(online.reason ?? 'Online payment unavailable')
      return
    }
    setSubmitting(true)
    try {
      const order = await placeOrder(
        {
          customer: { fullName: fullName.trim(), phone, email: email.trim() },
          address: delivery === 'pickup' ? null : { district, street: street.trim(), apartment: apartment.trim(), comment: comment.trim() },
          delivery,
          payment,
          lines: valid,
        },
        byId,
      )
      if (order.source === 'local') decrementStock(order.lines.map((l) => ({ productId: l.productId, qty: l.qty })))
      clear()
      if (PAYMENT_OPTIONS[payment].online) {
        const url = await startOnlinePayment(order, payment as OnlineProvider)
        window.location.assign(url)
        return
      }
      navigate(`/order/${order.id}`, { replace: true })
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Could not place the order. Please try again.')
      setSubmitting(false)
    }
  }

  if (!lines.length)
    return (
      <div className="min-h-full bg-ink-50">
        <PageHeader />
        <div className="mx-auto max-w-lg px-6 py-24 text-center">
          <h1 className="text-3xl font-bold">Nothing to check out yet</h1>
          <p className="mt-2 text-ink-500">Your cart is empty — pick some products in the store first.</p>
          <Link to="/store" className="btn-primary mt-6">Enter the store</Link>
        </div>
      </div>
    )

  return (
    <div className="min-h-full bg-ink-50">
      <PageHeader back="/cart" backLabel="Back to cart" />
      <form onSubmit={submit} noValidate className="mx-auto grid max-w-6xl gap-6 px-4 py-8 sm:px-6 sm:py-12 lg:grid-cols-[1fr_380px]">
        <div className="space-y-6">
          <div>
            <h1 className="text-3xl font-bold sm:text-4xl">Checkout</h1>
            <p className="mt-1 text-ink-500">A few details and your groceries are on their way.</p>
          </div>

          {/* Contact */}
          <section className="rounded-3xl bg-white p-6 ring-1 ring-ink-100">
            <h2 className="flex items-center gap-2 text-lg font-bold"><span className="grid h-7 w-7 place-items-center rounded-full bg-brand-600 text-xs text-white">1</span> Contact details</h2>
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <label className="sm:col-span-2">
                <span className="mb-1.5 block text-sm font-medium">Full name</span>
                <input className="field" value={fullName} onChange={(e) => setFullName(e.target.value)} autoComplete="name" placeholder="Aziz Karimov" aria-invalid={!!errors.fullName} name="fullName" />
                {errors.fullName && <span className="mt-1 block text-xs text-red-600">{errors.fullName}</span>}
              </label>
              <label>
                <span className="mb-1.5 block text-sm font-medium">Phone</span>
                <input className="field tabular" value={phone} onChange={(e) => setPhone(formatPhone(e.target.value))} inputMode="tel" autoComplete="tel" aria-invalid={!!errors.phone} name="phone" />
                {errors.phone && <span className="mt-1 block text-xs text-red-600">{errors.phone}</span>}
              </label>
              <label>
                <span className="mb-1.5 block text-sm font-medium">Email <span className="font-normal text-ink-400">(optional, for the receipt)</span></span>
                <input className="field" value={email} onChange={(e) => setEmail(e.target.value)} type="email" autoComplete="email" placeholder="you@example.com" aria-invalid={!!errors.email} name="email" />
                {errors.email && <span className="mt-1 block text-xs text-red-600">{errors.email}</span>}
              </label>
            </div>
          </section>

          {/* Delivery */}
          <section className="rounded-3xl bg-white p-6 ring-1 ring-ink-100">
            <h2 className="flex items-center gap-2 text-lg font-bold"><span className="grid h-7 w-7 place-items-center rounded-full bg-brand-600 text-xs text-white">2</span> Delivery</h2>
            <div className="mt-5 grid gap-3 sm:grid-cols-3" role="radiogroup" aria-label="Delivery method">
              {(Object.keys(DELIVERY_OPTIONS) as DeliveryMethod[]).map((m) => {
                const o = DELIVERY_OPTIONS[m]
                const Icon = DELIVERY_ICONS[m]
                const f = deliveryFee(m, subtotal)
                const on = delivery === m
                return (
                  <button type="button" role="radio" aria-checked={on} key={m} onClick={() => setDelivery(m)} className={`rounded-2xl border-2 p-4 text-left transition ${on ? 'border-brand-600 bg-brand-50/60' : 'border-ink-100 hover:border-ink-200'}`} data-testid={`delivery-${m}`}>
                    <Icon size={20} className={on ? 'text-brand-700' : 'text-ink-400'} />
                    <p className="mt-2 text-sm font-semibold">{o.label}</p>
                    <p className="text-xs text-ink-500">{o.eta}</p>
                    <p className="tabular mt-2 text-sm font-bold">{f === 0 ? 'Free' : formatUZS(f)}</p>
                  </button>
                )
              })}
            </div>
            {delivery !== 'pickup' ? (
              <div className="mt-5 grid gap-4 sm:grid-cols-2">
                <label>
                  <span className="mb-1.5 block text-sm font-medium">District (Tashkent)</span>
                  <select className="field" value={district} onChange={(e) => setDistrict(e.target.value)} aria-invalid={!!errors.district} name="district">
                    <option value="">Select district…</option>
                    {DISTRICTS.map((d) => <option key={d}>{d}</option>)}
                  </select>
                  {errors.district && <span className="mt-1 block text-xs text-red-600">{errors.district}</span>}
                </label>
                <label>
                  <span className="mb-1.5 block text-sm font-medium">Street & house</span>
                  <input className="field" value={street} onChange={(e) => setStreet(e.target.value)} autoComplete="street-address" placeholder="Amir Temur ko'chasi 108" aria-invalid={!!errors.street} name="street" />
                  {errors.street && <span className="mt-1 block text-xs text-red-600">{errors.street}</span>}
                </label>
                <label>
                  <span className="mb-1.5 block text-sm font-medium">Apartment, entrance, floor <span className="font-normal text-ink-400">(optional)</span></span>
                  <input className="field" value={apartment} onChange={(e) => setApartment(e.target.value)} placeholder="Apt 24, entrance 2, floor 5" name="apartment" />
                </label>
                <label>
                  <span className="mb-1.5 block text-sm font-medium">Note for the courier <span className="font-normal text-ink-400">(optional)</span></span>
                  <input className="field" value={comment} onChange={(e) => setComment(e.target.value)} placeholder="Call when you arrive" name="comment" />
                </label>
              </div>
            ) : (
              <p className="mt-5 flex items-start gap-2 rounded-2xl bg-ink-50 p-4 text-sm text-ink-600">
                <MapPin size={17} className="mt-0.5 shrink-0 text-brand-600" /> Pick up at the customer service desk, Amir Temur ko'chasi 108. We’ll text you when your order is ready.
              </p>
            )}
          </section>

          {/* Payment */}
          <section className="rounded-3xl bg-white p-6 ring-1 ring-ink-100">
            <h2 className="flex items-center gap-2 text-lg font-bold"><span className="grid h-7 w-7 place-items-center rounded-full bg-brand-600 text-xs text-white">3</span> Payment</h2>
            <div className="mt-5 grid gap-3 sm:grid-cols-2" role="radiogroup" aria-label="Payment method">
              {(Object.keys(PAYMENT_OPTIONS) as PaymentMethod[]).map((m) => {
                const o = PAYMENT_OPTIONS[m]
                const Icon = PAYMENT_ICONS[m]
                const disabled = o.online && !online.available
                const on = payment === m
                return (
                  <button
                    type="button"
                    role="radio"
                    aria-checked={on}
                    aria-disabled={disabled}
                    key={m}
                    onClick={() => !disabled && setPayment(m)}
                    className={`flex items-start gap-3 rounded-2xl border-2 p-4 text-left transition ${on ? 'border-brand-600 bg-brand-50/60' : 'border-ink-100'} ${disabled ? 'cursor-not-allowed opacity-50' : 'hover:border-ink-200'}`}
                    data-testid={`payment-${m}`}
                  >
                    <Icon size={20} className={on ? 'text-brand-700' : 'text-ink-400'} />
                    <span>
                      <span className="block text-sm font-semibold">{o.label}{disabled && <span className="ml-2 rounded-full bg-ink-100 px-2 py-0.5 text-[10px] font-semibold uppercase text-ink-500">Not connected</span>}</span>
                      <span className="block text-xs text-ink-500">{o.description}</span>
                    </span>
                  </button>
                )
              })}
            </div>
            {!online.available && (
              <p className="mt-4 flex items-start gap-2 text-xs text-ink-500">
                <Lock size={14} className="mt-0.5 shrink-0" /> {online.reason}
              </p>
            )}
          </section>
        </div>

        {/* Summary */}
        <aside className="h-fit space-y-4 rounded-3xl bg-white p-6 ring-1 ring-ink-100 lg:sticky lg:top-24">
          <h2 className="text-lg font-bold">Order summary</h2>
          <ul className="max-h-72 space-y-3 overflow-y-auto pr-1">
            {valid.map((l) => {
              const p = byId[l.productId]
              return (
                <li key={l.productId} className="flex items-center gap-3">
                  <ProductImage product={p} className="h-12 w-12 shrink-0 rounded-xl" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{p.name}</p>
                    <p className="tabular text-xs text-ink-500">{formatQty(p, l.qty)} × {formatUZS(p.price)}</p>
                  </div>
                  <p className="tabular text-sm font-semibold">{formatUZS(p.price * l.qty)}</p>
                </li>
              )
            })}
          </ul>
          <div className="space-y-2 border-t border-ink-100 pt-4 text-sm">
            <div className="flex justify-between"><span className="text-ink-500">Items ({items})</span><span className="tabular">{formatUZS(subtotal)}</span></div>
            <div className="flex justify-between"><span className="text-ink-500">{DELIVERY_OPTIONS[delivery].label}</span><span className="tabular">{fee === 0 ? 'Free' : formatUZS(fee)}</span></div>
          </div>
          <div className="flex items-baseline justify-between border-t border-ink-100 pt-4">
            <span className="font-semibold">Total</span>
            <span className="tabular font-display text-2xl font-extrabold" data-testid="checkout-total">{formatUZS(total)}</span>
          </div>
          {stockIssues.length > 0 && (
            <p className="flex gap-2 rounded-xl bg-amber-50 p-3 text-xs text-amber-800"><AlertCircle size={15} className="shrink-0" /> Some quantities exceed current stock and will be rejected.</p>
          )}
          {errors.form && (
            <p className="flex gap-2 rounded-xl bg-red-50 p-3 text-sm text-red-700" role="alert" data-testid="checkout-error"><AlertCircle size={16} className="mt-0.5 shrink-0" /> {errors.form}</p>
          )}
          <button type="submit" disabled={submitting} className="btn-primary w-full py-3.5 text-base" data-testid="place-order">
            {submitting ? <Loader2 size={18} className="animate-spin" /> : <ShieldCheck size={18} />}
            {PAYMENT_OPTIONS[payment].online ? `Pay ${formatUZS(total)}` : `Place order · ${formatUZS(total)}`}
          </button>
          {!isSupabaseConfigured && (
            <p className="rounded-xl bg-ink-50 p-3 text-xs leading-relaxed text-ink-500">
              <b className="text-ink-700">Demo mode:</b> no Supabase backend is connected, so the order is validated and saved in this browser only — it is not sent to the store.
            </p>
          )}
        </aside>
      </form>
    </div>
  )
}
