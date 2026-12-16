import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import type { Product } from '../../types.ts'
import type { Layout } from '../../three/layout.ts'
import { getPackGeometry, PRODUCE_SHAPES } from '../../three/geometries.ts'
import { createProductMaterial, disposeMaterial } from '../../three/materials.ts'
import { useCart } from '../../store/cart.ts'
import { useCatalog } from '../../store/catalog.ts'
import { basketFx, player, useUI } from '../../store/ui.ts'

/* ───────────── the basket model (real size, metres; origin = floor centre) ───────────── */

const B = { l0: 0.38, w0: 0.24, l1: 0.44, w1: 0.3, h: 0.22 }
/** usable interior for the pile */
const IN = { l: 0.35, w: 0.21, h: 0.24 }
const MAX_UNITS = 40

function slotTexture() {
  const c = document.createElement('canvas')
  c.width = 256
  c.height = 128
  const g = c.getContext('2d')!
  g.fillStyle = '#fff'
  g.fillRect(0, 0, 256, 128)
  g.globalCompositeOperation = 'destination-out'
  // staggered rounded slots, solid bands at the rim and the base
  for (let row = 0; row < 4; row++) {
    const y = 20 + row * 23
    const off = row % 2 ? 16 : 0
    for (let x = 8 + off; x < 248; x += 32) {
      g.beginPath()
      g.roundRect(x, y, 22, 12, 6)
      g.fill()
    }
  }
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 4
  return t
}

function quad(a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, d: THREE.Vector3, uRepeat: number) {
  // a,b bottom edge (left→right), c,d top edge (right→left)
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute([a, b, c, a, c, d].flatMap((v) => [v.x, v.y, v.z]), 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, uRepeat, 0, uRepeat, 1, 0, 0, uRepeat, 1, 0, 1], 2))
  g.computeVertexNormals()
  return g
}

function buildBasket() {
  const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)
  const { l0, w0, l1, w1, h } = B
  const [x0, z0, x1, z1] = [l0 / 2, w0 / 2, l1 / 2, w1 / 2]
  const walls = mergeGeometries([
    quad(V(-x0, 0, z0), V(x0, 0, z0), V(x1, h, z1), V(-x1, h, z1), 1.6), // front
    quad(V(x0, 0, -z0), V(-x0, 0, -z0), V(-x1, h, -z1), V(x1, h, -z1), 1.6), // back
    quad(V(x0, 0, z0), V(x0, 0, -z0), V(x1, h, -z1), V(x1, h, z1), 1), // right end
    quad(V(-x0, 0, -z0), V(-x0, 0, z0), V(-x1, h, z1), V(-x1, h, -z1), 1), // left end
  ])!
  const solid: THREE.BufferGeometry[] = []
  const floor = new THREE.BoxGeometry(l0, 0.01, w0)
  floor.translate(0, 0.005, 0)
  solid.push(floor)
  // thick rolled rim
  const rimT = 0.016
  const rimH = 0.026
  for (const [len, x, z, rot] of [
    [l1 + rimT, 0, z1, 0],
    [l1 + rimT, 0, -z1, 0],
    [w1 + rimT, x1, 0, Math.PI / 2],
    [w1 + rimT, -x1, 0, Math.PI / 2],
  ] as const) {
    const r = new THREE.BoxGeometry(len, rimH, rimT)
    r.rotateY(rot)
    r.translate(x, h - rimH / 2 + 0.004, z)
    solid.push(r)
  }
  // four little feet
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) {
      const f = new THREE.BoxGeometry(0.05, 0.012, 0.03)
      f.translate(sx * (x0 - 0.04), -0.004, sz * (z0 - 0.03))
      solid.push(f)
    }
  // two handles, folded down over the long sides so they never hide what's inside
  const handles: THREE.BufferGeometry[] = []
  for (const sz of [-1, 1]) {
    const t = new THREE.TorusGeometry(0.15, 0.0075, 8, 28, Math.PI)
    const grip = new THREE.CylinderGeometry(0.013, 0.013, 0.11, 10)
    grip.rotateZ(Math.PI / 2)
    grip.translate(0, 0.15, 0)
    const hm = mergeGeometries([t.toNonIndexed(), grip.toNonIndexed()])!
    hm.rotateX(sz * 1.42)
    hm.translate(0, h - 0.012, sz * (z1 + 0.012))
    handles.push(hm)
  }
  return { walls, solid: mergeGeometries(solid.map((g) => g.toNonIndexed()))!, handles: mergeGeometries(handles)! }
}

/* ───────────── packing the pile ───────────── */

interface Unit {
  key: string
  productId: string
  /** instance index within this product's mesh */
  k: number
}

interface Slot {
  /** local transform inside the basket (product geometry is unit-sized, bottom at origin) */
  m: THREE.Matrix4
  /** same item standing on the belt, real size, yaw relative to the belt */
  real: { w: number; h: number; d: number; lay: boolean; len: number; up: number }
}

const CS = 0.025
const NX = Math.round(IN.l / CS)
const NZ = Math.round(IN.w / CS)

function hash(s: string) {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619)
  return ((h >>> 0) % 1000) / 1000
}

