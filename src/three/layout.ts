import * as THREE from 'three'
import type { CategoryId, PackShape, Product } from '../types.ts'
import { mulberry } from './geometries.ts'

/* ──────────────────────────────────────────────────────────────────────────
 * Procedural store layout.
 * World units are metres. X runs across the store, Z from the back wall (-16)
 * to the entrance (+16). The customer enters at the front right.
 * ────────────────────────────────────────────────────────────────────────── */

export const STORE = { minX: -20, maxX: 20, minZ: -16, maxZ: 16, height: 5.4 }
export const EYE_HEIGHT = 1.65
/** names on the cashiers' badges, one per checkout lane */
export const CASHIERS = ['Dilnoza', 'Jasur', 'Madina', 'Sardor', 'Nilufar', 'Bekzod']

/** the store assistant stands near the entrance, turned towards the door */
export const HELPER = { x: 12.3, z: 9.7, yaw: 0.2 }

export const SPAWN = { x: 13, z: 13.2, yaw: 0.25 }

export type MatKey =
  | 'shelf' | 'shelfDark' | 'back' | 'lip' | 'wood' | 'woodDark' | 'fridgeBody' | 'fridgeInner'
  | 'glow' | 'counter' | 'counterTop' | 'belt' | 'steel' | 'brand' | 'brandYellow' | 'black'
  | 'pallet' | 'cardboard' | 'bin' | 'screen' | 'wall' | 'deliGlass' | 'doorGlass'

export interface Prim {
  mat: MatKey
  pos: [number, number, number]
  size: [number, number, number]
  rotY?: number
}

export interface Box2 {
  minX: number
  minZ: number
  maxX: number
  maxZ: number
}

export interface Sign {
  pos: [number, number, number]
  rotY: number
  w: number
  h: number
  title: string
  subtitle?: string
  number?: string
  color: string
  style: 'aisle' | 'wall' | 'lane' | 'header'
}

export interface PriceTag {
  productIndex: number
  pos: [number, number, number]
  rotY: number
  tilt: number
}

export interface Anchor {
  x: number
  z: number
  yaw: number
  pitch: number
}

export interface Zone {
  name: string
  box: Box2
  color: string
}

export interface Layout {
  /** per product index: flat list of 4x4 matrices */
  matrices: Float32Array[]
  colours: (Float32Array | null)[]
  counts: number[]
  /** pick boxes: 6 floats each (min xyz, max xyz) */
  pickBoxes: Float32Array
  pickProduct: Int32Array
  pickCount: number
  occluders: Float32Array
  colliders: Box2[]
  prims: Prim[]
  tags: PriceTag[]
  signs: Sign[]
  carts: { x: number; z: number; rotY: number }[]
  /** checkout lanes: belt centre x, belt start/end z, and the customer queue strip beside it */
  lanes: { x: number; beltZ0: number; beltZ1: number; beltY: number; queue: Box2; cashier: { x: number; z: number; name: string } }[]
  fixtures: Box2[]
  anchors: (Anchor | null)[]
  categoryAnchors: Partial<Record<CategoryId, Anchor>>
  zones: Zone[]
  lights: { x: number; z: number; len: number; alongZ: boolean }[]
  stats: { items: number; facings: number }
}

interface Surface {
  origin: THREE.Vector3 // front-left corner on the shelf top
  dir: THREE.Vector3 // along the shelf (left → right as seen by the customer)
  normal: THREE.Vector3 // towards the customer
  length: number
  depth: number
  clearance: number
}

const STACK: Partial<Record<PackShape, number>> = {
  can: 2, bar: 7, tub: 3, flatbread: 7, tray: 3, box: 4, jar: 2,
}
const LYING: PackShape[] = ['bar', 'tray', 'flatbread', 'sausage', 'long', 'cone']

