import { LogoMark } from './Logo.tsx'

export function LoadingScreen({ label, progress }: { label: string; progress?: number }) {
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-brand-950 text-white">
      <div className="flex flex-col items-center gap-6 animate-fade-up">
        <LogoMark className="h-16 w-16 animate-pulse" />
        <div className="text-center">
          <p className="font-display text-lg font-semibold">{label}</p>
          <p className="mt-1 text-sm text-white/50">Stocking thousands of products on the shelves</p>
        </div>
        <div className="h-1 w-56 overflow-hidden rounded-full bg-white/10">
          <div
            className="h-full rounded-full bg-gradient-to-r from-brand-400 to-sun-400 transition-[width] duration-500"
            style={{ width: `${Math.round((progress ?? 0.35) * 100)}%` }}
          />
        </div>
      </div>
    </div>
  )
}
