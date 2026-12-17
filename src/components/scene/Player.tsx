import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import type { Product } from '../../types.ts'
import { EYE_HEIGHT, SPAWN, pickRay, resolveCollisions, type Layout } from '../../three/layout.ts'
import { cartFx, input, player, trolley, useUI } from '../../store/ui.ts'
import { useCart } from '../../store/cart.ts'
import { getProductImage } from '../../lib/packshot.ts'
import { formatQty } from '../../lib/pricing.ts'

/** Lets the DOM HUD talk to the scene without React re-renders. */
export const sceneBridge = {
  tapAt: (_nx: number, _ny: number) => {},
  quickAdd: () => {},
}

const WALK = 2.3
const RUN = 4.2
const RADIUS = 0.3
const REACH = 3.3
/** handle-to-centre distance of the pushed cart, measured from the player */
export const CART_REACH = 0.98
const MOUSE_SENS = 0.0022
const DRAG_SENS = 0.0042

export function quickAddProduct(p: Product) {
  const added = useCart.getState().add(p)
  const ui = useUI.getState()
  if (added > 0) ui.toast({ title: 'Added to cart', body: `${p.name} · ${formatQty(p, added)}`, image: getProductImage(p) })
  else ui.toast({ title: 'Stock limit reached', body: `Only ${p.stock} available` })
}