export function buildLayout(products: Product[], quality: 'low' | 'medium' | 'high'): Layout {
  const rng = mulberry(20261215)
  const maxRows = quality === 'low' ? 1 : quality === 'medium' ? 2 : 3
  const productIndex = new Map(products.map((p, i) => [p.id, i]))
  const byCat = new Map<CategoryId, Product[]>()
  for (const p of products) {
    const list = byCat.get(p.category) ?? []
    list.push(p)
    byCat.set(p.category, list)
  }

  const mats: number[][] = products.map(() => [])
  const cols: (number[] | null)[] = products.map((p) =>
    ['fruits', 'vegetables'].includes(p.category) || ['round', 'long', 'cone', 'banana', 'grapes', 'greens'].includes(p.pack.shape) ? [] : null,
  )
  const pick: number[] = []
  const pickProduct: number[] = []
  const occ: number[] = []
  const colliders: Box2[] = []
  const fixtures: Box2[] = []
  const prims: Prim[] = []
  const tags: PriceTag[] = []
  const signs: Sign[] = []
  const carts: Layout['carts'] = []
  const checkoutLanes: Layout['lanes'] = []
  const anchors: (Anchor | null)[] = products.map(() => null)
  const lights: Layout['lights'] = []
  let facings = 0

  const m4 = new THREE.Matrix4()
  const q = new THREE.Quaternion()
  const e = new THREE.Euler()
  const s = new THREE.Vector3()
  const v = new THREE.Vector3()
  const colour = new THREE.Color()

  const box = (mat: MatKey, x: number, y: number, z: number, w: number, h: number, d: number, rotY = 0) =>
    prims.push({ mat, pos: [x, y, z], size: [w, h, d], rotY })
  const collide = (minX: number, minZ: number, maxX: number, maxZ: number, fixture = true) => {
    colliders.push({ minX, minZ, maxX, maxZ })
    if (fixture) fixtures.push({ minX, minZ, maxX, maxZ })
  }
  const occlude = (minX: number, minY: number, minZ: number, maxX: number, maxY: number, maxZ: number) =>
    occ.push(minX, minY, minZ, maxX, maxY, maxZ)

  /** Place one product instance. pos = centre of the item's bottom face. */
  function place(pi: number, x: number, y: number, z: number, yaw: number, w: number, h: number, d: number, extra?: { pitch?: number; roll?: number; tint?: boolean }) {
    e.set(extra?.pitch ?? 0, yaw, extra?.roll ?? 0, 'YXZ')
    q.setFromEuler(e)
    s.set(w, h, d)
    v.set(x, y, z)
    m4.compose(v, q, s)
    const arr = mats[pi]
    for (let k = 0; k < 16; k++) arr.push(m4.elements[k])
    const c = cols[pi]
    if (c) {
      const base = products[pi].pack.colors
      colour.set(rng() < 0.22 ? base[1] : base[0])
      colour.offsetHSL((rng() - 0.5) * 0.025, (rng() - 0.5) * 0.12, (rng() - 0.5) * 0.08)
      c.push(colour.r, colour.g, colour.b)
    }
    // axis-aligned pick box of the rotated item
    const cy = Math.abs(Math.cos(yaw))
    const sy = Math.abs(Math.sin(yaw))
    const hw = (w * cy + d * sy) / 2
    const hd = (w * sy + d * cy) / 2
    const tilt = Math.abs(extra?.pitch ?? 0)
    pick.push(x - hw, y - tilt * d * 0.5, z - hd, x + hw, y + h + tilt * d * 0.5, z + hd)
    pickProduct.push(pi)
  }

  function setAnchor(pi: number, at: THREE.Vector3, normal: THREE.Vector3, shelfY: number, standOff = 1.15) {
    if (anchors[pi]) return
    const x = at.x + normal.x * standOff
    const z = at.z + normal.z * standOff
    const dx = -normal.x
    const dz = -normal.z
    const yaw = Math.atan2(-dx, -dz)
    const pitch = Math.atan2(shelfY + 0.12 - EYE_HEIGHT, standOff)
    anchors[pi] = { x, z, yaw, pitch }
  }

  function fillSurface(surface: Surface, list: Product[], start: number, opts: { target?: [number, number]; tags?: boolean; maxStack?: number } = {}) {
    const { origin, dir, normal, length, depth, clearance } = surface
    const yaw = Math.atan2(normal.x, normal.z)
    const [tMin, tMax] = opts.target ?? [0.42, 0.85]
    let cursor = 0.02
    let idx = start
    let guard = 0
    while (cursor < length - 0.06 && guard++ < 200) {
      const p = list[idx % list.length]
      idx++
      const pi = productIndex.get(p.id)!
      const [w, h, d] = p.pack.size
      if (h > clearance - 0.015) continue
      const gap = p.pack.shape === 'bar' ? 0.004 : 0.007
      const step = w + gap
      const remain = length - cursor - 0.01
      if (step > remain) {
        if (guard > list.length * 3) break
        continue
      }
      const target = tMin + rng() * (tMax - tMin)
      const n = Math.max(1, Math.min(Math.floor(remain / step), Math.max(1, Math.round(target / step))))
      const stackMax = Math.min(opts.maxStack ?? 9, STACK[p.pack.shape] ?? 1)
      const stack = Math.max(1, Math.min(stackMax, Math.floor((clearance - 0.02) / (h + 0.002))))
      const rows = Math.max(1, Math.min(maxRows, Math.floor((depth - 0.02) / (d + 0.01))))
      for (let f = 0; f < n; f++) {
        for (let r = 0; r < rows; r++) {
          for (let k = 0; k < stack; k++) {
            const along = cursor + w / 2 + f * step + (rng() - 0.5) * 0.004
            const inward = 0.015 + d / 2 + r * (d + 0.01) + (rng() - 0.5) * 0.004
            const px = origin.x + dir.x * along - normal.x * inward
            const pz = origin.z + dir.z * along - normal.z * inward
            const py = origin.y + k * (h + 0.001)
            const jitter = LYING.includes(p.pack.shape) ? (rng() - 0.5) * 0.03 : (rng() - 0.5) * 0.07
            place(pi, px, py, pz, yaw + jitter, w, h, d)
          }
        }
      }
      facings += n
      const mid = cursor + (n * step) / 2
      setAnchor(pi, new THREE.Vector3(origin.x + dir.x * mid, 0, origin.z + dir.z * mid), normal, origin.y)
      if (opts.tags !== false) {
        const along = cursor + Math.min(0.06, (n * step) / 2)
        tags.push({
          productIndex: pi,
          pos: [origin.x + dir.x * along + normal.x * 0.013, origin.y - 0.022, origin.z + dir.z * along + normal.z * 0.013],
          rotY: yaw,
          tilt: 0,
        })
      }
      cursor += n * step + 0.016
    }
    return idx
  }

  /** A heap of loose produce in a (possibly tilted) bin. centre = bin floor centre. */
  function fillBin(p: Product, cx: number, cy: number, cz: number, w: number, d: number, normal: THREE.Vector3, tilt: number, layers = 2) {
    const pi = productIndex.get(p.id)!
    const [sw, sh, sd] = p.pack.size
    const yaw = Math.atan2(normal.x, normal.z)
    const along = new THREE.Vector3(normal.z, 0, -normal.x) // perpendicular in plane
    const lying = ['long', 'cone', 'banana', 'sausage'].includes(p.pack.shape)
    const isRound = p.pack.shape === 'round'
    const cellW = (lying ? sw : sw) * 0.92
    const cellD = (lying ? sd : sd) * 0.92
    const nx = Math.max(1, Math.floor(w / cellW))
    const nz = Math.max(1, Math.floor(d / cellD))
    for (let L = 0; L < layers; L++) {
      const inset = L * 0.5
      for (let i = 0; i < nx - L; i++) {
        for (let j = 0; j < nz - L; j++) {
          if (L > 0 && rng() < 0.18) continue
          const u = -w / 2 + (i + 0.5 + inset) * (w / nx) + (rng() - 0.5) * cellW * 0.25
          const t = -d / 2 + (j + 0.5 + inset) * (d / nz) + (rng() - 0.5) * cellD * 0.25
          // t > 0 → towards customer (front, lower when tilted)
          const lift = -Math.sin(tilt) * t + L * sh * 0.72
          const px = cx + along.x * u + normal.x * t * Math.cos(tilt)
          const pz = cz + along.z * u + normal.z * t * Math.cos(tilt)
          const py = cy + lift + (rng() - 0.5) * 0.006
          const k = 0.9 + rng() * 0.2
          const spin = isRound ? rng() * Math.PI * 2 : lying ? (rng() - 0.5) * 0.6 : (rng() - 0.5) * 0.25
          place(pi, px, py, pz, yaw + spin, sw * k, sh * k, sd * k, {
            pitch: p.pack.shape === 'round' ? (rng() - 0.5) * 0.5 : tilt * 0.6,
            roll: p.pack.shape === 'round' ? (rng() - 0.5) * 0.5 : 0,
          })
        }
      }
    }
    facings += 1
    setAnchor(pi, new THREE.Vector3(cx, 0, cz), normal, cy, 1.25)
    tags.push({
      productIndex: pi,
      pos: [cx + normal.x * (d / 2 + 0.02), cy - Math.sin(tilt) * (d / 2) + 0.03, cz + normal.z * (d / 2 + 0.02)],
      rotY: yaw,
      tilt: -0.35,
    })
  }

  // ── Gondolas (double-sided shelving) ─────────────────────────────────────
  const G_Z0 = -8.5
  const G_Z1 = 3.5
  const G_LEN = G_Z1 - G_Z0
  const LEVELS = [0.14, 0.53, 0.92, 1.31, 1.7]
  const gondolaX = [-5, -1.7, 1.6, 4.9, 8.2, 11.5, 14.8]
  const faceCats: [CategoryId, CategoryId][] = [
    ['grocery', 'grocery'],
    ['snacks', 'snacks'],
    ['sweets', 'sweets'],
    ['drinks', 'drinks'],
    ['juices', 'juices'],
    ['grocery', 'household'],
    ['household', 'water'],
  ]
  const aisleNames = [
    'Rice, Pasta & Snacks',
    'Chips & Sweets',
    'Chocolate & Soft Drinks',
    'Soft Drinks & Juices',
    'Juices, Tea & Coffee',
    'Household & Cleaning',
  ]

  gondolaX.forEach((gx, gi) => {
    const zc = (G_Z0 + G_Z1) / 2
    // structure
    box('shelfDark', gx, 0.06, zc, 0.98, 0.12, G_LEN)
    box('back', gx, 1.06, zc, 0.05, 1.96, G_LEN)
    box('shelf', gx, 2.06, zc, 1.0, 0.04, G_LEN)
    for (let b = 0; b <= Math.round(G_LEN / 1.25); b++) {
      const z = G_Z0 + Math.min(G_LEN, b * 1.25)
      box('shelf', gx, 1.05, z, 0.07, 2.04, 0.035)
    }
    for (const side of [-1, 1]) {
      for (let li = 0; li < LEVELS.length; li++) {
        const y = LEVELS[li]
        const sx = gx + side * 0.26
        if (li > 0) box('shelf', sx, y - 0.012, zc, 0.46, 0.022, G_LEN)
        box('lip', gx + side * 0.492, y - 0.026, zc, 0.012, 0.048, G_LEN)
      }
    }
    occlude(gx - 0.04, 0, G_Z0, gx + 0.04, 2.08, G_Z1)
    collide(gx - 0.52, G_Z0 - 0.55, gx + 0.52, G_Z1 + 0.55)

    // shelves both faces
    faceCats[gi].forEach((cat, si) => {
      const side = si === 0 ? -1 : 1
      const normal = new THREE.Vector3(side, 0, 0)
      // customer looking at face: "left→right" direction
      const dir = side === 1 ? new THREE.Vector3(0, 0, -1) : new THREE.Vector3(0, 0, 1)
      const list = byCat.get(cat) ?? []
      if (!list.length) return
      let ptr = Math.floor(rng() * list.length)
      for (let li = 0; li < LEVELS.length; li++) {
        const y = LEVELS[li]
        const clearance = li < LEVELS.length - 1 ? LEVELS[li + 1] - y - 0.03 : 0.36
        const origin = new THREE.Vector3(gx + side * 0.49, y, side === 1 ? G_Z1 : G_Z0)
        ptr = fillSurface({ origin, dir, normal, length: G_LEN, depth: 0.45, clearance }, list, ptr + li * 2)
      }
    })

    // end caps (front & back): promo displays
    for (const end of [1, -1]) {
      const ez = end === 1 ? G_Z1 + 0.27 : G_Z0 - 0.27
      box('shelfDark', gx, 0.06, ez, 0.98, 0.12, 0.52)
      box('back', gx, 0.95, end === 1 ? G_Z1 + 0.02 : G_Z0 - 0.02, 1.0, 1.75, 0.04)
      const normal = new THREE.Vector3(0, 0, end)
      const dir = new THREE.Vector3(end, 0, 0)
      const cat = faceCats[gi][end === 1 ? 0 : 1]
      const list = byCat.get(cat) ?? []
      ;[0.14, 0.62, 1.1].forEach((y, li) => {
        if (li > 0) box('shelf', gx, y - 0.012, ez, 0.98, 0.022, 0.5)
        box('lip', gx, y - 0.026, ez + end * 0.255, 0.98, 0.048, 0.012)
        const origin = new THREE.Vector3(gx - end * 0.49, y, ez + end * 0.25)
        fillSurface({ origin, dir, normal, length: 0.98, depth: 0.46, clearance: 0.44 }, list, gi * 3 + li * 5, { target: [0.3, 0.5] })
      })
      // brand header
      signs.push({
        pos: [gx, 1.95, ez + end * 0.0 + (end === 1 ? -0.2 : 0.2)],
        rotY: end === 1 ? 0 : Math.PI,
        w: 0.98,
        h: 0.32,
        title: CATEGORY_NAMES[faceCats[gi][end === 1 ? 0 : 1]],
        color: '#0f7a4a',
        style: 'header',
      })
    }
  })

  // aisle signs hanging between gondolas (aisle i between gondola i and i+1, plus the outer ones)
  const aisleXs = gondolaX.slice(0, -1).map((x, i) => (x + gondolaX[i + 1]) / 2)
  aisleXs.forEach((ax, i) => {
    for (const z of [G_Z1 - 0.6, G_Z0 + 0.6]) {
      signs.push({
        pos: [ax, 3.35, z],
        rotY: z > 0 ? 0 : Math.PI,
        w: 2.1,
        h: 0.62,
        number: String(i + 1),
        title: aisleNames[i],
        subtitle: `${CATEGORY_NAMES[faceCats[i][1]]} · ${CATEGORY_NAMES[faceCats[i + 1][0]]}`,
        color: '#0f7a4a',
        style: 'aisle',
      })
    }
    lights.push({ x: ax, z: (G_Z0 + G_Z1) / 2, len: G_LEN, alongZ: true })
  })
  lights.push({ x: gondolaX[0] - 1.6, z: (G_Z0 + G_Z1) / 2, len: G_LEN, alongZ: true })
  lights.push({ x: gondolaX[gondolaX.length - 1] + 2.2, z: (G_Z0 + G_Z1) / 2, len: G_LEN, alongZ: true })

  // ── Right wall shelving: water & big packs ───────────────────────────────
  {
    const wx = STORE.maxX - 0.3
    const z0 = G_Z0
    const z1 = G_Z1
    const len = z1 - z0
    box('back', STORE.maxX - 0.04, 1.1, (z0 + z1) / 2, 0.06, 2.2, len)
    box('shelfDark', wx, 0.06, (z0 + z1) / 2, 0.56, 0.12, len)
    const lv = [0.14, 0.62, 1.1, 1.58]
    const normal = new THREE.Vector3(-1, 0, 0)
    const dir = new THREE.Vector3(0, 0, -1)
    const list = [...(byCat.get('water') ?? []), ...(byCat.get('drinks') ?? []).filter((p) => p.pack.size[1] > 0.3)]
    let ptr = 0
    lv.forEach((y, li) => {
      if (li > 0) box('shelf', wx, y - 0.012, (z0 + z1) / 2, 0.54, 0.022, len)
      box('lip', wx - 0.275, y - 0.026, (z0 + z1) / 2, 0.012, 0.048, len)
      ptr = fillSurface({ origin: new THREE.Vector3(wx - 0.27, y, z1), dir, normal, length: len, depth: 0.52, clearance: 0.45 }, list, ptr, { target: [0.6, 1.1] })
    })
    for (let b = 0; b <= 9; b++) box('shelf', wx, 1.1, z0 + (len * b) / 9, 0.56, 2.2, 0.03)
    collide(STORE.maxX - 0.6, z0, STORE.maxX, z1)
    signs.push({ pos: [STORE.maxX - 0.02, 3.2, (z0 + z1) / 2], rotY: -Math.PI / 2, w: 4.6, h: 0.9, title: 'WATER & BEVERAGES', subtitle: 'Suv va ichimliklar', color: '#2aa6d8', style: 'wall' })
  }

  // ── Back wall: glass-door refrigerators (dairy & cold drinks) ────────────
  {
    const fx0 = -7
    const fx1 = STORE.maxX - 0.6
    const depth = 0.85
    const zBack = STORE.minZ
    const zFront = zBack + depth
    const doorW = 0.78
    const doors = Math.floor((fx1 - fx0) / doorW)
    const width = doors * doorW
    const cx = fx0 + width / 2
    const H = 2.25
    box('fridgeBody', cx, 0.08, zBack + depth / 2, width, 0.16, depth) // base
    box('fridgeBody', cx, H + 0.2, zBack + depth / 2, width, 0.4, depth) // canopy
    box('fridgeInner', cx, H / 2 + 0.08, zBack + 0.03, width, H, 0.05) // inner back
    box('glow', cx, H + 0.02, zFront - 0.06, width, 0.025, 0.04)
    const lv = [0.2, 0.62, 1.04, 1.46, 1.88]
    const dairy = byCat.get('dairy') ?? []
    const cold = [...(byCat.get('drinks') ?? []), ...(byCat.get('juices') ?? [])]
    const split = Math.floor(doors * 0.58)
    let pd = 0
    let pc = 0
    for (let dI = 0; dI < doors; dI++) {
      const x0 = fx0 + dI * doorW
      box('fridgeBody', x0, H / 2 + 0.1, zFront - 0.02, 0.045, H, 0.06) // mullion
      box('glow', x0, H / 2 + 0.1, zFront - 0.06, 0.012, H - 0.1, 0.012)
      box('doorGlass', x0 + doorW / 2, H / 2 + 0.12, zFront + 0.005, doorW - 0.05, H - 0.08, 0.012)
      box('steel', x0 + doorW - 0.08, 1.15, zFront + 0.03, 0.022, 0.75, 0.022) // handle
      const isDairy = dI < split
      lv.forEach((y, li) => {
        box('fridgeInner', x0 + doorW / 2, y - 0.012, zBack + depth / 2 - 0.02, doorW - 0.02, 0.018, depth - 0.16)
        box('lip', x0 + doorW / 2, y - 0.026, zFront - 0.09, doorW - 0.02, 0.04, 0.012)
        const origin = new THREE.Vector3(x0 + 0.02, y, zFront - 0.09)
        const list = isDairy ? dairy : cold
        const start = isDairy ? pd : pc
        const next = fillSurface(
          { origin, dir: new THREE.Vector3(1, 0, 0), normal: new THREE.Vector3(0, 0, 1), length: doorW - 0.04, depth: depth - 0.2, clearance: 0.39 },
          list,
          start + li,
          { target: [0.32, 0.72] },
        )
        if (isDairy) pd = next
        else pc = next
      })
    }
    box('fridgeBody', fx0 + width, H / 2 + 0.1, zFront - 0.02, 0.045, H, 0.06)
    occlude(fx0, 0, zBack, fx0 + width, H + 0.4, zBack + 0.06)
    collide(fx0 - 0.05, zBack, fx0 + width + 0.05, zFront + 0.05)
    const splitX = fx0 + split * doorW
    signs.push({ pos: [(fx0 + splitX) / 2, 3.4, zBack + 0.02], rotY: 0, w: 6, h: 1, title: 'DAIRY & EGGS', subtitle: 'Sut mahsulotlari', color: '#3f86c9', style: 'wall' })
    signs.push({ pos: [(splitX + fx0 + width) / 2, 3.4, zBack + 0.02], rotY: 0, w: 5, h: 1, title: 'CHILLED DRINKS', subtitle: 'Sovuq ichimliklar', color: '#d6262f', style: 'wall' })
    lights.push({ x: cx, z: zFront + 1.6, len: width, alongZ: false })
  }

  // ── Butcher: serviced deli counter (back-left) ───────────────────────────
  {
    const x0 = -19.2
    const x1 = -9
    const zc = -13.9
    const w = x1 - x0
    const cx = (x0 + x1) / 2
    box('counter', cx, 0.45, zc, w, 0.9, 0.9)
    box('counterTop', cx, 0.915, zc, w, 0.03, 0.95)
    box('fridgeInner', cx, 0.96, zc - 0.06, w - 0.1, 0.05, 0.7) // display deck
    box('deliGlass', cx, 1.22, zc + 0.36, w, 0.5, 0.02)
    box('deliGlass', cx, 1.47, zc - 0.03, w, 0.02, 0.75)
    box('glow', cx, 1.44, zc - 0.03, w - 0.2, 0.02, 0.04)
    box('steel', cx, 0.03, zc, w, 0.06, 0.92)
    // back wall prep area
    box('steel', cx, 0.45, STORE.minZ + 0.35, w, 0.9, 0.7)
    box('wall', cx, 1.7, STORE.minZ + 0.02, w, 1.4, 0.03)
    const meat = byCat.get('meat') ?? []
    const per = w / meat.length
    meat.forEach((p, i) => {
      fillBin(p, x0 + per * (i + 0.5), 0.99, zc - 0.05, per - 0.12, 0.62, new THREE.Vector3(0, 0, 1), 0.2, 1)
    })
    collide(x0 - 0.8, STORE.minZ, x1 + 0.05, zc + 0.5)
    signs.push({ pos: [cx, 3.3, STORE.minZ + 0.04], rotY: 0, w: 5.5, h: 1, title: 'BUTCHER & DELI', subtitle: "Go'sht va kolbasalar", color: '#b8323a', style: 'wall' })
    lights.push({ x: cx, z: zc + 0.4, len: w, alongZ: false })
  }

  // ── Bakery: wooden wall racks (left wall) + island tables ────────────────
  {
    const wx = STORE.minX + 0.32
    const z0 = -10.5
    const z1 = -2.6
    const len = z1 - z0
    box('woodDark', STORE.minX + 0.04, 1.2, (z0 + z1) / 2, 0.06, 2.4, len)
    box('woodDark', wx, 0.08, (z0 + z1) / 2, 0.6, 0.16, len)
    const lv = [0.18, 0.62, 1.06, 1.5]
    const bakery = byCat.get('bakery') ?? []
    let ptr = 0
    lv.forEach((y, li) => {
      if (li > 0) box('wood', wx, y - 0.018, (z0 + z1) / 2, 0.58, 0.03, len)
      box('lip', wx + 0.29, y - 0.03, (z0 + z1) / 2, 0.01, 0.04, len)
      ptr = fillSurface({ origin: new THREE.Vector3(wx + 0.29, y, z0), dir: new THREE.Vector3(0, 0, 1), normal: new THREE.Vector3(1, 0, 0), length: len, depth: 0.56, clearance: 0.42 }, bakery, ptr, { target: [0.5, 1.0] })
    })
    for (let b = 0; b <= 6; b++) box('woodDark', wx, 1.0, z0 + (len * b) / 6, 0.6, 2.0, 0.04)
    collide(STORE.minX, z0, STORE.minX + 0.65, z1)
    signs.push({ pos: [STORE.minX + 0.02, 3.2, (z0 + z1) / 2], rotY: Math.PI / 2, w: 4.5, h: 0.9, title: 'BAKERY', subtitle: 'Issiq non har kuni', color: '#c98a3d', style: 'wall' })

    // island tables with tandir non baskets
    const flat = bakery.filter((p) => p.pack.shape === 'flatbread' || p.pack.shape === 'loaf' || p.pack.shape === 'sausage')
    ;[-6.6].forEach((tz) => {
      const tx = -15.4
      box('woodDark', tx, 0.4, tz, 1.4, 0.8, 3.0)
      box('wood', tx, 0.82, tz, 1.5, 0.04, 3.1)
      for (let k = 0; k < 4; k++) {
        const bz = tz - 1.1 + k * 0.74
        const p = flat[k % flat.length]
        for (const side of [-1, 1]) {
          box('wood', tx + side * 0.36, 0.86, bz, 0.66, 0.04, 0.66)
          fillBin(p, tx + side * 0.36, 0.88, bz, 0.6, 0.6, new THREE.Vector3(side, 0, 0), 0.0, p.pack.shape === 'flatbread' ? 3 : 2)
        }
      }
      collide(tx - 0.78, tz - 1.58, tx + 0.78, tz + 1.58)
    })
    lights.push({ x: -16.5, z: (z0 + z1) / 2, len: len, alongZ: true })
  }

  // ── Fresh produce: angled tables + vegetable wall ────────────────────────
  {
    const fruits = byCat.get('fruits') ?? []
    const vegs = byCat.get('vegetables') ?? []
    const tables = [
      { x: -15.6, list: fruits },
      { x: -11.4, list: [...vegs].reverse() },
    ]
    const z0 = -0.6
    const z1 = 8.6
    const len = z1 - z0
    tables.forEach(({ x, list }, ti) => {
      box('woodDark', x, 0.36, (z0 + z1) / 2, 1.5, 0.72, len)
      box('wood', x, 0.74, (z0 + z1) / 2, 1.7, 0.05, len + 0.1)
      box('wood', x, 1.02, (z0 + z1) / 2, 0.1, 0.55, len) // centre divider
      const bins = Math.ceil(list.length / 2) + 1
      const per = len / bins
      let k = 0
      for (let b = 0; b < bins; b++) {
        for (const side of [-1, 1]) {
          const p = list[(k++ + ti) % list.length]
          const bz = z0 + per * (b + 0.5)
          const bx = x + side * 0.42
          box('bin', bx, 0.83 + 0.07, bz, 0.72, 0.03, per - 0.06, 0)
          box('wood', bx, 0.83, bz - per / 2 + 0.03, 0.74, 0.16, 0.03)
          fillBin(p, bx, 0.9, bz, per - 0.14, 0.66, new THREE.Vector3(side, 0, 0), 0, p.pack.shape === 'round' && p.pack.size[0] > 0.15 ? 1 : 2)
        }
      }
      collide(x - 0.9, z0 - 0.08, x + 0.9, z1 + 0.08)
    })
    // vegetable wall with misting canopy along the left wall
    const wx = STORE.minX + 0.45
    box('woodDark', STORE.minX + 0.05, 1.3, (z0 + z1) / 2, 0.08, 2.6, len)
    box('steel', wx, 2.25, (z0 + z1) / 2, 0.9, 0.06, len)
    box('glow', wx + 0.3, 2.21, (z0 + z1) / 2, 0.04, 0.02, len - 0.2)
    const tiers = [0.55, 0.95, 1.35]
    const wallList = [...vegs, ...fruits.slice(0, 4)]
    let wk = 0
    tiers.forEach((ty, ti) => {
      const depth = 0.5 - ti * 0.1
      const off = STORE.minX + 0.1 + depth / 2 + 0.25 - ti * 0.05
      box('woodDark', off, ty - 0.05, (z0 + z1) / 2, depth, 0.06, len)
      const n = 7
      for (let b = 0; b < n; b++) {
        const p = wallList[wk++ % wallList.length]
        const bz = z0 + (len / n) * (b + 0.5)
        fillBin(p, off, ty - 0.02, bz, len / n - 0.08, depth - 0.06, new THREE.Vector3(1, 0, 0), 0.32, 1)
      }
    })
    box('woodDark', STORE.minX + 0.45, 0.25, (z0 + z1) / 2, 0.9, 0.5, len)
    collide(STORE.minX, z0, STORE.minX + 0.95, z1)
    signs.push({ pos: [STORE.minX + 0.02, 3.3, (z0 + z1) / 2], rotY: Math.PI / 2, w: 6, h: 1, title: 'FRESH PRODUCE', subtitle: 'Meva va sabzavotlar', color: '#3f9d4a', style: 'wall' })
    lights.push({ x: -13.5, z: (z0 + z1) / 2, len, alongZ: true })
  }

  // ── Promo pallets in the front cross aisle ───────────────────────────────
  {
    const promo = [
      products.find((p) => p.name === 'Coca-Cola Original' && p.volume === '1.5 L'),
      products.find((p) => p.name === 'Pepsi Cola' && p.volume === '1.5 L'),
      products.find((p) => p.name.startsWith("Lay's Classic")),
      products.find((p) => p.name.startsWith('Still Mineral')),
    ].filter(Boolean) as Product[]
    const spots = [-0.05, 6.55, 3.25, 9.85]
    promo.forEach((p, i) => {
      const px = spots[i]
      const pz = 6.9
      const pi = productIndex.get(p.id)!
      box('pallet', px, 0.07, pz, 1.2, 0.14, 0.8)
      const [w, h, d] = p.pack.size
      const nx = Math.floor(1.14 / (w + 0.004))
      const nz = Math.floor(0.76 / (d + 0.004))
      const layers = p.pack.shape === 'bag' ? 4 : 3
      for (let L = 0; L < layers; L++) {
        const y = 0.14 + L * (h + 0.012)
        box('cardboard', px, y + 0.003, pz, 1.18, 0.006, 0.78)
        for (let a = 0; a < nx; a++)
          for (let b = 0; b < nz; b++) {
            const ix = px - ((nx - 1) * (w + 0.004)) / 2 + a * (w + 0.004)
            const iz = pz - ((nz - 1) * (d + 0.004)) / 2 + b * (d + 0.004)
            place(pi, ix, y + 0.006, iz, (rng() - 0.5) * 0.05, w, h, d)
          }
      }
      const top = 0.14 + layers * (h + 0.012)
      box('steel', px, top + 0.4, pz - 0.38, 0.03, 0.8, 0.03)
      signs.push({ pos: [px, top + 0.85, pz - 0.36], rotY: 0, w: 0.9, h: 0.45, title: p.brand, subtitle: 'Bestseller', color: p.pack.colors[0], style: 'header' })
      tags.push({ productIndex: pi, pos: [px + 0.3, 0.2, pz + 0.41], rotY: 0, tilt: 0 })
      setAnchor(pi, new THREE.Vector3(px, 0, pz + 0.4), new THREE.Vector3(0, 0, 1), top, 1.6)
      facings++
      collide(px - 0.65, pz - 0.45, px + 0.65, pz + 0.45)
    })
  }

  // ── Checkout lanes ───────────────────────────────────────────────────────
  {
    const lanes = [-11.5, -8, -4.5, -1, 2.5, 6]
    const z0 = 10.4
    const z1 = 13.2
    const zc = (z0 + z1) / 2
    const impulse = [...(byCat.get('sweets') ?? []).filter((p) => p.pack.shape === 'bar'), ...(byCat.get('drinks') ?? []).filter((p) => p.pack.shape === 'can')]
    lanes.forEach((lx, li) => {
      box('counter', lx, 0.42, zc, 0.85, 0.84, z1 - z0)
      box('counterTop', lx, 0.855, zc + 0.6, 0.88, 0.03, z1 - z0 - 1.2)
      box('belt', lx, 0.865, z0 + 0.75, 0.56, 0.03, 1.45)
      box('steel', lx - 0.31, 0.9, z0 + 0.75, 0.04, 0.07, 1.5)
      box('steel', lx + 0.31, 0.9, z0 + 0.75, 0.04, 0.07, 1.5)
      box('black', lx, 0.88, z0 + 1.6, 0.4, 0.04, 0.3) // scanner glass
      // cashier's side: the till sits on the counter, the cashier on a stool right beside the scanner
      box('black', lx + 0.3, 1.12, zc + 0.75, 0.05, 0.3, 0.4) // monitor facing the cashier
      box('screen', lx + 0.325, 1.12, zc + 0.75, 0.005, 0.26, 0.36)
      box('steel', lx + 0.3, 0.95, zc + 0.75, 0.04, 0.16, 0.04)
      box('black', lx - 0.33, 0.9, zc + 0.75, 0.09, 0.03, 0.16) // card terminal on the customer side
      box('counter', lx + 1.0, 0.38, zc + 0.95, 0.4, 0.76, 0.5) // cash drawer unit behind the cashier
      box('steel', lx + 0.95, 0.31, zc + 0.27, 0.05, 0.62, 0.05) // stool post
      box('black', lx + 0.95, 0.63, zc + 0.27, 0.34, 0.04, 0.34) // stool seat
      // lane light pole
      box('steel', lx - 0.38, 1.3, z0 + 0.05, 0.05, 2.6, 0.05)
      signs.push({ pos: [lx - 0.38, 2.75, z0 + 0.05], rotY: 0, w: 0.42, h: 0.42, number: String(li + 1), title: '', color: '#0f7a4a', style: 'lane' })
      // impulse rack facing the queue lane (customers wait between rack and belt)
      const rx = lx - 1.47
      box('shelfDark', rx - 0.14, 0.7, z0 + 0.75, 0.04, 1.4, 1.3) // back panel
      box('shelfDark', rx, 0.05, z0 + 0.75, 0.3, 0.1, 1.3)
      box('steel', rx, 1.42, z0 + 0.75, 0.3, 0.02, 1.3)
      ;[0.1, 0.42, 0.74, 1.06].forEach((y, k) => {
        if (k > 0) box('shelf', rx, y - 0.01, z0 + 0.75, 0.26, 0.02, 1.3)
        box('lip', rx + 0.135, y - 0.02, z0 + 0.75, 0.012, 0.04, 1.3)
        fillSurface({ origin: new THREE.Vector3(rx + 0.13, y, z0 + 0.1), dir: new THREE.Vector3(0, 0, 1), normal: new THREE.Vector3(1, 0, 0), length: 1.3, depth: 0.24, clearance: 0.29 }, impulse, li * 4 + k * 3, { target: [0.18, 0.3], maxStack: 5 })
      })
      collide(rx - 0.17, z0, rx + 0.16, z0 + 1.42)
      collide(lx - 0.45, z0, lx + 1.22, z1)
      checkoutLanes.push({
        x: lx,
        beltZ0: z0 + 0.06,
        beltZ1: z0 + 1.45,
        beltY: 0.88,
        queue: { minX: rx + 0.1, minZ: z0 - 1.2, maxX: lx - 0.4, maxZ: z1 - 0.3 },
        cashier: { x: lx + 0.95, z: zc + 0.27, name: CASHIERS[li % CASHIERS.length] },
      })
    })
    lights.push({ x: -2.5, z: 11.8, len: 20, alongZ: false })
    signs.push({ pos: [-2.5, 3.6, 9.6], rotY: 0, w: 6, h: 0.7, title: 'CHECKOUT · KASSA', subtitle: 'Cash · Uzcard · Humo · Visa', color: '#0f7a4a', style: 'aisle' })
  }

  // ── Customer service desk (front-left) ───────────────────────────────────
  {
    box('counter', -17.2, 0.55, 12.6, 3.2, 1.1, 0.8)
    box('counterTop', -17.2, 1.115, 12.6, 3.3, 0.03, 0.9)
    box('brand', -17.2, 0.55, 13.01, 3.2, 0.3, 0.02)
    box('wall', -17.2, 1.6, STORE.maxZ - 0.05, 4, 2.4, 0.05)
    collide(-18.9, 12.1, -15.5, STORE.maxZ)
    signs.push({ pos: [-17.2, 2.9, STORE.maxZ - 0.08], rotY: Math.PI, w: 3.6, h: 0.8, title: 'CUSTOMER SERVICE', subtitle: 'Mijozlarga xizmat · Pickup', color: '#0f7a4a', style: 'wall' })
  }

  // ── Shopping carts by the entrance ───────────────────────────────────────
  {
    for (let i = 0; i < 7; i++) carts.push({ x: 18.9, z: 9.3 + i * 0.34, rotY: Math.PI })
    collide(18.45, 8.6, STORE.maxX, 11.9)
    carts.push({ x: 6.6, z: -3.2, rotY: 0.18 })
    collide(6.3, -3.75, 6.9, -2.65)
    carts.push({ x: -8.3, z: 1.6, rotY: -1.2 })
    collide(-8.85, 1.25, -7.75, 1.95)
  }

  // the assistant (so you bump into him rather than walk through him)
  collide(HELPER.x - 0.26, HELPER.z - 0.2, HELPER.x + 0.26, HELPER.z + 0.2)

  // ── Store shell colliders (front wall has an entrance only for looks) ────
  collide(STORE.minX - 1, STORE.minZ - 1, STORE.maxX + 1, STORE.minZ + 0.02, false)
  collide(STORE.minX - 1, STORE.maxZ - 0.3, STORE.maxX + 1, STORE.maxZ + 1, false)
  collide(STORE.minX - 1, STORE.minZ - 1, STORE.minX + 0.05, STORE.maxZ + 1, false)
  collide(STORE.maxX - 0.05, STORE.minZ - 1, STORE.maxX + 1, STORE.maxZ + 1, false)
  // entry gate rail separating entrance and checkout exit
  box('steel', 8.6, 0.5, 13.0, 0.05, 1.0, 5.4)
  box('steel', 8.6, 1.0, 13.0, 0.06, 0.04, 5.4)
  collide(8.5, 10.3, 8.7, 15.7)
  lights.push({ x: 14, z: 6.5, len: 9, alongZ: false })
  lights.push({ x: -13, z: -12, len: 12, alongZ: false })
  lights.push({ x: 5, z: -12, len: 24, alongZ: false })
  lights.push({ x: 5, z: 6.6, len: 22, alongZ: false })

  // ── category anchors (first placed product of each category) ─────────────
  const categoryAnchors: Partial<Record<CategoryId, Anchor>> = {}
  products.forEach((p, i) => {
    if (!categoryAnchors[p.category] && anchors[i]) categoryAnchors[p.category] = anchors[i]!
  })

  const zones: Zone[] = [
    { name: 'Produce', box: { minX: -20, minZ: -1, maxX: -9.5, maxZ: 9 }, color: '#3f9d4a' },
    { name: 'Bakery', box: { minX: -20, minZ: -11, maxX: -13.5, maxZ: -2.3 }, color: '#c98a3d' },
    { name: 'Butcher', box: { minX: -20, minZ: -16, maxX: -9, maxZ: -13.4 }, color: '#b8323a' },
    { name: 'Dairy & Drinks', box: { minX: -7, minZ: -16, maxX: 19.4, maxZ: -15.1 }, color: '#3f86c9' },
    { name: 'Aisles', box: { minX: -5.6, minZ: -9, maxX: 15.4, maxZ: 4 }, color: '#8b6a3e' },
    { name: 'Checkout', box: { minX: -12.4, minZ: 10.4, maxX: 7.2, maxZ: 13.2 }, color: '#0f7a4a' },
    { name: 'Entrance', box: { minX: 10, minZ: 14.2, maxX: 16, maxZ: 16 }, color: '#e7b416' },
  ]

  return {
    matrices: mats.map((a) => new Float32Array(a)),
    colours: cols.map((c) => (c ? new Float32Array(c) : null)),
    counts: mats.map((a) => a.length / 16),
    pickBoxes: new Float32Array(pick),
    pickProduct: new Int32Array(pickProduct),
    pickCount: pickProduct.length,
    occluders: new Float32Array(occ),
    colliders,
    prims,
    tags,
    signs,
    carts,
    lanes: checkoutLanes,
    fixtures,
    anchors,
    categoryAnchors,
    zones,
    lights,
    stats: { items: pickProduct.length, facings },
  }
}

