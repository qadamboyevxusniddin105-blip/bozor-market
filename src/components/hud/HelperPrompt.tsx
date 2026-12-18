import { LayoutGrid, Receipt, Search, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import type { Layout } from '../../three/layout.ts'
import { HELPER } from '../../three/layout.ts'
import { helperFx, player, useUI } from '../../store/ui.ts'
import { CATEGORIES } from '../../data/catalog.ts'
import type { CategoryId } from '../../types.ts'

const AVATAR = `${import.meta.env.BASE_URL}helper-avatar.jpg`
const GREETING = 'Salom! Sizga nima yordam kerak?'

type Mode = 'greet' | 'categories' | 'search' | 'kassa'

const REPLIES: Record<Mode, string> = {
  greet: GREETING,
  categories: 'Qaysi bo‘limga olib boray?',
  search: 'Albatta! Tepadagi qidiruvga mahsulot nomini yozing — o‘zim olib boraman.',
  kassa: 'Kassalar mana bu tomonda. Aravangizni kassa yo‘lagiga olib kiring.',
}

/** The store assistant's speech bubble: appears when you walk up to him, offers to help. */
export function HelperPrompt({ layout, onCategory, available, mobile }: { layout: Layout; onCategory: (c: CategoryId) => void; available: Set<CategoryId>; mobile: boolean }) {
  const [near, setNear] = useState(false)
  const [dismissed, setDismissed] = useState(false)
  const [mode, setMode] = useState<Mode>('greet')
  const locked = useUI((s) => s.locked)
  const kassa = useUI((s) => s.kassa)

  useEffect(() => {
    const t = setInterval(() => {
      const n = (player.x - HELPER.x) ** 2 + (player.z - HELPER.z) ** 2 < 2.9 * 2.9
      setNear((was) => {
        if (was && !n) {
          // walked away: next visit starts a fresh conversation
          setDismissed(false)
          setMode('greet')
        }
        return n
      })
    }, 150)
    return () => clearInterval(t)
  }, [])

  const say = (m: Mode) => {
    setMode(m)
    helperFx.talkUntil = performance.now() + Math.min(4000, REPLIES[m].length * 55)
  }

  const goKassa = () => {
    say('kassa')
    const lane = layout.lanes[Math.min(3, layout.lanes.length - 1)]
    setTimeout(() => {
      const ui = useUI.getState()
      ui.setStarted(true)
      ui.requestTeleport({ x: lane.x - 0.86, z: lane.beltZ0 - 1.5, yaw: Math.PI, pitch: -0.12 })
    }, 900)
  }

  const goSearch = () => {
    say('search')
    if (document.pointerLockElement) document.exitPointerLock()
    setTimeout(() => (document.querySelector('[data-testid=search-input]') as HTMLInputElement | null)?.focus(), 50)
  }

  if (!near || dismissed || kassa) return null

  return (
    <div
      className={`pointer-events-none absolute left-1/2 z-20 w-[min(94vw,440px)] -translate-x-1/2 ${mobile ? 'bottom-[188px]' : 'bottom-20'}`}
      data-hud
      data-testid="helper-prompt"
    >
      <div className="glass pointer-events-auto rounded-2xl p-3 text-white shadow-2xl animate-pop">
        <div className="flex items-start gap-3">
          <span className="relative shrink-0">
            <img src={AVATAR} alt="Yordamchi" className="h-12 w-12 rounded-full object-cover ring-2 ring-brand-500" />
            <span className="absolute bottom-0 right-0 h-3 w-3 rounded-full bg-brand-400 ring-2 ring-ink-900" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-sun-400">Yordamchi · Store assistant</p>
            <p className="mt-0.5 text-[15px] font-semibold leading-snug" data-testid="helper-text">{REPLIES[mode]}</p>
          </div>
          <button onClick={() => setDismissed(true)} className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-white/60 transition hover:bg-white/10 hover:text-white" aria-label="Close">
            <X size={16} />
          </button>
        </div>

        {mode === 'categories' ? (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {CATEGORIES.filter((c) => available.has(c.id)).map((c) => (
              <button
                key={c.id}
                onClick={() => {
                  say('greet')
                  setDismissed(true)
                  onCategory(c.id)
                }}
                className="rounded-full bg-white/10 px-3 py-1.5 text-[13px] font-medium transition hover:bg-white/20"
              >
                {c.nameUz}
              </button>
            ))}
          </div>
        ) : (
          <div className="mt-3 grid grid-cols-3 gap-1.5">
            <button onClick={goSearch} className="flex flex-col items-center gap-1 rounded-xl bg-white/10 px-2 py-2.5 text-[12px] font-semibold transition hover:bg-white/20" data-testid="helper-search">
              <Search size={17} className="text-sun-400" /> Mahsulot topish
            </button>
            <button onClick={() => say('categories')} className="flex flex-col items-center gap-1 rounded-xl bg-white/10 px-2 py-2.5 text-[12px] font-semibold transition hover:bg-white/20" data-testid="helper-categories">
              <LayoutGrid size={17} className="text-sun-400" /> Bo‘limlar
            </button>
            <button onClick={goKassa} className="flex flex-col items-center gap-1 rounded-xl bg-white/10 px-2 py-2.5 text-[12px] font-semibold transition hover:bg-white/20" data-testid="helper-kassa">
              <Receipt size={17} className="text-sun-400" /> Kassa qayerda?
            </button>
          </div>
        )}
        {locked && !mobile && <p className="mt-2 text-center text-[11px] text-white/55">Javob tanlash uchun <kbd className="rounded bg-white/15 px-1 font-sans">Esc</kbd> bosing</p>}
      </div>
    </div>
  )
}
