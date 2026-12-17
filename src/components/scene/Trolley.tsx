import { useFrame } from '@react-three/fiber'
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import type { Product } from '../../types.ts'
import type { Layout } from '../../three/layout.ts'
import { getPackGeometry, PRODUCE_SHAPES } from '../../three/geometries.ts'
import { createProductMaterial, disposeMaterial } from '../../three/materials.ts'
import { useCart } from '../../store/cart.ts'
import { useCatalog } from '../../store/catalog.ts'
import { cartFx, player, trolley, useUI } from '../../store/ui.ts'
import { buildCart } from './Carts.tsx'

/* ───────────── the pushed cart (model shared with the parked carts) ───────────── */

/** usable interior of the cart's wire cart, packed along its length (cart's local z) */
const IN = { l: 0.66, w: 0.4, h: 0.4 }
/** cart floor (local): the wire cart's bottom grid */
const FLOOR = { y: 0.505, z: -0.01 }
const MAX_UNITS = 60

/* ───────────── packing the pile ───────────── */

interface Unit {
  key: string
  productId: string
  /** instance index within this product's mesh */
  k: number
}

interface Slot {
  /** local transform inside the cart (product geometry is unit-sized, bottom at origin) */
  m: THREE.Matrix4
  /** same item standing on the belt, real size, yaw relative to the belt */
  real: { w: number; h: number; d: number; lay: boolean; len: number; up: number }
}

const CS = 0.04
const NX = Math.round(IN.l / CS)
const NZ = Math.round(IN.w / CS)

function hash(s: string) {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619)
  return ((h >>> 0) % 1000) / 1000
}

/** Orientation for an item: only really tall things (2 L bottles, baguettes) lie down along the cart. */
function itemPose(p: Product) {
  const [w, h, d] = p.pack.size
  const lay = h > 0.34 && h > w * 1.25
  const ex = lay ? h : w
  const ey = lay ? w : h
  const ez = d
  return { w, h, d, lay, ex, ey, ez }
}

const _q = new THREE.Quaternion()
const _e = new THREE.Euler()
const _m = new THREE.Matrix4()
const _c = new THREE.Matrix4().makeTranslation(0, -0.5, 0)

/** Unit geometry → item of size (w,h,d), centred, optionally laid down, then placed with its bottom at y. */
function itemMatrix(out: THREE.Matrix4, w: number, h: number, d: number, lay: boolean, x: number, y: number, z: number, yaw: number, halfHeight: number) {
  // centre the unit geometry vertically, scale, rotate, then move into place
  out.copy(_c)
  out.premultiply(_m.makeScale(w, h, d))
  _e.set(0, yaw, lay ? Math.PI / 2 : 0, 'YXZ')
  _q.setFromEuler(_e)
  out.premultiply(_m.makeRotationFromQuaternion(_q))
  out.premultiply(_m.makeTranslation(x, y + halfHeight, z))
  return out
}

function packUnits(units: Unit[], byId: Record<string, Product>) {
  const heights = new Float32Array(NX * NZ)
  const slots = new Map<string, Slot>()
  units.forEach((u, idx) => {
    const p = byId[u.productId]
    if (!p) return
    const pose = itemPose(p)
    const f = Math.min(1, (IN.l - 0.01) / pose.ex, (IN.w - 0.01) / pose.ez, 0.34 / pose.ey)
    const ex = pose.ex * f
    const ez = pose.ez * f
    const ey = pose.ey * f
    const cx = Math.min(NX, Math.max(1, Math.ceil(ex / CS - 0.25)))
    const cz = Math.min(NZ, Math.max(1, Math.ceil(ez / CS - 0.25)))
    // lowest spot wins; jittered start so equal heights spread out instead of filling row by row
    const jitter = hash(u.key)
    let best = Infinity
    let bi = 0
    let bj = 0
    const total = (NX - cx + 1) * (NZ - cz + 1)
    const start = Math.floor(jitter * total)
    for (let n = 0; n < total; n++) {
      const t = (start + n) % total
      const i = t % (NX - cx + 1)
      const j = Math.floor(t / (NX - cx + 1))
      let base = 0
      for (let a = i; a < i + cx; a++) for (let b = j; b < j + cz; b++) base = Math.max(base, heights[a * NZ + b])
      // slight preference for the middle so the pile looks heaped rather than wall-hugging
      const mid = Math.abs(i + cx / 2 - NX / 2) / NX + Math.abs(j + cz / 2 - NZ / 2) / NZ
      const score = base + mid * 0.012
      if (score < best - 1e-6) {
        best = score
        bi = i
        bj = j
      }
    }
    let base = 0
    for (let a = bi; a < bi + cx; a++) for (let b = bj; b < bj + cz; b++) base = Math.max(base, heights[a * NZ + b])
    for (let a = bi; a < bi + cx; a++) for (let b = bj; b < bj + cz; b++) heights[a * NZ + b] = base + ey * 0.92
    const x = -IN.l / 2 + (bi + cx / 2) * CS
    const z = -IN.w / 2 + (bj + cz / 2) * CS
    const yaw = (hash(u.key + 'y') - 0.5) * 0.35 + (idx % 2 ? Math.PI : 0)
    const m = itemMatrix(new THREE.Matrix4(), pose.w * f, pose.h * f, pose.d * f, pose.lay, x, 0.011 + base, z, yaw, ey / 2)
    // on the belt things stand upright unless they are really long (baguettes, 2 L bottles)
    const beltLay = pose.h > 0.3
    slots.set(u.key, { m, real: { w: pose.w, h: pose.h, d: pose.d, lay: beltLay, len: beltLay ? pose.h : pose.w, up: beltLay ? pose.w : pose.h } })
  })
  return slots
}

