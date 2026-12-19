import { ArrowRight, UserRound, Clock, CreditCard, MapPin, MousePointer2, Phone, ShoppingBasket, Truck, Footprints, Store } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Logo } from '../components/ui/Logo.tsx'
import { CreatorBadge } from '../components/ui/CreatorBadge.tsx'
import { ProductImage } from '../components/ui/ProductImage.tsx'
import { CATEGORIES, STORE_INFO } from '../data/catalog.ts'
import { useCatalog } from '../store/catalog.ts'
import { enterGameScreen } from '../lib/gameScreen.ts'
import { useCart, cartTotals } from '../store/cart.ts'
import { formatUZS } from '../data/catalog.ts'
import { onlinePaymentStatus } from '../services/payments.ts'
import { useAuth } from '../store/auth.ts'

export default function HomePage() {
  const products = useCatalog((s) => s.products)
  const byId = useCatalog((s) => s.byId)
  const lines = useCart((s) => s.lines)
  const { items, subtotal } = cartTotals(lines, byId)
  const online = onlinePaymentStatus()
  const profile = useAuth((s) => s.profile)
  // go full screen only when the store opens right away (not when sign-up comes first)
  const enterIfAllowed = () => {
    const st = useAuth.getState().status
    if (st === 'ready' || st === 'unavailable') void enterGameScreen()
  }
  const tashkentHour = Number(new Intl.DateTimeFormat('en-GB', { hour: '2-digit', hourCycle: 'h23', timeZone: 'Asia/Tashkent' }).format(new Date()))
  const open = tashkentHour >= 7 && tashkentHour < 23

  return (
    <div className="min-h-full bg-ink-50">
      {/* ── Hero ── */}
      <section className="relative isolate min-h-[100svh] overflow-hidden bg-brand-950 text-white">
        <img src={`${import.meta.env.BASE_URL}hero.jpg`} alt="" className="absolute inset-0 -z-20 h-full w-full object-cover opacity-70" onError={(e) => (e.currentTarget.style.display = 'none')} />
        <div className="absolute inset-0 -z-10 bg-gradient-to-r from-brand-950 via-brand-950/80 to-brand-950/10" />
        <div className="absolute inset-0 -z-10 bg-gradient-to-t from-brand-950 via-transparent to-brand-950/40" />

        <nav className="mx-auto flex max-w-7xl items-center justify-between px-5 py-5 sm:px-8">
          <Logo light />
          <span className="hidden md:block">
            <CreatorBadge />
          </span>
          <div className="flex items-center gap-2">
            <Link to="/cart" className="hidden items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-medium text-white/80 transition hover:bg-white/10 hover:text-white sm:inline-flex">
              <ShoppingBasket size={17} /> Cart {items > 0 && <span className="rounded-full bg-sun-400 px-1.5 text-xs font-bold text-ink-950">{items}</span>}
            </Link>
            <Link to="/auth" className="inline-flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium text-white/80 transition hover:bg-white/10 hover:text-white" data-testid="account-link">
              {profile ? (
                <>
                  <span className="grid h-7 w-7 place-items-center rounded-full bg-sun-400 text-xs font-bold text-ink-950">{`${profile.firstName[0] ?? ''}${profile.lastName[0] ?? ''}`.toUpperCase()}</span>
                  <span className="hidden sm:inline">{profile.firstName}</span>
                </>
              ) : (
                <>
                  <UserRound size={17} /> <span className="hidden sm:inline">Ro'yxatdan o'tish</span>
                </>
              )}
            </Link>
            <Link to="/store" onClick={enterIfAllowed} className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2 text-sm font-semibold text-ink-950 transition hover:bg-sun-300">
              Enter store <ArrowRight size={16} />
            </Link>
          </div>
        </nav>

        <div className="flex justify-center px-5 md:hidden">
          <CreatorBadge size="sm" />
        </div>

        <div className="mx-auto flex max-w-7xl flex-col justify-center px-5 pb-16 pt-[9vh] sm:px-8 lg:pt-[14vh]">
          <p className="inline-flex w-fit items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs font-medium text-white/80 backdrop-blur animate-fade-up">
            <span className={`h-1.5 w-1.5 rounded-full ${open ? 'animate-pulse bg-brand-400' : 'bg-red-400'}`} /> {open ? 'Open now' : 'Closed now · orders open at 07:00'} · {STORE_INFO.hours.split('·')[1].trim()}
          </p>
          <h1 className="mt-5 max-w-3xl text-[44px] font-extrabold leading-[1.02] tracking-tight sm:text-6xl lg:text-7xl animate-fade-up [animation-delay:80ms]">
            Walk the aisles.
            <br />
            <span className="bg-gradient-to-r from-sun-300 to-sun-500 bg-clip-text text-transparent">Shop like you’re there.</span>
          </h1>
          <p className="mt-5 max-w-xl text-lg leading-relaxed text-white/70 animate-fade-up [animation-delay:160ms]">
            Bozor Market is a full 3D supermarket. Stroll past fresh produce, browse the dairy fridges, pick Coca-Cola straight off the shelf — and get it delivered across Tashkent.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-3 animate-fade-up [animation-delay:240ms]">
            <Link to="/store" onClick={enterIfAllowed} className="group inline-flex items-center gap-2.5 rounded-2xl bg-sun-400 px-6 py-4 font-display text-base font-bold text-ink-950 shadow-2xl shadow-sun-500/20 transition hover:bg-sun-300 active:scale-[0.98]" data-testid="home-enter">
              <Footprints size={20} /> Enter the store
              <ArrowRight size={18} className="transition group-hover:translate-x-0.5" />
            </Link>
            {items > 0 && (
              <Link to="/cart" className="inline-flex items-center gap-2 rounded-2xl border border-white/20 bg-white/5 px-5 py-4 font-semibold backdrop-blur transition hover:bg-white/10">
                <ShoppingBasket size={18} /> {items} items · <span className="tabular">{formatUZS(subtotal)}</span>
              </Link>
            )}
          </div>
          <dl className="mt-14 grid max-w-2xl grid-cols-3 gap-6 border-t border-white/10 pt-6 animate-fade-up [animation-delay:320ms]">
            {[
              [`${products.length}+`, 'products in the catalog'],
              ['12', 'departments to explore'],
              ['45 min', 'express delivery'],
            ].map(([v, l]) => (
              <div key={l}>
                <dt className="font-display text-2xl font-bold sm:text-3xl">{v}</dt>
                <dd className="mt-1 text-xs text-white/55 sm:text-sm">{l}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {/* ── How it works ── */}
      <section className="mx-auto max-w-7xl px-5 py-20 sm:px-8">
        <p className="text-sm font-semibold uppercase tracking-widest text-brand-600">How it works</p>
        <h2 className="mt-2 max-w-xl text-3xl font-bold sm:text-4xl">A real store, without the queue</h2>
        <div className="mt-10 grid gap-4 md:grid-cols-3">
          {[
            { icon: Footprints, title: 'Walk in first person', text: 'WASD and mouse on desktop, joystick and swipe on mobile. Aisle signs and the live floor map keep you oriented.' },
            { icon: MousePointer2, title: 'Pick from the shelf', text: 'Look at any product to see its price. Click for details, barcode and stock, then drop it into your cart.' },
            { icon: Truck, title: 'Checkout & delivery', text: 'Courier in 2 hours, express in 45 minutes or pickup. Pay cash or card on delivery.' },
          ].map((c, i) => (
            <div key={c.title} className="rounded-3xl bg-white p-7 shadow-sm ring-1 ring-ink-100">
              <div className="flex items-center justify-between">
                <span className="grid h-12 w-12 place-items-center rounded-2xl bg-brand-50 text-brand-700">
                  <c.icon size={22} />
                </span>
                <span className="font-display text-4xl font-extrabold text-ink-100">0{i + 1}</span>
              </div>
              <h3 className="mt-6 text-lg font-bold">{c.title}</h3>
              <p className="mt-2 text-[15px] leading-relaxed text-ink-500">{c.text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ── Departments ── */}
      <section className="bg-white py-20">
        <div className="mx-auto max-w-7xl px-5 sm:px-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-sm font-semibold uppercase tracking-widest text-brand-600">Departments</p>
              <h2 className="mt-2 text-3xl font-bold sm:text-4xl">Everything for the week’s shop</h2>
            </div>
            <Link to="/store" onClick={enterIfAllowed} className="inline-flex items-center gap-2 font-semibold text-brand-700 hover:text-brand-800">
              Explore in 3D <ArrowRight size={17} />
            </Link>
          </div>
          <div className="mt-10 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {CATEGORIES.map((c) => {
              const sample = products.filter((p) => p.category === c.id).slice(0, 3)
              return (
                <Link to="/store" onClick={enterIfAllowed} key={c.id} className="group relative overflow-hidden rounded-3xl bg-ink-50 p-5 ring-1 ring-ink-100 transition hover:-translate-y-0.5 hover:shadow-xl hover:shadow-ink-900/5">
                  <span className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: c.color }}>{c.nameUz}</span>
                  <h3 className="mt-0.5 text-lg font-bold">{c.name}</h3>
                  <p className="text-xs text-ink-400">{products.filter((p) => p.category === c.id).length} products</p>
                  <div className="mt-4 flex h-24 items-end justify-center -space-x-5">
                    {sample.map((p, i) => (
                      <ProductImage key={p.id} product={p} bg={false} className={`h-24 w-24 transition duration-500 group-hover:scale-105 ${i === 1 ? 'z-10 -translate-y-1' : ''}`} />
                    ))}
                  </div>
                </Link>
              )
            })}
          </div>
        </div>
      </section>

      {/* ── Store info ── */}
      <section className="mx-auto grid max-w-7xl gap-6 px-5 py-20 sm:px-8 lg:grid-cols-2">
        <div className="rounded-3xl bg-brand-900 p-8 text-white">
          <Store className="text-sun-400" />
          <h2 className="mt-4 text-2xl font-bold">{STORE_INFO.name} Yunusobod</h2>
          <ul className="mt-6 space-y-4 text-[15px] text-white/80">
            <li className="flex gap-3"><MapPin size={18} className="mt-0.5 shrink-0 text-brand-400" /> {STORE_INFO.address}</li>
            <li className="flex gap-3"><Clock size={18} className="mt-0.5 shrink-0 text-brand-400" /> {STORE_INFO.hours}</li>
            <li className="flex gap-3"><Phone size={18} className="mt-0.5 shrink-0 text-brand-400" /> {STORE_INFO.phone}</li>
          </ul>
        </div>
        <div className="rounded-3xl bg-white p-8 ring-1 ring-ink-100">
          <CreditCard className="text-brand-600" />
          <h2 className="mt-4 text-2xl font-bold">Delivery & payment</h2>
          <ul className="mt-6 space-y-3 text-[15px] text-ink-600">
            <li>Courier delivery within 2 hours — <b>free over 300 000 so'm</b>, otherwise 15 000 so'm</li>
            <li>Express delivery in 45–60 minutes — 25 000 so'm</li>
            <li>Pickup at the customer service desk — free</li>
            <li>Cash or card (Uzcard, Humo, Visa) on delivery</li>
            <li className="text-ink-400">Online payment with Payme / Click: {online.available ? 'available' : 'coming soon'}</li>
          </ul>
        </div>
      </section>

      <footer className="border-t border-ink-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-5 py-8 text-sm text-ink-400 sm:px-8">
          <span className="flex flex-wrap items-center gap-3">
            <Logo compact />
            <CreatorBadge tone="light" size="sm" />
          </span>
          <p>© {new Date().getFullYear()} Bozor Market · Prices in Uzbek so'm (UZS), VAT included</p>
        </div>
      </footer>
    </div>
  )
}
