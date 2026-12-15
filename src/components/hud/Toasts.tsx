import { CheckCircle2 } from 'lucide-react'
import { useUI } from '../../store/ui.ts'

export function Toasts() {
  const toasts = useUI((s) => s.toasts)
  return (
    <div className="pointer-events-none absolute right-3 top-[70px] z-[60] flex w-[300px] flex-col gap-2 sm:right-4 sm:top-[84px]">
      {toasts.map((t) => (
        <div key={t.id} className="glass flex items-center gap-3 rounded-2xl p-2.5 pr-4 text-white shadow-2xl animate-slide-in" role="status" data-testid="toast">
          {t.image ? (
            <img src={t.image} alt="" className="h-11 w-11 rounded-xl bg-white object-contain p-0.5" />
          ) : (
            <span className="grid h-11 w-11 place-items-center rounded-xl bg-brand-600">
              <CheckCircle2 size={20} />
            </span>
          )}
          <div className="min-w-0 leading-tight">
            <p className="text-[13px] font-semibold">{t.title}</p>
            {t.body && <p className="truncate text-xs text-white/65">{t.body}</p>}
          </div>
        </div>
      ))}
    </div>
  )
}