/* ───────────── units derived from the cart ───────────── */

function unitCount(p: Product, qty: number) {
  if (p.unit === 'kg') return Math.min(6, Math.max(1, Math.round(qty * (PRODUCE_SHAPES.includes(p.pack.shape) && p.pack.size[0] < 0.12 ? 4 : 1.5))))
  return Math.min(8, Math.ceil(qty))
}

/** How many items the cart shows for the current cart (used to time the checkout animation). */
export function cartUnits(lines: { productId: string; qty: number }[], byId: Record<string, Product>) {
  let n = 0
  for (const l of lines) if (byId[l.productId]) n += unitCount(byId[l.productId], l.qty)
  return Math.min(MAX_UNITS, n)
}

interface Flight {
  from: { p: THREE.Vector3; q: THREE.Quaternion; s: THREE.Vector3 } | null
  t0: number
  dur: number
  /** when set the item travels from the cart onto the checkout belt */
  toBelt?: boolean
}

/* ───────────── one instanced mesh per product in the cart ───────────── */

function CartProduct({ product, count, hiRes, register }: { product: Product; count: number; hiRes: boolean; register: (id: string, m: THREE.InstancedMesh | null) => void }) {
  const geometry = getPackGeometry(product.pack.shape)
  const material = useMemo(() => createProductMaterial(product, hiRes), [product, hiRes])
  useEffect(() => () => disposeMaterial(material), [material])
  const ref = useRef<THREE.InstancedMesh>(null)
  useLayoutEffect(() => {
    const mesh = ref.current
    if (!mesh) return
    if (PRODUCE_SHAPES.includes(product.pack.shape) || ['fruits', 'vegetables'].includes(product.category)) {
      const col = new THREE.Color()
      const arr = new Float32Array(count * 3)
      for (let i = 0; i < count; i++) {
        col.set(i % 4 === 3 ? product.pack.colors[1] : product.pack.colors[0])
        col.offsetHSL((hash(product.id + i) - 0.5) * 0.03, 0, (hash(product.id + 'l' + i) - 0.5) * 0.08)
        col.toArray(arr, i * 3)
      }
      mesh.instanceColor = new THREE.InstancedBufferAttribute(arr, 3)
    }
    // hide until the first frame positions them
    for (let i = 0; i < count; i++) mesh.setMatrixAt(i, new THREE.Matrix4().makeScale(0, 0, 0))
    register(product.id, mesh)
    return () => register(product.id, null)
  }, [product, count, register])
  return <instancedMesh ref={ref} args={[geometry, material, count]} frustumCulled={false} raycast={() => null} />
}

/* ───────────── the cart the shopper pushes ───────────── */