export function Player({ layout, products, mobile }: { layout: Layout; products: Product[]; mobile: boolean }) {
  const camera = useThree((s) => s.camera)
  const gl = useThree((s) => s.gl)
  const st = useRef({
    x: SPAWN.x,
    z: SPAWN.z,
    yaw: SPAWN.yaw,
    pitch: -0.2,
    vx: 0,
    vz: 0,
    bob: 0,
    frame: 0,
    pointer: null as null | { x: number; y: number },
    tp: null as null | { fx: number; fz: number; fyaw: number; fpitch: number; tx: number; tz: number; tyaw: number; tpitch: number; t: number },
  })
  const ray = useRef(new THREE.Raycaster())
  useEffect(() => () => void (trolley.ready = false), [])

  /** Remember where a picked item stands so the cart can fly it in from the shelf. */
  const noteOrigin = (hit: number) => {
    const b = layout.pickBoxes
    cartFx.origin = {
      productId: products[layout.pickProduct[hit]].id,
      x: (b[hit * 6] + b[hit * 6 + 3]) / 2,
      y: b[hit * 6 + 1],
      z: (b[hit * 6 + 2] + b[hit * 6 + 5]) / 2,
      at: performance.now(),
    }
  }

  // ── pick helpers ──
  const pickFromNdc = (nx: number, ny: number) => {
    ray.current.setFromCamera(new THREE.Vector2(nx, ny), camera)
    const o = ray.current.ray.origin
    const d = ray.current.ray.direction
    return pickRay(layout, o.x, o.y, o.z, d.x, d.y, d.z, REACH)
  }

  useEffect(() => {
    sceneBridge.tapAt = (nx, ny) => {
      const hit = pickFromNdc(nx, ny)
      const ui = useUI.getState()
      if (hit >= 0) {
        noteOrigin(hit)
        ui.select(products[layout.pickProduct[hit]].id)
      } else if (ui.selectedId) ui.select(null)
    }
    sceneBridge.quickAdd = () => {
      const h = useUI.getState().hovered
      if (h) {
        noteOrigin(h.pick)
        quickAddProduct(products[layout.pickProduct[h.pick]])
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [layout, products, camera])

  // ── keyboard ──
  useEffect(() => {
    const isTyping = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null
      return !!t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)
    }
    const down = (e: KeyboardEvent) => {
      if (isTyping(e)) return
      input.keys.add(e.code)
      const ui = useUI.getState()
      if (e.code === 'KeyE') sceneBridge.quickAdd()
      if (e.code === 'KeyF' || e.code === 'Enter') {
        if (ui.hovered) {
          noteOrigin(ui.hovered.pick)
          ui.select(products[layout.pickProduct[ui.hovered.pick]].id)
          if (document.pointerLockElement) document.exitPointerLock()
        }
      }
      if (e.code === 'KeyC') ui.setCartOpen(!ui.cartOpen)
      if (e.code === 'Escape') {
        if (ui.selectedId) ui.select(null)
        if (ui.cartOpen) ui.setCartOpen(false)
      }
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault()
    }
    const up = (e: KeyboardEvent) => input.keys.delete(e.code)
    const blur = () => input.keys.clear()
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    window.addEventListener('blur', blur)
    return () => {
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
      window.removeEventListener('blur', blur)
      input.keys.clear()
    }
  }, [layout, products])

  // ── mouse: pointer lock + drag-to-look fallback + click-to-pick ──
  useEffect(() => {
    if (mobile) return
    const el = gl.domElement
    let down: { x: number; y: number; moved: number } | null = null
    const onLockChange = () => useUI.getState().setLocked(document.pointerLockElement === el)
    const onMove = (e: MouseEvent) => {
      const s = st.current
      if (document.pointerLockElement === el) {
        s.yaw -= e.movementX * MOUSE_SENS
        s.pitch -= e.movementY * MOUSE_SENS
      } else {
        const r = el.getBoundingClientRect()
        s.pointer = { x: ((e.clientX - r.left) / r.width) * 2 - 1, y: -((e.clientY - r.top) / r.height) * 2 + 1 }
        if (down && e.buttons & 1) {
          down.moved += Math.abs(e.movementX) + Math.abs(e.movementY)
          s.yaw -= e.movementX * DRAG_SENS * 0.6
          s.pitch -= e.movementY * DRAG_SENS * 0.6
        }
      }
      s.pitch = Math.max(-1.35, Math.min(1.35, s.pitch))
    }
    const onDown = (e: MouseEvent) => {
      if (e.button !== 0) return
      down = { x: e.clientX, y: e.clientY, moved: 0 }
    }
    const onUp = (e: MouseEvent) => {
      if (e.button !== 0 || !down) return
      const wasDrag = down.moved > 6
      down = null
      if (wasDrag) return
      const ui = useUI.getState()
      if (ui.cartOpen) ui.setCartOpen(false)
      if (document.pointerLockElement === el) {
        if (ui.hovered) {
          noteOrigin(ui.hovered.pick)
          ui.select(products[layout.pickProduct[ui.hovered.pick]].id)
          document.exitPointerLock()
        }
        return
      }
      const r = el.getBoundingClientRect()
      const hit = pickFromNdc(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1)
      if (hit >= 0) {
        noteOrigin(hit)
        ui.select(products[layout.pickProduct[hit]].id)
        return
      }
      ui.select(null)
      ui.setStarted(true)
      try {
        const p = el.requestPointerLock() as unknown as Promise<void> | undefined
        p?.catch?.(() => {})
      } catch {
        /* pointer lock unavailable (iframe / browser policy): drag-to-look still works */
      }
    }
    const onLeave = () => (st.current.pointer = null)
    document.addEventListener('pointerlockchange', onLockChange)
    window.addEventListener('mousemove', onMove)
    el.addEventListener('mousedown', onDown)
    window.addEventListener('mouseup', onUp)
    el.addEventListener('mouseleave', onLeave)
    return () => {
      document.removeEventListener('pointerlockchange', onLockChange)
      window.removeEventListener('mousemove', onMove)
      el.removeEventListener('mousedown', onDown)
      window.removeEventListener('mouseup', onUp)
      el.removeEventListener('mouseleave', onLeave)
      if (document.pointerLockElement === el) document.exitPointerLock()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gl, layout, products, mobile])

  // ── teleport requests (search, categories, minimap) ──
  useEffect(
    () =>
      useUI.subscribe((s, prev) => {
        if (!s.teleport || s.teleport === prev.teleport) return
        const c = st.current
        let tyaw = s.teleport.yaw
        while (tyaw - c.yaw > Math.PI) tyaw -= Math.PI * 2
        while (tyaw - c.yaw < -Math.PI) tyaw += Math.PI * 2
        c.tp = { fx: c.x, fz: c.z, fyaw: c.yaw, fpitch: c.pitch, tx: s.teleport.x, tz: s.teleport.z, tyaw, tpitch: s.teleport.pitch, t: 0 }
        c.vx = c.vz = 0
      }),
    [],
  )

  useFrame((_, rawDt) => {
    const dt = Math.min(0.05, rawDt)
    const s = st.current
    s.frame++

    // look input from touch
    if (input.look.dx || input.look.dy) {
      s.yaw -= input.look.dx * DRAG_SENS
      s.pitch -= input.look.dy * DRAG_SENS
      s.pitch = Math.max(-1.35, Math.min(1.35, s.pitch))
      input.look.dx = input.look.dy = 0
    }

    let speed = 0
    if (s.tp) {
      s.tp.t = Math.min(1, s.tp.t + dt / 1.1)
      const k = s.tp.t < 0.5 ? 4 * s.tp.t ** 3 : 1 - (-2 * s.tp.t + 2) ** 3 / 2
      s.x = s.tp.fx + (s.tp.tx - s.tp.fx) * k
      s.z = s.tp.fz + (s.tp.tz - s.tp.fz) * k
      s.yaw = s.tp.fyaw + (s.tp.tyaw - s.tp.fyaw) * k
      s.pitch = s.tp.fpitch + (s.tp.tpitch - s.tp.fpitch) * k
      speed = 0
      if (s.tp.t >= 1) {
        s.tp = null
        ;[s.x, s.z] = resolveCollisions(layout.colliders, s.x, s.z, RADIUS)
      }
    } else if (useUI.getState().kassa) {
      s.vx = s.vz = 0
    } else {
      const k = input.keys
      let f = (k.has('KeyW') || k.has('ArrowUp') ? 1 : 0) - (k.has('KeyS') || k.has('ArrowDown') ? 1 : 0)
      let r = (k.has('KeyD') || k.has('ArrowRight') ? 1 : 0) - (k.has('KeyA') || k.has('ArrowLeft') ? 1 : 0)
      f += -input.joy.y
      r += input.joy.x
      const len = Math.hypot(f, r)
      if (len > 1) {
        f /= len
        r /= len
      }
      const max = k.has('ShiftLeft') || k.has('ShiftRight') ? RUN : WALK
      const sin = Math.sin(s.yaw)
      const cos = Math.cos(s.yaw)
      // forward = (-sin, -cos), right = (cos, -sin)
      const wx = (-sin * f + cos * r) * max
      const wz = (-cos * f - sin * r) * max
      const a = 1 - Math.exp(-(len > 0.01 ? 9 : 12) * dt)
      s.vx += (wx - s.vx) * a
      s.vz += (wz - s.vz) * a
      let nx = s.x + s.vx * dt
      let nz = s.z + s.vz * dt
      ;[nx, nz] = resolveCollisions(layout.colliders, nx, nz, RADIUS)
      s.vx = (nx - s.x) / Math.max(dt, 1e-4)
      s.vz = (nz - s.z) / Math.max(dt, 1e-4)
      s.x = nx
      s.z = nz
      speed = Math.hypot(s.vx, s.vz)
    }

    // the cart in front: it turns with you (with a little inertia) and stops you at shelves
    {
      const kassa = useUI.getState().kassa
      const want = kassa ? Math.PI : s.yaw // at the till the cart stays pointed down the lane
      if (!trolley.ready) {
        trolley.yaw = want
        trolley.ready = true
      }
      let dy = want - trolley.yaw
      while (dy > Math.PI) dy -= Math.PI * 2
      while (dy < -Math.PI) dy += Math.PI * 2
      trolley.yaw += dy * (1 - Math.exp(-(s.tp ? 14 : 7) * dt))
      const fx = -Math.sin(trolley.yaw)
      const fz = -Math.cos(trolley.yaw)
      if (!s.tp) {
        // push back from whatever the cart's body runs into (rear, middle and nose)
        for (const [d, r] of [
          [CART_REACH - 0.32, 0.27],
          [CART_REACH, 0.29],
          [CART_REACH + 0.34, 0.26],
        ] as const) {
          const px = s.x + fx * d
          const pz = s.z + fz * d
          const [rx, rz] = resolveCollisions(layout.colliders, px, pz, r)
          s.x += rx - px
          s.z += rz - pz
        }
        ;[s.x, s.z] = resolveCollisions(layout.colliders, s.x, s.z, RADIUS)
      }
      trolley.x = s.x + fx * CART_REACH
      trolley.z = s.z + fz * CART_REACH
    }

    // natural head bob while walking
    s.bob += speed * dt * 2.4
    const bobK = Math.min(1, speed / WALK)
    // teleports glide in an arc over the shelf tops instead of through them
    const lift = s.tp ? Math.sin(Math.PI * s.tp.t) * Math.min(1.3, Math.hypot(s.tp.tx - s.tp.fx, s.tp.tz - s.tp.fz) * 0.12) : 0
    camera.position.set(s.x, EYE_HEIGHT + lift + Math.sin(s.bob * 2) * 0.018 * bobK, s.z)
    camera.rotation.set(s.pitch, s.yaw, Math.sin(s.bob) * 0.0035 * bobK, 'YXZ')
    camera.updateMatrixWorld()

    player.x = s.x
    player.z = s.z
    player.yaw = s.yaw
    player.pitch = s.pitch
    player.moving = speed > 0.1

    // hover pick (every other frame): screen centre when locked / on touch, cursor otherwise
    if (s.frame % 2 === 0) {
      const ui = useUI.getState()
      const locked = ui.locked
      let hit = -1
      if (locked || mobile || !s.pointer) {
        if (locked || mobile) {
          const d = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion)
          hit = pickRay(layout, camera.position.x, camera.position.y, camera.position.z, d.x, d.y, d.z, REACH)
        }
      } else hit = pickFromNdc(s.pointer.x, s.pointer.y)
      ui.setHovered(hit >= 0 ? { productId: products[layout.pickProduct[hit]].id, pick: hit } : null)
    }
  })

  return null
}
