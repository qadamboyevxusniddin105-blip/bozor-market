import { AlertTriangle, ArrowLeft, ArrowRight, Check, Loader2, LogOut, Mail, ShieldCheck, UserRound } from 'lucide-react'
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { Logo } from '../components/ui/Logo.tsx'
import { CreatorBadge } from '../components/ui/CreatorBadge.tsx'
import { useAuth } from '../store/auth.ts'
import { formatPhone, isValidUzPhone } from '../lib/phone.ts'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/
const RESEND_AFTER = 60

/** Only same-app paths are allowed as the post-login destination. */
function safeNext(raw: string | null) {
  return raw && raw.startsWith('/') && !raw.startsWith('//') ? raw : '/store'
}

function Steps({ step }: { step: 1 | 2 | 3 }) {
  const labels = ['Email', 'Kod', "Ma'lumotlar"]
  return (
    <ol className="mb-7 flex items-center gap-2" aria-label="Ro'yxatdan o'tish bosqichlari">
      {labels.map((l, i) => {
        const n = i + 1
        const done = n < step
        const on = n === step
        return (
          <li key={l} className="flex flex-1 items-center gap-2">
            <span
              className={`grid h-7 w-7 shrink-0 place-items-center rounded-full text-xs font-bold transition ${
                done ? 'bg-brand-500 text-white' : on ? 'bg-sun-400 text-ink-950' : 'bg-ink-100 text-ink-400'
              }`}
              aria-current={on ? 'step' : undefined}
            >
              {done ? <Check size={14} strokeWidth={3} /> : n}
            </span>
            <span className={`text-xs font-semibold ${on ? 'text-ink-900' : 'text-ink-400'}`}>{l}</span>
            {n < 3 && <span className={`h-px flex-1 ${done ? 'bg-brand-400' : 'bg-ink-200'}`} />}
          </li>
        )
      })}
    </ol>
  )
}

function Shell({ children }: { children: ReactNode }) {
  return (
    <div className="relative isolate flex min-h-[100svh] flex-col bg-brand-950">
      <img src={`${import.meta.env.BASE_URL}hero.jpg`} alt="" className="absolute inset-0 -z-20 h-full w-full object-cover opacity-40" onError={(e) => (e.currentTarget.style.display = 'none')} />
      <div className="absolute inset-0 -z-10 bg-gradient-to-b from-brand-950/70 via-brand-950/85 to-brand-950" />
      <nav className="mx-auto flex w-full max-w-5xl items-center justify-between px-5 py-5">
        <Link to="/" aria-label="Bosh sahifa">
          <Logo light />
        </Link>
        <span className="hidden sm:block">
          <CreatorBadge size="sm" />
        </span>
      </nav>
      <main className="flex flex-1 items-start justify-center px-4 pb-12 pt-[4vh] sm:items-center sm:pt-0">
        <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl shadow-black/40 animate-fade-up sm:p-8">{children}</div>
      </main>
    </div>
  )
}

function ErrorLine({ text }: { text: string | null }) {
  if (!text) return null
  return (
    <p className="mt-3 flex items-start gap-2 rounded-xl bg-red-50 px-3 py-2.5 text-sm text-red-700" role="alert">
      <AlertTriangle size={16} className="mt-0.5 shrink-0" /> {text}
    </p>
  )
}

