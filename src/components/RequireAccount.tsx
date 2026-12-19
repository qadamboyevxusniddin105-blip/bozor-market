import type { ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '../store/auth.ts'
import { LoadingScreen } from './ui/LoadingScreen.tsx'

/**
 * Shopping needs an account when the auth server is configured. Without one (a static demo build)
 * the store stays open to guests — the sign-up page explains why.
 */
export function RequireAccount({ children }: { children: ReactNode }) {
  const status = useAuth((s) => s.status)
  const loc = useLocation()
  if (status === 'unavailable' || status === 'ready') return <>{children}</>
  if (status === 'loading') return <LoadingScreen label="Akkaunt tekshirilmoqda…" />
  return <Navigate to={`/auth?next=${encodeURIComponent(loc.pathname + loc.search)}`} replace />
}