const CATEGORY_NAMES: Record<CategoryId, string> = {
  drinks: 'Soft drinks', water: 'Water', juices: 'Juices', dairy: 'Dairy', snacks: 'Snacks', sweets: 'Sweets',
  bakery: 'Bakery', fruits: 'Fruits', vegetables: 'Vegetables', meat: 'Meat', grocery: 'Grocery', household: 'Household',
}

/* ── Ray picking against item boxes (with shelf back-panels as occluders) ── */

export function pickRay(layout: Layout, ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, maxDist: number): number {
  const ix = 1 / (dx || 1e-9)
  const iy = 1 / (dy || 1e-9)
  const iz = 1 / (dz || 1e-9)
  const slab = (b: Float32Array, o: number): number => {
    let t1 = (b[o] - ox) * ix
    let t2 = (b[o + 3] - ox) * ix
    let tmin = Math.min(t1, t2)
    let tmax = Math.max(t1, t2)
    t1 = (b[o + 1] - oy) * iy
    t2 = (b[o + 4] - oy) * iy
    tmin = Math.max(tmin, Math.min(t1, t2))
    tmax = Math.min(tmax, Math.max(t1, t2))
    t1 = (b[o + 2] - oz) * iz
    t2 = (b[o + 5] - oz) * iz
    tmin = Math.max(tmin, Math.min(t1, t2))
    tmax = Math.min(tmax, Math.max(t1, t2))
    return tmax >= Math.max(tmin, 0) ? Math.max(tmin, 0) : Infinity
  }
  let best = maxDist
  const occ = layout.occluders
  for (let o = 0; o < occ.length; o += 6) {
    const t = slab(occ, o)
    if (t < best) best = t
  }
  let hit = -1
  const b = layout.pickBoxes
  const r2 = (maxDist + 0.6) * (maxDist + 0.6)
  for (let i = 0, o = 0; i < layout.pickCount; i++, o += 6) {
    const cx = (b[o] + b[o + 3]) * 0.5 - ox
    const cz = (b[o + 2] + b[o + 5]) * 0.5 - oz
    if (cx * cx + cz * cz > r2) continue
    const t = slab(b, o)
    if (t < best) {
      best = t
      hit = i
    }
  }
  return hit
}

