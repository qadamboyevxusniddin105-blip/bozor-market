import { useEffect, useRef, useState } from 'react'
import { ShoppingBasket } from 'lucide-react'
import { input, useUI } from '../../store/ui.ts'
import { sceneBridge } from '../scene/Player.tsx'

const R_FRAC = 0.42 // knob travel as a share of the pad width

/** Left thumb: virtual joystick. Anywhere else: drag to look, tap to pick a product. */
export function MobileControls({ surface }: { surface: React.RefObject<HTMLDivElement | null> }) {
  const [knob, setKnob] = useState<{ x: number; y: number } | null>(null)
  const joyId = useRef<number | null>(null)
  const base = useRef<{ x: number; y: number }>({ x: 0, y: 0 })
  const radius = useRef(56)
  const hovered = useUI((s) => s.hovered)
  const selected = useUI((s) => s.selectedId)

  useEffect(() => {
    const el = surface.current
    if (!el) return
    const looks = new Map<number, { x: number; y: number; sx: number; sy: number; t: number; moved: number }>()
    const start = (e: TouchEvent) => {
      for (const t of Array.from(e.changedTouches)) {
        const target = t.target as HTMLElement
        if (target.closest('[data-hud]')) continue
        if (target.closest('[data-joystick]')) continue
        looks.set(t.identifier, { x: t.clientX, y: t.clientY, sx: t.clientX, sy: t.clientY, t: performance.now(), moved: 0 })
      }
    }
    const move = (e: TouchEvent) => {
      for (const t of Array.from(e.changedTouches)) {
        const l = looks.get(t.identifier)
        if (!l) continue
        const dx = t.clientX - l.x
        const dy = t.clientY - l.y
        l.moved += Math.abs(dx) + Math.abs(dy)
        input.look.dx += dx
        input.look.dy += dy
        l.x = t.clientX
        l.y = t.clientY
        e.preventDefault()
      }
    }
    const end = (e: TouchEvent) => {
      for (const t of Array.from(e.changedTouches)) {
        const l = looks.get(t.identifier)
        if (!l) continue
        looks.delete(t.identifier)
        if (l.moved < 10 && performance.now() - l.t < 350) {
          const r = el.getBoundingClientRect()
          sceneBridge.tapAt(((t.clientX - r.left) / r.width) * 2 - 1, -((t.clientY - r.top) / r.height) * 2 + 1)
        }
      }
    }
    el.addEventListener('touchstart', start, { passive: true })
    el.addEventListener('touchmove', move, { passive: false })
    el.addEventListener('touchend', end)
    el.addEventListener('touchcancel', end)
    return () => {
      el.removeEventListener('touchstart', start)
      el.removeEventListener('touchmove', move)
      el.removeEventListener('touchend', end)
      el.removeEventListener('touchcancel', end)
    }
  }, [surface])

  const onStart = (e: React.TouchEvent) => {
    const t = e.changedTouches[0]
    joyId.current = t.identifier
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect()
    base.current = { x: r.left + r.width / 2, y: r.top + r.height / 2 }
    radius.current = r.width * R_FRAC
    onMove(e)
  }
  const onMove = (e: React.TouchEvent) => {
    const t = Array.from(e.changedTouches).find((x) => x.identifier === joyId.current)
    if (!t) return
    let dx = t.clientX - base.current.x
    let dy = t.clientY - base.current.y
    const d = Math.hypot(dx, dy)
    const R = radius.current
    if (d > R) {
      dx = (dx / d) * R
      dy = (dy / d) * R
    }
    setKnob({ x: dx, y: dy })
    input.joy.x = dx / R
    input.joy.y = dy / R
  }
  const onEnd = () => {
    joyId.current = null
    setKnob(null)
    input.joy.x = 0
    input.joy.y = 0
  }

  return (
    <>
      <div
        data-joystick
        className="pointer-events-auto absolute bottom-8 left-6 z-30 grid h-[132px] w-[132px] short:bottom-[max(1rem,env(safe-area-inset-bottom))] short:left-[max(1.25rem,env(safe-area-inset-left))] short:h-[112px] short:w-[112px] touch-none place-items-center rounded-full border border-white/20 bg-black/25 backdrop-blur-md"
        onTouchStart={onStart}
        onTouchMove={onMove}
        onTouchEnd={onEnd}
        onTouchCancel={onEnd}
        aria-label="Movement joystick"
      >
        <div
          className="h-14 w-14 rounded-full bg-white/85 short:h-12 short:w-12 shadow-lg transition-transform duration-75"
          style={{ transform: `translate(${knob?.x ?? 0}px, ${knob?.y ?? 0}px)` }}
        />
      </div>
      {hovered && !selected && (
        <button
          data-hud
          onClick={() => sceneBridge.quickAdd()}
          className="pointer-events-auto absolute bottom-10 right-6 z-30 flex h-14 short:bottom-[max(1.5rem,env(safe-area-inset-bottom))] short:right-[max(1.5rem,env(safe-area-inset-right))] items-center gap-2 rounded-full bg-sun-400 px-5 font-semibold text-ink-950 shadow-xl animate-pop"
        >
          <ShoppingBasket size={20} /> Add
        </button>
      )}
    </>
  )
}