export function Trolley({ layout, hiRes }: { layout: Layout; hiRes: boolean }) {
  const parts = useMemo(buildCart, [])
  useEffect(
    () => () => {
      parts.metal.dispose()
      parts.handle.dispose()
      parts.wheels.dispose()
    },
    [parts],
  )
  const byId = useCatalog((s) => s.byId)
  const lines = useCart((s) => s.lines)
  const kassa = useUI((s) => s.kassa)

  // ordered list of units: new ones are appended so earlier items keep their place in the pile
  const order = useRef<Unit[]>([])
  const flights = useRef(new Map<string, Flight>())
  const first = useRef(true)
  const [units, setUnits] = useState<Unit[]>([])
  useEffect(() => {
    const want = new Map<string, number>()
    for (const l of lines) {
      const p = byId[l.productId]
      if (p) want.set(p.id, unitCount(p, l.qty))
    }
    const now = performance.now()
    const kept = order.current.filter((u) => u.k < (want.get(u.productId) ?? 0))
    const have = new Map<string, number>()
    for (const u of kept) have.set(u.productId, (have.get(u.productId) ?? 0) + 1)
    const added: Unit[] = []
    for (const [id, n] of want) for (let k = have.get(id) ?? 0; k < n; k++) added.push({ key: `${id}#${k}`, productId: id, k })
    const next = [...kept, ...added].slice(0, MAX_UNITS)
    if (!first.current) {
      added.forEach((u, i) => {
        const o = cartFx.origin
        const fromShelf = o && o.productId === u.productId && now - o.at < 120_000
        let from: Flight['from'] = null
        if (fromShelf) {
          const p = byId[u.productId]
          from = {
            p: new THREE.Vector3(o.x, o.y, o.z),
            q: new THREE.Quaternion().setFromEuler(new THREE.Euler(0, player.yaw + Math.PI, 0)),
            s: new THREE.Vector3(...p.pack.size),
          }
        }
        flights.current.set(u.key, { from, t0: now + i * 90, dur: fromShelf ? 620 : 480 })
      })
    }
    first.current = false
    order.current = next
    setUnits(next)
  }, [lines, byId])

  const slots = useMemo(() => packUnits(units, byId), [units, byId])
  const counts = useMemo(() => {
    const c = new Map<string, number>()
    for (const u of units) c.set(u.productId, Math.max(c.get(u.productId) ?? 0, u.k + 1))
    return c
  }, [units])

  const meshes = useRef(new Map<string, THREE.InstancedMesh>())
  const register = useMemo(
    () => (id: string, m: THREE.InstancedMesh | null) => {
      if (m) meshes.current.set(id, m)
      else meshes.current.delete(id)
    },
    [],
  )

  // checkout: every unit leaves the cart for the belt, one after another
  const beltStart = useRef(0)
  useEffect(() => {
    if (!kassa) return
    const now = performance.now()
    beltStart.current = now + 900 + order.current.length * 85 + 500
    order.current.forEach((u, i) => flights.current.set(u.key, { from: null, t0: now + 900 + i * 85, dur: 520, toBelt: true }))
  }, [kassa])

  const cart = useRef<THREE.Group>(null)
  const shake = useRef({ jolt: 0, phase: 0 })
  const tmp = useMemo(
    () => ({
      world: new THREE.Matrix4(),
      target: new THREE.Matrix4(),
      p: new THREE.Vector3(),
      q: new THREE.Quaternion(),
      s: new THREE.Vector3(),
      p2: new THREE.Vector3(),
      q2: new THREE.Quaternion(),
      s2: new THREE.Vector3(),
      up: new THREE.Vector3(0, 1, 0),
      // contents frame: on the cart floor, packing x axis along the cart's length
      inner: new THREE.Matrix4().makeTranslation(0, FLOOR.y, FLOOR.z).multiply(new THREE.Matrix4().makeRotationY(Math.PI / 2)),
      belt: new THREE.Matrix4(),
    }),
    [],
  )

  useFrame((_, rawDt) => {
    const g = cart.current
    if (!g || !trolley.ready) return
    const dt = Math.min(0.05, rawDt)
    const now = performance.now()
    const sh = shake.current
    // a faint rattle while rolling, and a little jolt when something lands in it
    sh.phase += player.moving ? dt * 22 : 0
    sh.jolt *= Math.exp(-9 * dt)
    const rattle = (player.moving ? 0.0025 : 0) * Math.sin(sh.phase)
    g.position.set(trolley.x, rattle + sh.jolt * 0.4, trolley.z)
    // the model's handle is at -z: point its nose (+z) where the player is heading
    g.rotation.set(-sh.jolt, trolley.yaw + Math.PI, 0)
    g.updateMatrixWorld()
    tmp.world.multiplyMatrices(g.matrixWorld, tmp.inner)

    const lane = kassa ? layout.lanes[kassa.lane] : null
    let beltZ = lane ? lane.beltZ0 + 0.05 : 0
    const beltShift = lane ? Math.max(0, Math.min(0.45, ((now - beltStart.current) / 1000) * 0.32)) : 0

    const touched = new Set<THREE.InstancedMesh>()
    for (const u of units) {
      const slot = slots.get(u.key)
      const mesh = meshes.current.get(u.productId)
      if (!slot || !mesh) continue
      touched.add(mesh)
      const fl = flights.current.get(u.key)
      tmp.target.multiplyMatrices(tmp.world, slot.m)

      if (fl?.toBelt && lane) {
        // standing on the belt at real size, long side along the belt
        const r = slot.real
        const z = beltZ + r.len / 2
        beltZ += r.len + 0.03
        const jitterX = (hash(u.key + 'b') - 0.5) * 0.12
        itemMatrix(tmp.belt, r.w, r.h, r.d, r.lay, lane.x + jitterX, lane.beltY, Math.min(z + beltShift, lane.beltZ1 + 0.7), Math.PI / 2, r.up / 2)
        const t = Math.max(0, Math.min(1, (now - fl.t0) / fl.dur))
        if (t <= 0) {
          mesh.setMatrixAt(u.k, tmp.target)
          continue
        }
        tmp.target.decompose(tmp.p, tmp.q, tmp.s)
        tmp.belt.decompose(tmp.p2, tmp.q2, tmp.s2)
        const e = t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2
        tmp.p.lerp(tmp.p2, e)
        tmp.p.y += Math.sin(Math.PI * t) * 0.22
        tmp.q.slerp(tmp.q2, e)
        tmp.s.lerp(tmp.s2, e)
        mesh.setMatrixAt(u.k, tmp.target.compose(tmp.p, tmp.q, tmp.s))
        continue
      }

      if (fl && !fl.toBelt) {
        const t = (now - fl.t0) / fl.dur
        if (t < 0) {
          // not launched yet
          mesh.setMatrixAt(u.k, tmp.belt.makeScale(0, 0, 0))
          continue
        }
        if (t >= 1) {
          flights.current.delete(u.key)
          sh.jolt = Math.min(0.03, sh.jolt + 0.012)
          mesh.setMatrixAt(u.k, tmp.target)
          continue
        }
        tmp.target.decompose(tmp.p2, tmp.q2, tmp.s2)
        if (fl.from) {
          tmp.p.copy(fl.from.p)
          tmp.q.copy(fl.from.q)
          tmp.s.copy(fl.from.s)
        } else {
          // dropped in from just above the cart
          tmp.p.copy(tmp.p2).addScaledVector(tmp.up, 0.45)
          tmp.q.copy(tmp.q2)
          tmp.s.copy(tmp.s2)
        }
        const e = 1 - (1 - t) ** 3
        const arc = fl.from ? Math.sin(Math.PI * t) * Math.min(0.35, fl.from.p.distanceTo(tmp.p2) * 0.18) : 0
        tmp.p.lerp(tmp.p2, e)
        tmp.p.y += arc
        tmp.q.slerp(tmp.q2, e)
        tmp.s.lerp(tmp.s2, e)
        mesh.setMatrixAt(u.k, tmp.target.compose(tmp.p, tmp.q, tmp.s))
        continue
      }
      mesh.setMatrixAt(u.k, tmp.target)
    }
    for (const m of touched) m.instanceMatrix.needsUpdate = true
  })

  const products = [...counts.entries()].map(([id, n]) => ({ p: byId[id], n })).filter((x) => x.p)

  return (
    <>
      <group ref={cart}>
        <mesh geometry={parts.metal} castShadow raycast={() => null}>
          <meshStandardMaterial color="#d7dbe0" metalness={0.95} roughness={0.22} />
        </mesh>
        <mesh geometry={parts.handle} raycast={() => null}>
          <meshStandardMaterial color="#0f7a4a" roughness={0.4} />
        </mesh>
        <mesh geometry={parts.wheels} raycast={() => null}>
          <meshStandardMaterial color="#1a1a1a" roughness={0.7} />
        </mesh>
      </group>
      {products.map(({ p, n }) => (
        <CartProduct key={`${p.id}-${n}-${hiRes}`} product={p} count={n} hiRes={hiRes} register={register} />
      ))}
    </>
  )
}