/* ── circle-vs-AABB collision ── */
export function resolveCollisions(colliders: Box2[], x: number, z: number, r: number): [number, number] {
  for (let iter = 0; iter < 3; iter++) {
    let moved = false
    for (const c of colliders) {
      const nx = Math.max(c.minX, Math.min(x, c.maxX))
      const nz = Math.max(c.minZ, Math.min(z, c.maxZ))
      const dx = x - nx
      const dz = z - nz
      const d2 = dx * dx + dz * dz
      if (d2 < r * r) {
        if (d2 > 1e-8) {
          const d = Math.sqrt(d2)
          x = nx + (dx / d) * r
          z = nz + (dz / d) * r
        } else {
          // centre inside the box: push out along the shallowest axis
          const pushes = [x - c.minX + r, c.maxX - x + r, z - c.minZ + r, c.maxZ - z + r]
          const m = Math.min(...pushes)
          if (m === pushes[0]) x = c.minX - r
          else if (m === pushes[1]) x = c.maxX + r
          else if (m === pushes[2]) z = c.minZ - r
          else z = c.maxZ + r
        }
        moved = true
      }
    }
    if (!moved) break
  }
  return [x, z]
}

/** Nearest free standing spot to (x, z). */
export function freeSpot(layout: Layout, x: number, z: number): [number, number] {
  return resolveCollisions(layout.colliders, x, z, 0.32)
}

