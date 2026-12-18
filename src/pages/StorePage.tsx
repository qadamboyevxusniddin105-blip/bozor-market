import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import StoreScene from '../components/scene/StoreScene.tsx'
import { LoadingScreen } from '../components/ui/LoadingScreen.tsx'
import { TopBar } from '../components/hud/TopBar.tsx'
import { CategoryBar } from '../components/hud/CategoryBar.tsx'
import { Crosshair } from '../components/hud/Crosshair.tsx'
import { ProductPanel } from '../components/hud/ProductPanel.tsx'
import { CartDrawer } from '../components/hud/CartDrawer.tsx'
import { Toasts } from '../components/hud/Toasts.tsx'
import { MiniMap } from '../components/hud/MiniMap.tsx'
import { MobileControls } from '../components/hud/MobileControls.tsx'
import { InfoModal } from '../components/hud/InfoModal.tsx'
import { KassaPrompt } from '../components/hud/KassaPrompt.tsx'
import { ResumeHint, StartOverlay } from '../components/hud/StartOverlay.tsx'
import { RotateOverlay } from '../components/hud/RotateOverlay.tsx'
import { enterGameScreen, exitGameScreen } from '../lib/gameScreen.ts'
import { buildLayout, type Layout } from '../three/layout.ts'
import { useCatalog } from '../store/catalog.ts'
import { useUI } from '../store/ui.ts'
import { CATEGORY_BY_ID } from '../data/catalog.ts'
import type { CategoryId } from '../types.ts'

async function fontsReady() {
  try {
    await Promise.all([
      document.fonts.load('800 40px "Plus Jakarta Sans Variable"'),
      document.fonts.load('600 20px "Plus Jakarta Sans Variable"'),
    ])
  } catch {
    /* fall back to system fonts */
  }
}

if (import.meta.env.DEV) (window as unknown as { __ui: typeof useUI }).__ui = useUI

export default function StorePage() {
  const products = useCatalog((s) => s.products)
  const status = useCatalog((s) => s.status)
  const quality = useUI((s) => s.quality)
  const [layout, setLayout] = useState<Layout | null>(null)
  const [sceneReady, setSceneReady] = useState(false)
  const surface = useRef<HTMLDivElement>(null)
  const mobile = useMemo(() => window.matchMedia('(pointer: coarse)').matches, [])
  const productKey = products.map((p) => p.id).join('|')

  useEffect(() => {
    if (status === 'loading') return
    let cancelled = false
    setSceneReady(false)
    setLayout(null)
    void fontsReady().then(() =>
      setTimeout(() => {
        if (cancelled) return
        const t0 = performance.now()
        const l = buildLayout(useCatalog.getState().products, quality)
        console.info(`[store] layout: ${l.stats.items} items, ${l.stats.facings} facings in ${Math.round(performance.now() - t0)} ms`)
        if (import.meta.env.DEV) Object.assign(window, { __layout: l, __products: useCatalog.getState().products })
        setLayout(l)
      }, 30),
    )
    return () => {
      cancelled = true
    }
  }, [productKey, quality, status])

  useEffect(
    () => () => {
      const ui = useUI.getState()
      ui.select(null)
      ui.setHovered(null)
      ui.setCartOpen(false)
      ui.setStarted(false)
      ui.setFocus(null)
      if (mobile) void exitGameScreen()
    },
    [mobile],
  )

  const focusTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const onFind = useCallback(
    (id: string) => {
      if (!layout) return
      const ui = useUI.getState()
      const idx = products.findIndex((p) => p.id === id)
      const a = layout.anchors[idx]
      ui.setStarted(true)
      if (document.pointerLockElement) document.exitPointerLock()
      if (!a) {
        ui.select(id)
        return
      }
      ui.select(null)
      ui.requestTeleport(a)
      ui.setFocus(id)
      ui.toast({ title: 'Walking you there', body: `${products[idx].name} · ${CATEGORY_BY_ID[products[idx].category].name}` })
      if (focusTimer.current) clearTimeout(focusTimer.current)
      setTimeout(() => useUI.getState().select(id), 1300)
      focusTimer.current = setTimeout(() => useUI.getState().setFocus(null), 9000)
    },
    [layout, products],
  )

  const onCategory = useCallback(
    (cat: CategoryId) => {
      const a = layout?.categoryAnchors[cat]
      if (!a) return
      const ui = useUI.getState()
      ui.setStarted(true)
      ui.select(null)
      ui.requestTeleport(a)
      ui.toast({ title: `Walking to ${CATEGORY_BY_ID[cat].name}`, body: CATEGORY_BY_ID[cat].nameUz })
    },
    [layout],
  )

  const available = useMemo(() => new Set(products.filter((_, i) => layout?.anchors[i]).map((p) => p.category)), [products, layout])

  const enter = () => {
    useUI.getState().setStarted(true)
    if (mobile) void enterGameScreen()
    else {
      const canvas = surface.current?.querySelector('canvas')
      try {
        const p = canvas?.requestPointerLock() as unknown as Promise<void> | undefined
        p?.catch?.(() => {})
      } catch {
        /* ignore */
      }
    }
  }

  return (
    <div ref={surface} className="fixed inset-0 select-none overflow-hidden overscroll-none bg-ink-950" data-testid="store-root">
      {layout && <StoreScene layout={layout} products={products} quality={quality} mobile={mobile} onReady={() => setSceneReady(true)} />}
      {!sceneReady && <LoadingScreen label={layout ? 'Turning on the lights…' : 'Stocking the shelves…'} progress={layout ? 0.8 : 0.4} />}
      {layout && sceneReady && (
        <>
          <div data-hud>
            <TopBar onFind={onFind} />
            <CategoryBar onGo={onCategory} available={available} />
          </div>
          <Crosshair mobile={mobile} />
          <div
            className={`pointer-events-none absolute z-20 ${mobile ? 'left-3 top-[124px] short:left-[max(0.5rem,env(safe-area-inset-left))] short:top-[50px]' : 'bottom-3 left-3 sm:bottom-4 sm:left-4'}`}
            data-hud
          >
            <MiniMap layout={layout} compact={mobile} />
          </div>
          {mobile && <MobileControls surface={surface} />}
          <div data-hud>
            <ProductPanel />
          </div>
          <KassaPrompt layout={layout} mobile={mobile} />
          <ResumeHint mobile={mobile} />
          <Toasts />
          <div data-hud>
            <CartDrawer />
          </div>
          <InfoModal layout={layout} />
          <StartOverlay mobile={mobile} onEnter={enter} />
          {mobile && <RotateOverlay />}
        </>
      )}
    </div>
  )
}
