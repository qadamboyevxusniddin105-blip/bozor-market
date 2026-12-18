import { useEffect, useState } from 'react'

/**
 * "Game mode" for phones: full screen + landscape lock, like a mobile game.
 *
 * Browser support (as of 2026):
 *  - Android Chrome / Samsung Internet / Firefox: element fullscreen works and
 *    screen.orientation.lock('landscape') works once the page is fullscreen.
 *  - iPhone Safari: no element fullscreen and no orientation lock. We fall back
 *    to a "rotate your phone" overlay; adding the site to the Home Screen gives
 *    a browser-chrome-free window (see the web manifest).
 * Both calls need a user gesture (a tap), so they are made from click handlers.
 */

type FsDoc = Document & { webkitFullscreenElement?: Element | null; webkitExitFullscreen?: () => Promise<void> | void }
type FsEl = HTMLElement & { webkitRequestFullscreen?: (opts?: unknown) => Promise<void> | void }
type LockableOrientation = ScreenOrientation & { lock?: (o: string) => Promise<void>; unlock?: () => void }

export const isTouchDevice = () => typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches

export function fullscreenSupported() {
  if (typeof document === 'undefined') return false
  const el = document.documentElement as FsEl
  return Boolean(el.requestFullscreen || el.webkitRequestFullscreen) && document.fullscreenEnabled !== false
}

export function isFullscreen() {
  const d = document as FsDoc
  return Boolean(d.fullscreenElement || d.webkitFullscreenElement)
}

/** Request fullscreen + landscape. Must run inside a tap/click handler. Never throws. */
export async function enterGameScreen() {
  if (!isTouchDevice()) return
  const el = document.documentElement as FsEl
  try {
    if (!isFullscreen()) {
      if (el.requestFullscreen) await el.requestFullscreen({ navigationUI: 'hide' })
      else await el.webkitRequestFullscreen?.()
    }
  } catch {
    /* refused (iframe without allow="fullscreen", iOS, user setting) */
  }
  try {
    await (screen.orientation as LockableOrientation | undefined)?.lock?.('landscape')
  } catch {
    /* lock only works in fullscreen on Android; unsupported on iOS */
  }
}

export async function exitGameScreen() {
  try {
    ;(screen.orientation as LockableOrientation | undefined)?.unlock?.()
  } catch {
    /* ignore */
  }
  const d = document as FsDoc
  try {
    if (d.fullscreenElement) await d.exitFullscreen()
    else if (d.webkitFullscreenElement) await d.webkitExitFullscreen?.()
  } catch {
    /* ignore */
  }
}

export function useFullscreen() {
  const [on, setOn] = useState(() => (typeof document !== 'undefined' ? isFullscreen() : false))
  useEffect(() => {
    const f = () => setOn(isFullscreen())
    document.addEventListener('fullscreenchange', f)
    document.addEventListener('webkitfullscreenchange', f)
    return () => {
      document.removeEventListener('fullscreenchange', f)
      document.removeEventListener('webkitfullscreenchange', f)
    }
  }, [])
  return on
}

export function usePortrait() {
  const q = '(orientation: portrait)'
  const [p, setP] = useState(() => window.matchMedia(q).matches)
  useEffect(() => {
    const m = window.matchMedia(q)
    const f = () => setP(m.matches)
    m.addEventListener('change', f)
    window.addEventListener('resize', f)
    return () => {
      m.removeEventListener('change', f)
      window.removeEventListener('resize', f)
    }
  }, [])
  return p
}

/** Phone held sideways — matches the `short:` Tailwind variant in index.css. */
export function useShortLandscape() {
  const q = '(orientation: landscape) and (max-height: 520px)'
  const [s, setS] = useState(() => window.matchMedia(q).matches)
  useEffect(() => {
    const m = window.matchMedia(q)
    const f = () => setS(m.matches)
    m.addEventListener('change', f)
    return () => m.removeEventListener('change', f)
  }, [])
  return s
}