/** Orientation for an item: tall things lie down along the basket's length. */
function itemPose(p: Product) {
  const [w, h, d] = p.pack.size
  const lay = h > 0.14 && h > w * 1.25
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
    const f = Math.min(1, (IN.l - 0.01) / pose.ex, (IN.w - 0.01) / pose.ez, 0.16 / pose.ey)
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

/** How many items the basket shows for the current cart (used to time the checkout animation). */
export function basketUnits(lines: { productId: string; qty: number }[], byId: Record<string, Product>) {
  let n = 0
  for (const l of lines) if (byId[l.productId]) n += unitCount(byId[l.productId], l.qty)
  return Math.min(MAX_UNITS, n)
}

interface Flight {
  from: { p: THREE.Vector3; q: THREE.Quaternion; s: THREE.Vector3 } | null
  t0: number
  dur: number
  /** when set the item travels from the basket onto the checkout belt */
  toBelt?: boolean
}

/* ───────────── one instanced mesh per product in the basket ───────────── */

function BasketProduct({ product, count, hiRes, register }: { product: Product; count: number; hiRes: boolean; register: (id: string, m: THREE.InstancedMesh | null) => void }) {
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

/* ───────────── the basket the shopper carries ───────────── */

export function Basket({ layout, hiRes }: { layout: Layout; hiRes: boolean }) {
  const camera = useThree((s) => s.camera)
  const parts = useMemo(buildBasket, [])
  const tex = useMemo(slotTexture, [])
  useEffect(
    () => () => {
      parts.walls.dispose()
      parts.solid.dispose()
      parts.handles.dispose()
      tex.dispose()
    },
    [parts, tex],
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
        const o = basketFx.origin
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

  // checkout: every unit leaves the basket for the belt, one after another
  const beltStart = useRef(0)
  useEffect(() => {
    if (!kassa) return
    const now = performance.now()
    beltStart.current = now + 900 + order.current.length * 85 + 500
    order.current.forEach((u, i) => flights.current.set(u.key, { from: null, t0: now + 900 + i * 85, dur: 520, toBelt: true }))
  }, [kassa])

  const basket = useRef<THREE.Group>(null)
  const sway = useRef({ q: new THREE.Quaternion(), init: false, bob: 0, drop: 0 })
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
      off: new THREE.Vector3(),
      tilt: new THREE.Quaternion().setFromEuler(new THREE.Euler(0.72, -0.38, 0.05, 'YXZ')),
      belt: new THREE.Matrix4(),
    }),
    [],
  )

  useFrame((_, rawDt) => {
    const g = basket.current
    if (!g) return
    const dt = Math.min(0.05, rawDt)
    const now = performance.now()
    const sw = sway.current
    if (!sw.init) {
      sw.q.copy(camera.quaternion)
      sw.init = true
    }
    // the basket lags a little behind head turns and swings with each step
    sw.q.slerp(camera.quaternion, 1 - Math.exp(-13 * dt))
    sw.bob += (player.moving ? dt * 7.5 : 0)
    const walk = player.moving ? 1 : 0
    // a small dip whenever something lands in it
    sw.drop *= Math.exp(-7 * dt)
    // viewmodel: the whole basket is scaled down and brought closer to the eye by the same factor,
    // which looks identical on screen but never pokes into the shelves you stand next to
    const S = 0.5
    // on narrow (portrait phone) screens bring it towards the middle so it stays in view
    const aspect = (camera as THREE.PerspectiveCamera).aspect || 1.6
    const side = 0.3 * Math.min(1, Math.max(0.35, (aspect - 0.3) / 1.2))
    const narrow = Math.min(1, Math.max(0, (1.3 - aspect) / 0.8))
    tmp.off.set(side + Math.sin(sw.bob) * 0.008 * walk, -0.4 + Math.abs(Math.cos(sw.bob)) * 0.012 * walk - sw.drop - 0.14 * narrow, -0.82 - 0.55 * narrow).multiplyScalar(S)
    tmp.off.applyQuaternion(sw.q)
    g.position.copy(camera.position).add(tmp.off)
    g.quaternion.copy(sw.q).multiply(tmp.tilt)
    g.scale.setScalar(S)
    g.updateMatrixWorld()
    tmp.world.copy(g.matrixWorld)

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
          sw.drop = Math.min(0.03, sw.drop + 0.012)
          mesh.setMatrixAt(u.k, tmp.target)
          continue
        }
        tmp.target.decompose(tmp.p2, tmp.q2, tmp.s2)
        if (fl.from) {
          tmp.p.copy(fl.from.p)
          tmp.q.copy(fl.from.q)
          tmp.s.copy(fl.from.s)
        } else {
          // dropped in from just above the basket
          tmp.p.copy(tmp.p2).addScaledVector(camera.up, 0.18)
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
      <group ref={basket}>
        <mesh geometry={parts.walls} raycast={() => null}>
          <meshStandardMaterial color="#13895a" map={tex} alphaTest={0.5} side={THREE.DoubleSide} roughness={0.55} />
        </mesh>
        <mesh geometry={parts.solid} raycast={() => null}>
          <meshStandardMaterial color="#0f7a4a" roughness={0.5} />
        </mesh>
        <mesh geometry={parts.handles} raycast={() => null}>
          <meshStandardMaterial color="#ffd23f" roughness={0.4} />
        </mesh>
      </group>
      {products.map(({ p, n }) => (
        <BasketProduct key={`${p.id}-${n}-${hiRes}`} product={p} count={n} hiRes={hiRes} register={register} />
      ))}
    </>
  )
}
