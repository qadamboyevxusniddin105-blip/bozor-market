import { useState } from 'react'
import { Smartphone } from 'lucide-react'
import { useUI } from '../../store/ui.ts'
import { usePortrait } from '../../lib/gameScreen.ts'

/** Phones held upright inside the store: ask to turn sideways (iPhone can't be rotated by the page). */
export function RotateOverlay() {
  const started = useUI((s) => s.started)
  const portrait = usePortrait()
  const [dismissed, setDismissed] = useState(() => sessionStorage.getItem('bozor-portrait-ok') === '1')
  if (!started || !portrait || dismissed) return null
  return (
    <div className="absolute inset-0 z-[80] grid place-items-center bg-ink-950/92 p-8 text-center text-white backdrop-blur-sm" data-hud data-testid="rotate-overlay">
      <div className="flex flex-col items-center">
        <div className="animate-rotate-phone text-sun-400">
          <Smartphone size={72} strokeWidth={1.5} />
        </div>
        <p className="mt-8 font-display text-2xl font-extrabold">Telefonni yotqizing</p>
        <p className="mt-2 max-w-xs text-sm text-white/65">Turn your phone sideways — the store plays like a game in landscape.</p>
        <button
          onClick={() => {
            sessionStorage.setItem('bozor-portrait-ok', '1')
            setDismissed(true)
          }}
          className="mt-10 text-xs font-semibold text-white/45 underline underline-offset-4"
        >
          Tik holatda davom etish · Continue upright
        </button>
      </div>
    </div>
  )
}