export default function AuthPage() {
  const [params] = useSearchParams()
  const next = safeNext(params.get('next'))
  const navigate = useNavigate()
  const { status, profile, email: signedEmail, sendCode, verifyCode, saveProfile, signOut } = useAuth()

  const [step, setStep] = useState<1 | 2>(1)
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName] = useState('')
  const [phone, setPhone] = useState('+998 ')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [tried, setTried] = useState(false)
  const [cooldown, setCooldown] = useState(0)
  const codeRef = useRef<HTMLInputElement>(null)
  const justFinished = useRef(false)

  useEffect(() => {
    if (cooldown <= 0) return
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000)
    return () => clearTimeout(t)
  }, [cooldown])

  useEffect(() => {
    if (step === 2) codeRef.current?.focus()
  }, [step])

  // after the profile is saved, go where the shopper was heading
  useEffect(() => {
    if (status === 'ready' && justFinished.current) navigate(next, { replace: true })
  }, [status, next, navigate])

  async function run(fn: () => Promise<void>) {
    setBusy(true)
    setError(null)
    try {
      await fn()
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  const onEmail = (e: FormEvent) => {
    e.preventDefault()
    const v = email.trim().toLowerCase()
    if (!EMAIL_RE.test(v)) return setError("Email manzilni to'g'ri kiriting, masalan: ism@gmail.com")
    void run(async () => {
      await sendCode(v)
      setEmail(v)
      setCode('')
      setStep(2)
      setCooldown(RESEND_AFTER)
    })
  }

  const onCode = (value: string) => {
    if (busy) return
    if (!/^\d{6,10}$/.test(value)) return setError('Emailga kelgan raqamli kodni kiriting.')
    justFinished.current = true
    void run(async () => {
      try {
        await verifyCode(email, value)
      } catch (e) {
        justFinished.current = false
        throw e
      }
    })
  }

  const onProfile = (e: FormEvent) => {
    e.preventDefault()
    setTried(true)
    if (firstName.trim().length < 2 || lastName.trim().length < 2 || !isValidUzPhone(phone)) return
    justFinished.current = true
    void run(() => saveProfile({ firstName, lastName, phone }))
  }

  /* ── no auth server in this build ── */
  if (status === 'unavailable') {
    return (
      <Shell>
        <div className="mb-4 grid h-12 w-12 place-items-center rounded-2xl bg-amber-100 text-amber-700">
          <AlertTriangle size={22} />
        </div>
        <h1 className="text-2xl font-extrabold text-ink-950">Ro'yxatdan o'tish hali ulanmagan</h1>
        <p className="mt-2 text-sm leading-relaxed text-ink-600">
          Emailga tasdiqlash kodini yuborish uchun server (Supabase) kerak. Bu versiyada u hali sozlanmagan, shuning uchun akkaunt ochib bo'lmaydi — soxta kod ko'rsatmaymiz.
        </p>
        <p className="mt-2 text-sm leading-relaxed text-ink-500">Do'konni mehmon sifatida ko'rishingiz mumkin.</p>
        <Link to={next} className="btn-primary mt-6 w-full justify-center">
          Mehmon sifatida davom etish <ArrowRight size={17} />
        </Link>
      </Shell>
    )
  }

  if (status === 'loading') {
    return (
      <Shell>
        <div className="flex items-center justify-center gap-3 py-10 text-ink-500">
          <Loader2 className="animate-spin" size={20} /> Yuklanmoqda…
        </div>
      </Shell>
    )
  }

  /* ── already signed in: account card ── */
  if (status === 'ready' && profile && !justFinished.current) {
    const initials = `${profile.firstName[0] ?? ''}${profile.lastName[0] ?? ''}`.toUpperCase()
    return (
      <Shell>
        <div className="flex items-center gap-4">
          <span className="grid h-14 w-14 place-items-center rounded-2xl bg-brand-600 font-display text-xl font-extrabold text-white">{initials}</span>
          <div className="min-w-0">
            <h1 className="truncate text-xl font-extrabold text-ink-950" data-testid="account-name">
              {profile.firstName} {profile.lastName}
            </h1>
            <p className="truncate text-sm text-ink-500">{profile.email}</p>
            <p className="tabular text-sm text-ink-500">{profile.phone}</p>
          </div>
        </div>
        <Link to={next} className="btn-primary mt-7 w-full justify-center">
          Do'konga kirish <ArrowRight size={17} />
        </Link>
        <button onClick={() => void signOut()} className="mt-3 flex w-full items-center justify-center gap-2 rounded-2xl py-3 text-sm font-semibold text-ink-500 transition hover:bg-ink-50 hover:text-ink-800">
          <LogOut size={16} /> Akkauntdan chiqish
        </button>
      </Shell>
    )
  }

  if (status === 'ready' && justFinished.current) {
    return (
      <Shell>
        <div className="flex items-center justify-center gap-3 py-10 text-ink-500">
          <Loader2 className="animate-spin" size={20} /> Do'konga o'tilmoqda…
        </div>
      </Shell>
    )
  }

  /* ── step 3: profile ── */
  if (status === 'needsProfile') {
    const bad = {
      first: tried && firstName.trim().length < 2,
      last: tried && lastName.trim().length < 2,
      phone: tried && !isValidUzPhone(phone),
    }
    return (
      <Shell>
        <Steps step={3} />
        <div className="mb-1 flex items-center gap-2 text-sm font-semibold text-brand-600">
          <ShieldCheck size={17} /> {signedEmail} tasdiqlandi
        </div>
        <h1 className="text-2xl font-extrabold text-ink-950">Ma'lumotlaringizni kiriting</h1>
        <p className="mt-1.5 text-sm text-ink-500">Buyurtma rasmiylashtirishda shu ma'lumotlar avtomatik to'ldiriladi.</p>
        <form onSubmit={onProfile} className="mt-6 space-y-4" noValidate>
          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="mb-1.5 block text-sm font-medium text-ink-800">Ism</span>
              <input className="field" value={firstName} onChange={(e) => setFirstName(e.target.value)} autoComplete="given-name" placeholder="Aziz" aria-invalid={bad.first} name="firstName" />
              {bad.first && <span className="mt-1 block text-xs text-red-600">Ismingizni kiriting</span>}
            </label>
            <label className="block">
              <span className="mb-1.5 block text-sm font-medium text-ink-800">Familiya</span>
              <input className="field" value={lastName} onChange={(e) => setLastName(e.target.value)} autoComplete="family-name" placeholder="Karimov" aria-invalid={bad.last} name="lastName" />
              {bad.last && <span className="mt-1 block text-xs text-red-600">Familiyangizni kiriting</span>}
            </label>
          </div>
          <label className="block">
            <span className="mb-1.5 block text-sm font-medium text-ink-800">Telefon raqam</span>
            <input className="field tabular" value={phone} onChange={(e) => setPhone(formatPhone(e.target.value))} inputMode="tel" autoComplete="tel" aria-invalid={bad.phone} name="phone" />
            {bad.phone && <span className="mt-1 block text-xs text-red-600">Raqamni to'liq kiriting: +998 XX XXX XX XX</span>}
          </label>
          <ErrorLine text={error} />
          <button type="submit" disabled={busy} className="btn-primary w-full justify-center disabled:opacity-60" data-testid="save-profile">
            {busy ? <Loader2 className="animate-spin" size={18} /> : <UserRound size={18} />} Akkauntni yaratish
          </button>
        </form>
      </Shell>
    )
  }

  /* ── step 2: code ── */
  if (step === 2) {
    return (
      <Shell>
        <Steps step={2} />
        <h1 className="text-2xl font-extrabold text-ink-950">Emailingizni tekshiring</h1>
        <p className="mt-1.5 text-sm leading-relaxed text-ink-500">
          <b className="text-ink-800">{email}</b> manziliga tasdiqlash kodi yuborildi. Xat kelmasa, "Spam" papkasini ham ko'ring.
        </p>
        <form
          onSubmit={(e) => {
            e.preventDefault()
            onCode(code)
          }}
          className="mt-6"
        >
          <label className="block">
            <span className="mb-1.5 block text-sm font-medium text-ink-800">Tasdiqlash kodi</span>
            <input
              ref={codeRef}
              className="field tabular text-center font-display text-2xl font-bold tracking-[0.5em]"
              value={code}
              onChange={(e) => {
                const v = e.target.value.replace(/\D/g, '').slice(0, 10)
                setCode(v)
                setError(null)
                if (v.length === 6) onCode(v)
              }}
              inputMode="numeric"
              autoComplete="one-time-code"
              placeholder="••••••"
              aria-invalid={!!error}
              name="code"
              data-testid="otp-input"
            />
          </label>
          <ErrorLine text={error} />
          <button type="submit" disabled={busy || code.length < 6} className="btn-primary mt-5 w-full justify-center disabled:opacity-60">
            {busy ? <Loader2 className="animate-spin" size={18} /> : <ShieldCheck size={18} />} Tasdiqlash
          </button>
        </form>
        <div className="mt-5 flex items-center justify-between text-sm">
          <button
            onClick={() => {
              setStep(1)
              setError(null)
            }}
            className="inline-flex items-center gap-1.5 font-semibold text-ink-500 hover:text-ink-800"
          >
            <ArrowLeft size={15} /> Emailni o'zgartirish
          </button>
          <button
            disabled={cooldown > 0 || busy}
            onClick={() =>
              void run(async () => {
                await sendCode(email)
                setCooldown(RESEND_AFTER)
              })
            }
            className="font-semibold text-brand-600 hover:text-brand-700 disabled:text-ink-400"
          >
            {cooldown > 0 ? `Qayta yuborish (${cooldown})` : 'Kodni qayta yuborish'}
          </button>
        </div>
      </Shell>
    )
  }

  /* ── step 1: email ── */
  return (
    <Shell>
      <Steps step={1} />
      <h1 className="text-2xl font-extrabold text-ink-950">Ro'yxatdan o'tish</h1>
      <p className="mt-1.5 text-sm text-ink-500">Gmail (yoki boshqa email) manzilingizni kiriting — unga 6 xonali tasdiqlash kodi yuboramiz. Parol shart emas.</p>
      <form onSubmit={onEmail} className="mt-6" noValidate>
        <label className="block">
          <span className="mb-1.5 block text-sm font-medium text-ink-800">Email</span>
          <span className="relative block">
            <Mail size={18} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-400" />
            <input
              className="field pl-10"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value)
                setError(null)
              }}
              type="email"
              inputMode="email"
              autoComplete="email"
              placeholder="ismingiz@gmail.com"
              aria-invalid={!!error}
              name="email"
              autoFocus
              data-testid="auth-email"
            />
          </span>
        </label>
        <ErrorLine text={error} />
        <button type="submit" disabled={busy} className="btn-primary mt-5 w-full justify-center disabled:opacity-60" data-testid="send-code">
          {busy ? <Loader2 className="animate-spin" size={18} /> : <Mail size={18} />} Kod yuborish
        </button>
      </form>
      <p className="mt-5 text-center text-xs leading-relaxed text-ink-400">Akkauntingiz bo'lsa ham shu yo'l bilan kirasiz — yangi kod keladi.</p>
    </Shell>
  )
}
