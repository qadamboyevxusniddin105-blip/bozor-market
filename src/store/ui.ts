import { create } from 'zustand'

export type Quality = 'low' | 'medium' | 'high'

export interface Hover {
  productId: string
  /** index into layout.pick arrays */
  pick: number
}

export interface Toast {
  id: number
  title: string
  body?: string
  image?: string
}

export interface TeleportRequest {
  x: number
  z: number
  yaw: number
  pitch: number
  key: number
}

function defaultQuality(): Quality {
  const saved = typeof localStorage !== 'undefined' ? localStorage.getItem('bozor-quality') : null
  if (saved === 'low' || saved === 'medium' || saved === 'high') return saved
  if (typeof window === 'undefined') return 'medium'
  const coarse = window.matchMedia?.('(pointer: coarse)').matches
  if (coarse) return 'low'
  return (navigator.hardwareConcurrency ?? 4) >= 8 ? 'high' : 'medium'
}

interface UIState {
  hovered: Hover | null
  selectedId: string | null
  focusId: string | null
  cartOpen: boolean
  infoOpen: boolean
  started: boolean
  locked: boolean
  quality: Quality
  toasts: Toast[]
  teleport: TeleportRequest | null
  /** set while the player is unloading the cart at a checkout lane */
  kassa: { lane: number; startedAt: number } | null
  setKassa: (k: { lane: number; startedAt: number } | null) => void
  setHovered: (h: Hover | null) => void
  select: (id: string | null) => void
  setFocus: (id: string | null) => void
  setCartOpen: (v: boolean) => void
  setInfoOpen: (v: boolean) => void
  setStarted: (v: boolean) => void
  setLocked: (v: boolean) => void
  setQuality: (q: Quality) => void
  toast: (t: Omit<Toast, 'id'>) => void
  dismissToast: (id: number) => void
  requestTeleport: (t: Omit<TeleportRequest, 'key'>) => void
}

let toastSeq = 0

export const useUI = create<UIState>((set, get) => ({
  hovered: null,
  selectedId: null,
  focusId: null,
  cartOpen: false,
  infoOpen: false,
  started: false,
  locked: false,
  quality: defaultQuality(),
  toasts: [],
  teleport: null,
  kassa: null,
  setKassa: (k) => set({ kassa: k }),
  setHovered(h) {
    const cur = get().hovered
    if (cur?.pick === h?.pick) return
    set({ hovered: h })
  },
  select: (id) => set({ selectedId: id }),
  setFocus: (id) => set({ focusId: id }),
  setCartOpen: (v) => set({ cartOpen: v }),
  setInfoOpen: (v) => set({ infoOpen: v }),
  setStarted: (v) => set({ started: v }),
  setLocked: (v) => set({ locked: v }),
  setQuality(q) {
    localStorage.setItem('bozor-quality', q)
    set({ quality: q })
  },
  toast(t) {
    const id = ++toastSeq
    set({ toasts: [...get().toasts.slice(-2), { ...t, id }] })
    setTimeout(() => get().dismissToast(id), 2600)
  },
  dismissToast: (id) => set({ toasts: get().toasts.filter((t) => t.id !== id) }),
  requestTeleport: (t) => set({ teleport: { ...t, key: Date.now() } }),
}))

/** High-frequency input & player state shared outside React (no re-renders). */
export const input = {
  joy: { x: 0, y: 0 },
  look: { dx: 0, dy: 0 },
  keys: new Set<string>(),
}

export const player = { x: 0, z: 0, yaw: 0, pitch: 0, moving: false }

/** The store assistant's mouth moves until this time (performance.now ms); greetTick bumps when he greets. */
export const helperFx = { talkUntil: 0, waveUntil: 0 }

/** Remembered for the receipt: which till and cashier served the last purchase. */
export const LAST_KASSA_KEY = 'bozor-last-kassa'

/** The shopping cart the player pushes: centre on the floor and heading (same convention as player.yaw). */
export const trolley = { x: 0, z: 0, yaw: 0, ready: false }

/** Where the last picked product sits on the shelf, so the cart can animate it flying in. */
export const cartFx = {
  origin: null as null | { productId: string; x: number; y: number; z: number; at: number },
}
