import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import type { Product } from '../types.ts'
import { seeded } from '../lib/packArt.ts'

/**
 * Loose fruit & veg: a real silhouette per kind (apple dimple and stalk, tomato calyx,
 * lobed peppers, papery onions…) plus a procedural skin texture.
 *
 * Geometry carries two extra attributes:
 *  - color  (vertex colour)  — stalks, leaves, calyxes keep their own colour
 *  - aSkin  (0…1)            — how much of the per-instance colour the vertex takes
 * The skin texture is a data texture: R = shading / bump height, G = blush mask
 * (mixes towards the product's secondary colour).
 */

export type ProduceKind =
  | 'apple' | 'orange' | 'mandarin' | 'lemon' | 'pomegranate' | 'persimmon' | 'pear' | 'kiwi'
  | 'tomato' | 'potato' | 'onion' | 'cabbage' | 'pepper' | 'garlic' | 'radish'
  | 'cucumber' | 'eggplant' | 'carrot' | 'banana' | 'grapes' | 'greens'

const RULES: [RegExp, ProduceKind][] = [
  [/apple/i, 'apple'],
  [/mandarin|tangerine/i, 'mandarin'],
  [/orange/i, 'orange'],
  [/lemon|lime/i, 'lemon'],
  [/pomegranate|anor/i, 'pomegranate'],
  [/persimmon|xurmo/i, 'persimmon'],
  [/pear/i, 'pear'],
  [/kiwi/i, 'kiwi'],
  [/tomato/i, 'tomato'],
  [/potato/i, 'potato'],
  [/onion/i, 'onion'],
  [/cabbage/i, 'cabbage'],
  [/pepper/i, 'pepper'],
  [/garlic/i, 'garlic'],
  [/radish|turp/i, 'radish'],
  [/cucumber/i, 'cucumber'],
  [/eggplant|aubergine/i, 'eggplant'],
  [/carrot/i, 'carrot'],
]

export function produceKind(p: Product): ProduceKind | null {
  const s = p.pack.shape
  if (s === 'banana') return 'banana'
  if (s === 'grapes') return 'grapes'
  if (s === 'greens') return 'greens'
  if (s !== 'round' && s !== 'long' && s !== 'cone') return null
  for (const [re, k] of RULES) if (re.test(p.name)) return k
  return null
}

/* ───────────── geometry helpers ───────────── */

/** LatheGeometry duplicates the first meridian at 2π; average their normals so no seam line shows. */
export function weldLatheSeam(g: THREE.BufferGeometry, segments: number, points: number) {
  const n = g.attributes.normal as THREE.BufferAttribute
  const v = new THREE.Vector3()
  for (let j = 0; j < points; j++) {
    const a = j
    const b = segments * points + j
    v.set(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize()
    n.setXYZ(a, v.x, v.y, v.z)
    n.setXYZ(b, v.x, v.y, v.z)
  }
}

type V2 = [number, number]

/** Paint every vertex of a part with one colour / skin weight. */
function paint(g: THREE.BufferGeometry, colour: string | ((y: number, r: number) => [string, number]), skin = 1) {
  const pos = g.attributes.position as THREE.BufferAttribute
  const col = new Float32Array(pos.count * 3)
  const sk = new Float32Array(pos.count)
  const c = new THREE.Color()
  for (let i = 0; i < pos.count; i++) {
    if (typeof colour === 'string') {
      c.set(colour)
      sk[i] = skin
    } else {
      const [hex, s] = colour(pos.getY(i), Math.hypot(pos.getX(i), pos.getZ(i)))
      c.set(hex)
      sk[i] = s
    }
    col[i * 3] = c.r
    col[i * 3 + 1] = c.g
    col[i * 3 + 2] = c.b
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3))
  g.setAttribute('aSkin', new THREE.BufferAttribute(sk, 1))
  return g.index ? g.toNonIndexed() : g
}

/** Lathe from a closed outline (axis → rim → axis), with uv.v = height and optional radial lobes. */
function lathe(outline: V2[], segments = 16, lobes?: (phi: number, y: number) => number) {
  segments = Math.min(segments, 15)
  const pts = outline.map(([r, y]) => new THREE.Vector2(Math.max(0.0005, r), y))
  const g = new THREE.LatheGeometry(pts, segments)
  const pos = g.attributes.position as THREE.BufferAttribute
  const uv = g.attributes.uv as THREE.BufferAttribute
  let minY = Infinity
  let maxY = -Infinity
  for (let i = 0; i < pos.count; i++) {
    minY = Math.min(minY, pos.getY(i))
    maxY = Math.max(maxY, pos.getY(i))
  }
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i)
    const z = pos.getZ(i)
    const y = pos.getY(i)
    if (lobes) {
      const phi = Math.atan2(x, z)
      const k = lobes(phi, (y - minY) / (maxY - minY))
      pos.setX(i, x * k)
      pos.setZ(i, z * k)
    }
    uv.setY(i, (y - minY) / (maxY - minY))
  }
  g.computeVertexNormals()
  weldLatheSeam(g, segments, pts.length)
  return g
}

/** Outline sampled from a radius function r(t), t ∈ [0,1] bottom → top, with dimples at the poles. */
function outline(r: (t: number) => number, h: number, n = 14, dimpleBottom = 0, dimpleTop = 0): V2[] {
  // keep the poly count low: thousands of these sit in the bins; bump + smooth normals do the rest
  n = Math.min(n, 12)
  const out: V2[] = [[0, dimpleBottom]]
  for (let i = 1; i < n; i++) {
    const t = i / n
    out.push([r(t), t * h])
  }
  out.push([0, h - dimpleTop])
  return out
}

function stalk(len: number, rad: number, bend: number, colour: string, y0: number) {
  const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(0, y0, 0), new THREE.Vector3(bend * 0.3, y0 + len * 0.6, 0), new THREE.Vector3(bend, y0 + len, 0))
  const g = new THREE.TubeGeometry(curve, 5, rad, 6, false)
  return paint(g, colour, 0)
}

/** A flat pointed leaf (calyx sepal) lying out from the axis at height y. */
function sepal(angle: number, len: number, wid: number, y: number, droop: number, colour: string) {
  const s = new THREE.Shape()
  s.moveTo(0, -wid * 0.3)
  s.quadraticCurveTo(len * 0.5, -wid, len, 0)
  s.quadraticCurveTo(len * 0.5, wid, 0, wid * 0.3)
  s.lineTo(0, -wid * 0.3)
  const g = new THREE.ShapeGeometry(s, 4)
  g.rotateX(-Math.PI / 2)
  g.rotateZ(-droop)
  g.rotateY(angle)
  g.translate(0, y, 0)
  return paint(g, colour, 0)
}

function merge(parts: THREE.BufferGeometry[]) {
  const ready = parts.map((p) => (p.index ? p.toNonIndexed() : p))
  for (const p of ready) {
    if (!p.attributes.uv) p.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(p.attributes.position.count * 2), 2))
  }
  const g = mergeGeometries(ready)!
  g.computeBoundingBox()
  const b = g.boundingBox!
  const size = new THREE.Vector3()
  b.getSize(size)
  g.translate(-(b.min.x + size.x / 2), -b.min.y, -(b.min.z + size.z / 2))
  g.scale(1 / size.x, 1 / size.y, 1 / size.z)
  g.clearGroups()
  g.addGroup(0, g.attributes.position.count, 0)
  g.computeBoundingBox()
  g.computeBoundingSphere()
  return g
}

const sinPow = (t: number, p: number) => Math.pow(Math.max(0, Math.sin(Math.PI * t)), p)

/* ───────────── kinds ───────────── */

function build(kind: ProduceKind): THREE.BufferGeometry {
  switch (kind) {
    case 'apple': {
      const body = lathe(outline((t) => 0.5 * sinPow(t, 0.55) * (0.9 + 0.12 * t), 0.86, 30, 0.05, 0.13), 28, (phi, y) => 1 + 0.025 * Math.cos(phi * 5) * y)
      return merge([paint(body, (y) => [y > 0.7 ? '#fffbe8' : '#ffffff', 1]), stalk(0.16, 0.014, 0.05, '#5b3d1c', 0.7)])
    }
    case 'pear': {
      const r = (t: number) => {
        const lower = 0.5 * sinPow(Math.min(1, t * 1.55), 0.6)
        const upper = 0.26 * sinPow(0.5 + t * 0.5, 0.8) + 0.08
        return t < 0.45 ? lower : Math.max(upper, lower * (1 - (t - 0.45) * 1.4))
      }
      const body = lathe(outline(r, 1.25, 34, 0.04, 0.03), 24)
      return merge([paint(body, '#ffffff'), stalk(0.18, 0.016, 0.08, '#4d361b', 1.2)])
    }
    case 'orange':
    case 'mandarin': {
      const flat = kind === 'mandarin' ? 0.78 : 0.94
      const body = lathe(outline((t) => 0.5 * sinPow(t, 0.5), flat, 24, 0.015, 0.02), 28)
      const calyx = new THREE.CylinderGeometry(0.045, 0.05, 0.02, 7)
      calyx.translate(0, flat - 0.012, 0)
      return merge([paint(body, '#ffffff'), paint(calyx, '#5c6b22', 0)])
    }
    case 'lemon': {
      const r = (t: number) => 0.5 * sinPow(t, 0.85) * (1 - 0.25 * Math.exp(-Math.pow((t - 0.5) / 0.25, 2)) * 0) + (t < 0.06 || t > 0.94 ? 0.02 : 0)
      const body = lathe(outline(r, 1.25, 30), 22)
      body.rotateZ(Math.PI / 2)
      return merge([paint(body, '#ffffff')])
    }
    case 'kiwi': {
      const body = lathe(outline((t) => 0.5 * sinPow(t, 0.62), 1.35, 24, 0.02, 0.03), 18)
      body.rotateZ(Math.PI / 2)
      return merge([paint(body, '#ffffff')])
    }
    case 'pomegranate': {
      const body = lathe(outline((t) => 0.5 * sinPow(t, 0.55), 0.88, 26, 0.04, 0.02), 24, (phi) => 1 + 0.02 * Math.cos(phi * 6))
      const neck = new THREE.CylinderGeometry(0.075, 0.1, 0.09, 10, 1, true)
      neck.translate(0, 0.86, 0)
      const teeth = [0, 1, 2, 3, 4, 5].map((i) => {
        const t = new THREE.ConeGeometry(0.035, 0.09, 4)
        t.rotateZ(-0.5)
        t.translate(0.06, 0.93, 0)
        t.rotateY((i * Math.PI) / 3)
        return t
      })
      const crown = mergeGeometries([neck.toNonIndexed(), ...teeth.map((t) => t.toNonIndexed())])!
      return merge([paint(body, '#ffffff'), paint(crown, '#c78a7a', 0.65)])
    }
    case 'persimmon': {
      const body = lathe(outline((t) => 0.5 * sinPow(t, 0.42), 0.76, 26, 0.03, 0.03), 28, (phi) => 1 + 0.045 * Math.cos(phi * 4))
      const leaves = [0, 1, 2, 3].map((i) => sepal((i * Math.PI) / 2 + 0.4, 0.21, 0.11, 0.758, 0.1, '#57642a'))
      return merge([paint(body, '#ffffff'), ...leaves, stalk(0.05, 0.022, 0, '#4b4024', 0.73)])
    }
    case 'tomato': {
      const body = lathe(outline((t) => 0.5 * sinPow(t, 0.48), 0.72, 26, 0.02, 0.05), 30, (phi, y) => 1 + 0.05 * Math.cos(phi * 5) * Math.pow(y, 1.5))
      const leaves = [0, 1, 2, 3, 4].map((i) => sepal((i * Math.PI * 2) / 5 + 0.3, 0.18, 0.055, 0.712, 0.12, '#3d6b25'))
      return merge([paint(body, '#ffffff'), ...leaves, stalk(0.07, 0.018, 0.02, '#4a7a2a', 0.67)])
    }
    case 'pepper': {
      const r = (t: number) => (0.38 + 0.12 * t) * sinPow(0.12 + t * 0.88, 0.35) * (t > 0.9 ? 1 - (t - 0.9) * 3 : 1)
      const body = lathe(outline(r, 1.0, 30, 0.08, 0.1), 32, (phi, y) => 0.9 + 0.2 * Math.pow(Math.abs(Math.cos(phi * 2)), 0.5) * (0.5 + y * 0.5))
      const stem = stalk(0.2, 0.045, 0.06, '#3f6b22', 0.88)
      const collar = new THREE.CylinderGeometry(0.1, 0.13, 0.04, 10)
      collar.translate(0, 0.9, 0)
      return merge([paint(body, '#ffffff'), stem, paint(collar, '#4a7a2a', 0)])
    }
    case 'potato': {
      const g = new THREE.SphereGeometry(0.5, 14, 10)
      const pos = g.attributes.position as THREE.BufferAttribute
      const rnd = seeded('potato')
      const bumps = Array.from({ length: 7 }, () => [new THREE.Vector3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).normalize(), 0.03 + rnd() * 0.05] as const)
      const v = new THREE.Vector3()
      for (let i = 0; i < pos.count; i++) {
        v.fromBufferAttribute(pos, i)
        const n = v.clone().normalize()
        let k = 1
        for (const [d, a] of bumps) k += a * Math.pow(Math.max(0, n.dot(d)), 6)
        v.multiplyScalar(k)
        v.x *= 1.3
        v.y *= 0.82
        pos.setXYZ(i, v.x, v.y, v.z)
      }
      g.computeVertexNormals()
      return merge([paint(g, '#ffffff')])
    }
    case 'onion': {
      const r = (t: number) => 0.5 * sinPow(Math.min(1, t * 1.08), 0.55) * (t > 0.72 ? Math.max(0.05, 1 - (t - 0.72) * 2.6) : 1)
      const body = lathe(outline(r, 1.0, 34, 0.02, 0), 26, (phi, y) => 1 + 0.012 * Math.cos(phi * 9) * y)
      const roots = new THREE.CylinderGeometry(0.07, 0.04, 0.04, 8)
      roots.translate(0, 0.005, 0)
      return merge([paint(body, (y) => [y > 0.85 ? '#a88760' : '#ffffff', y > 0.85 ? 0.6 : 1]), paint(roots, '#8a7a5a', 0), stalk(0.08, 0.02, 0.03, '#9a7a4a', 0.96)])
    }
    case 'garlic': {
      const r = (t: number) => 0.5 * sinPow(Math.min(1, t * 1.15), 0.5) * (t > 0.66 ? Math.max(0.06, 1 - (t - 0.66) * 2.4) : 1)
      const body = lathe(outline(r, 1.0, 32, 0.05, 0), 32, (phi, y) => 1 + 0.07 * Math.pow(Math.abs(Math.cos(phi * 4)), 0.7) * Math.sin(Math.PI * y))
      return merge([paint(body, (y) => [y > 0.82 ? '#e9dcc6' : '#ffffff', 1]), stalk(0.12, 0.03, 0.02, '#cdbb98', 0.92)])
    }
    case 'cabbage': {
      const core = new THREE.SphereGeometry(0.47, 14, 10)
      core.scale(1, 0.92, 1)
      const parts = [paint(core, '#ffffff')]
      for (let i = 0; i < 5; i++) {
        const leaf = new THREE.SphereGeometry(0.505 + i * 0.006, 8, 6, i * 1.3, 2.2, 0.55, 2.0)
        leaf.scale(1, 0.92, 1)
        parts.push(paint(leaf, i % 2 ? '#d9e8b4' : '#c6dc96', 1))
      }
      return merge(parts)
    }
    case 'radish': {
      const r = (t: number) => 0.5 * sinPow(Math.min(1, 0.08 + t), 0.55) * (t < 0.35 ? 0.5 + t * 1.45 : 1)
      const body = lathe(outline(r, 1.5, 34, 0, 0.03), 24)
      // bottom white, top green
      return merge([paint(body, (y) => (y < 0.65 ? ['#f4f6ea', 0] : ['#ffffff', Math.min(1, (y - 0.65) / 0.25)])), stalk(0.1, 0.025, 0.02, '#7a9a4a', 1.47)])
    }
    case 'cucumber': {
      const r = (t: number) => 0.5 * sinPow(t, 0.28) * (0.92 + 0.08 * Math.sin(t * 3))
      const body = lathe(outline(r, 4.2, 30), 18, (phi) => 1 + 0.015 * Math.cos(phi * 6))
      body.rotateZ(Math.PI / 2)
      return merge([paint(body, '#ffffff')])
    }
    case 'eggplant': {
      const r = (t: number) => (0.5 - 0.22 * Math.pow(t, 1.4)) * sinPow(Math.min(1, t * 0.5 + 0.06), 0.3) * (t > 0.94 ? 0.6 : 1)
      const body = lathe(outline(r, 4.4, 34, 0.03, 0), 22)
      const leaves = [0, 1, 2, 3, 4].map((i) => sepal((i * Math.PI * 2) / 5, 0.5, 0.2, 4.12, 1.2, '#4b6b2a'))
      const cap = new THREE.CylinderGeometry(0.12, 0.24, 0.35, 10)
      cap.translate(0, 4.25, 0)
      const parts = [paint(body, '#ffffff'), ...leaves, paint(cap, '#4b6b2a', 0), stalk(0.55, 0.06, 0.15, '#5a6b30', 4.4)]
      for (const p of parts) p.rotateZ(Math.PI / 2)
      return merge(parts)
    }
    case 'carrot': {
      const r = (t: number) => (t > 0.94 ? 0.5 * Math.sqrt(Math.max(0, 1 - Math.pow((t - 0.94) / 0.06, 2))) : 0.5 * Math.pow(t / 0.94, 0.75))
      const body = lathe(outline(r, 4.5, 36), 16, (phi, y) => 1 + 0.03 * Math.sin(phi * 3 + y * 20))
      const stub = new THREE.CylinderGeometry(0.16, 0.2, 0.3, 8)
      stub.translate(0, 4.6, 0)
      const parts = [paint(body, '#ffffff'), paint(stub, '#4f7f2a', 0)]
      for (const p of parts) p.rotateZ(-Math.PI / 2)
      return merge(parts)
    }
    case 'banana':
      return bananaHand()
    case 'grapes':
      return grapeBunch()
    case 'greens':
      return herbBunch()
  }
}

function bananaHand() {
  const parts: THREE.BufferGeometry[] = []
  for (let i = 0; i < 5; i++) {
    const spread = (i - 2) * 0.16
    const lift = Math.abs(i - 2) * 0.04
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.16 + lift, spread * 0.25),
      new THREE.Vector3(0.3, 0.06 + lift, spread * 0.7),
      new THREE.Vector3(0.62, 0.08 + lift, spread * 1.05),
      new THREE.Vector3(0.9, 0.24 + lift, spread * 1.3),
    ])
    const T = 12
    const R = 6
    const tube = new THREE.TubeGeometry(curve, T, 0.075, R, false)
    const pos = tube.attributes.position as THREE.BufferAttribute
    const pts = curve.getSpacedPoints(T)
    const frames = curve.computeFrenetFrames(T, false)
    const col = new Float32Array(pos.count * 3)
    const sk = new Float32Array(pos.count)
    const c = new THREE.Color()
    for (let k = 0; k < pos.count; k++) {
      const seg = Math.floor(k / (R + 1))
      const j = k % (R + 1)
      const t = seg / T
      const ctr = pts[Math.min(T, seg)]
      // pentagonal (ridged) cross-section and tapered ends
      const taper = t < 0.12 ? 0.35 + (t / 0.12) * 0.6 : t > 0.9 ? 0.25 + ((1 - t) / 0.1) * 0.7 : 0.95 + Math.sin(Math.PI * t) * 0.05
      const ridge = 1 - 0.07 * Math.abs(Math.cos(((j / R) * Math.PI * 5) / 2))
      const n = frames.normals[Math.min(T, seg)]
      const b = frames.binormals[Math.min(T, seg)]
      const a = (j / R) * Math.PI * 2
      const rr = 0.075 * taper * ridge
      pos.setXYZ(
        k,
        ctr.x + (Math.cos(a) * n.x + Math.sin(a) * b.x) * rr,
        ctr.y + (Math.cos(a) * n.y + Math.sin(a) * b.y) * rr,
        ctr.z + (Math.cos(a) * n.z + Math.sin(a) * b.z) * rr,
      )
      // dark tip, green-brown neck, yellow skin
      const [hex, s] = t > 0.95 ? ['#2a2014', 0] : t < 0.1 ? ['#8a9a4a', 0.35] : ['#ffffff', 1]
      c.set(hex)
      col.set([c.r, c.g, c.b], k * 3)
      sk[k] = s
    }
    tube.computeVertexNormals()
    tube.setAttribute('color', new THREE.BufferAttribute(col, 3))
    tube.setAttribute('aSkin', new THREE.BufferAttribute(sk, 1))
    parts.push(tube.toNonIndexed())
  }
  const crown = new THREE.CylinderGeometry(0.05, 0.07, 0.16, 8)
  crown.rotateZ(Math.PI / 2.4)
  crown.translate(-0.05, 0.2, 0)
  parts.push(paint(crown, '#6f7a3a', 0.2))
  return merge(parts)
}

function grapeBunch() {
  const parts: THREE.BufferGeometry[] = []
  const rng = seeded('grapes')
  for (let layer = 0; layer < 8; layer++) {
    const y = 1 - layer * 0.12
    const ring = Math.max(1, 7 - layer)
    const rad = 0.06 + (7 - layer) * 0.045
    for (let k = 0; k < ring; k++) {
      const a = (k / ring) * Math.PI * 2 + layer * 0.7
      const s = new THREE.SphereGeometry(0.1, 7, 5)
      s.scale(1, 1.3, 1)
      s.translate(Math.cos(a) * rad + (rng() - 0.5) * 0.04, y + (rng() - 0.5) * 0.03, Math.sin(a) * rad)
      parts.push(paint(s, '#ffffff'))
    }
  }
  parts.push(stalk(0.2, 0.018, 0.06, '#6b5a2a', 1.08))
  return merge(parts)
}

/** Feathery dill: crossed alpha-tested cards around a stalk bundle. */
function herbBunch() {
  const parts: THREE.BufferGeometry[] = []
  for (let i = 0; i < 6; i++) {
    const card = new THREE.PlaneGeometry(0.55, 0.85, 1, 3)
    card.translate(0, 0.62, 0)
    // lean outward slightly
    const p = card.attributes.position as THREE.BufferAttribute
    for (let k = 0; k < p.count; k++) p.setZ(k, p.getZ(k) + (p.getY(k) - 0.2) * 0.12)
    card.rotateY((i / 6) * Math.PI)
    parts.push(paint(card, '#ffffff'))
  }
  const stems = new THREE.CylinderGeometry(0.06, 0.05, 0.4, 8)
  stems.translate(0, 0.2, 0)
  const sg = paint(stems, '#7fa85a', 0.4)
  // stems use the bottom (solid) strip of the herb texture
  const uv = new Float32Array(sg.attributes.position.count * 2).fill(0.02)
  sg.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
  parts.push(sg)
  return merge(parts)
}

const geoCache = new Map<ProduceKind, THREE.BufferGeometry>()
export function getProduceGeometry(kind: ProduceKind) {
  let g = geoCache.get(kind)
  if (!g) geoCache.set(kind, (g = build(kind)))
  return g
}

/* ───────────── skin textures ───────────── */

function dataTexture(size: number, fill: (x: number, y: number, set: (r: number, g: number, a?: number) => void) => void, alpha = false) {
  const data = new Uint8Array(size * size * 4)
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4
      fill(x / size, y / size, (r, g, a = 1) => {
        data[i] = Math.max(0, Math.min(255, r * 255))
        data[i + 1] = Math.max(0, Math.min(255, g * 255))
        data[i + 2] = 0
        data[i + 3] = alpha ? Math.max(0, Math.min(255, a * 255)) : 255
      })
    }
  const t = new THREE.DataTexture(data, size, size, THREE.RGBAFormat)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.magFilter = THREE.LinearFilter
  t.minFilter = THREE.LinearMipmapLinearFilter
  t.generateMipmaps = true
  t.colorSpace = THREE.NoColorSpace
  t.needsUpdate = true
  t.userData.shared = true
  return t
}

/** Smooth periodic value noise on the unit square. */
function noise2(seed: string, cells: number) {
  const rnd = seeded(seed)
  const grid = Array.from({ length: cells * cells }, () => rnd())
  const at = (i: number, j: number) => grid[((j % cells) + cells) % cells * cells + (((i % cells) + cells) % cells)]
  return (u: number, v: number) => {
    const x = u * cells
    const y = v * cells
    const i = Math.floor(x)
    const j = Math.floor(y)
    const fx = x - i
    const fy = y - j
    const sx = fx * fx * (3 - 2 * fx)
    const sy = fy * fy * (3 - 2 * fy)
    const a = at(i, j) + (at(i + 1, j) - at(i, j)) * sx
    const b = at(i, j + 1) + (at(i + 1, j + 1) - at(i, j + 1)) * sx
    return a + (b - a) * sy
  }
}

function fbm(seed: string, base: number, oct = 3) {
  const ns = Array.from({ length: oct }, (_, i) => noise2(seed + i, base * 2 ** i))
  return (u: number, v: number) => {
    let s = 0
    let w = 0.5
    let t = 0
    for (const n of ns) {
      s += n(u, v) * w
      t += w
      w *= 0.5
    }
    return s / t
  }
}

function speckles(seed: string, count: number, size: number) {
  const rnd = seeded(seed)
  const pts = Array.from({ length: count }, () => [rnd(), rnd(), size * (0.5 + rnd())] as const)
  // bucket for speed
  const B = 16
  const buckets: (typeof pts)[number][][] = Array.from({ length: B * B }, () => [])
  for (const p of pts) buckets[Math.floor(p[1] * B) * B + Math.floor(p[0] * B)].push(p)
  return (u: number, v: number) => {
    const bi = Math.floor(u * B)
    const bj = Math.floor(v * B)
    let m = 0
    for (let dj = -1; dj <= 1; dj++)
      for (let di = -1; di <= 1; di++) {
        const list = buckets[(((bj + dj) % B) + B) % B * B + ((((bi + di) % B) + B) % B)]
        for (const [x, y, s] of list) {
          let dx = Math.abs(u - x)
          let dy = Math.abs(v - y)
          dx = Math.min(dx, 1 - dx)
          dy = Math.min(dy, 1 - dy)
          const d = Math.hypot(dx, dy * 0.6) / s
          if (d < 1) m = Math.max(m, 1 - d)
        }
      }
    return m
  }
}

const texCache = new Map<ProduceKind, THREE.DataTexture>()

/** R = shade/bump (1 = untouched), G = blush towards the secondary colour. */
export function getSkinTexture(kind: ProduceKind): THREE.DataTexture {
  const hit = texCache.get(kind)
  if (hit) return hit
  const S = 256
  let t: THREE.DataTexture
  switch (kind) {
    case 'apple':
    case 'pear': {
      const n = fbm(kind, 4)
      const streak = noise2(kind + 's', 40)
      const dots = speckles(kind + 'd', kind === 'pear' ? 900 : 500, 0.006)
      const stN = noise2(kind + 'st', 36)
      t = dataTexture(S, (u, v, set) => {
        const st = stN(u, v * 0.08)
        const blush = Math.max(0, Math.min(0.45, (n(u, v) - 0.48) * 1.1)) * (0.55 + 0.45 * st) + (v > 0.96 ? 0.25 : 0) + (v < 0.08 ? 0.12 : 0)
        const shade = 0.9 + 0.1 * st - dots(u, v) * 0.22 + (streak(u, v * 0.1) - 0.5) * 0.08
        set(shade, kind === 'pear' ? blush * 0.5 : blush)
      })
      break
    }
    case 'orange':
    case 'mandarin':
    case 'lemon': {
      const pores = speckles(kind, 2600, 0.0055)
      const n = fbm(kind, 5)
      t = dataTexture(S, (u, v, set) => set(0.97 - pores(u, v) * 0.28 + (n(u, v) - 0.5) * 0.06, Math.max(0, n(u, v) - 0.55) * 0.9))
      break
    }
    case 'kiwi': {
      const fuzz = noise2('kiwi', 128)
      const n = fbm('kiwi2', 6)
      t = dataTexture(S, (u, v, set) => set(0.78 + fuzz(u, v) * 0.3 + (n(u, v) - 0.5) * 0.15, n(u, v) * 0.5))
      break
    }
    case 'potato': {
      const eyes = speckles('eyes', 22, 0.025)
      const dots = speckles('pdots', 900, 0.004)
      const n = fbm('potato', 6)
      t = dataTexture(S, (u, v, set) => set(0.86 + (n(u, v) - 0.5) * 0.3 - eyes(u, v) * 0.45 - dots(u, v) * 0.2, Math.max(0, n(u, v) - 0.5)))
      break
    }
    case 'onion':
    case 'garlic': {
      const lines = noise2(kind, 64)
      const n = fbm(kind + 'n', 3)
      t = dataTexture(S, (u, v, set) => {
        const l = lines(u, v * 0.05)
        set(0.82 + l * 0.22 + (n(u, v) - 0.5) * 0.12, Math.max(0, Math.min(1, (n(u, v) - 0.45) * 2 + (kind === 'garlic' ? (v > 0.3 ? 0.5 * l : 0) : 0))))
      })
      break
    }
    case 'tomato':
    case 'pepper':
    case 'persimmon':
    case 'pomegranate':
    case 'eggplant': {
      const n = fbm(kind, 4)
      const fine = noise2(kind + 'f', 96)
      const seeds = speckles('pg', 400, 0.01)
      t = dataTexture(S, (u, v, set) => {
        const top = kind === 'tomato' && v > 0.82 ? (v - 0.82) * 2.5 : 0
        set(0.95 + (fine(u, v) - 0.5) * 0.06 - (kind === 'pomegranate' ? seeds(u, v) * 0.15 : 0), kind === 'pepper' || kind === 'eggplant' ? 0 : Math.max(0, Math.min(1, (n(u, v) - 0.6) * 1.5 + top)))
      })
      break
    }
    case 'cucumber': {
      const warts = speckles('warts', 700, 0.012)
      const stripes = noise2('cstripes', 10)
      t = dataTexture(S, (u, v, set) => {
        const st = stripes(u * 1.0, v * 0.1)
        set(0.9 - warts(u, v) * 0.3 + (st - 0.5) * 0.15, Math.max(0, st - 0.45) * 1.2)
      })
      break
    }
    case 'carrot': {
      const rings = noise2('rings', 48)
      t = dataTexture(S, (u, v, set) => {
        const r = rings(u * 0.1, v)
        set(0.86 + (r > 0.72 ? -0.35 * (r - 0.72) * 3.5 : 0) + r * 0.1, r * 0.3)
      })
      break
    }
    case 'radish':
    case 'cabbage': {
      const veins = noise2(kind, 24)
      const n = fbm(kind + 'n', 4)
      t = dataTexture(S, (u, v, set) => {
        const vein = Math.abs(veins(u * 0.2, v) - 0.5) < 0.03 ? 0.15 : 0
        set(0.92 + vein * 0.6 + (n(u, v) - 0.5) * 0.12, Math.max(0, n(u, v) - 0.5) * 1.2)
      })
      break
    }
    case 'banana': {
      const marks = speckles('bmarks', 140, 0.01)
      const lines = noise2('blines', 32)
      t = dataTexture(S, (u, v, set) => set(0.95 - marks(u, v) * 0.45 + (lines(u * 0.08, v) - 0.5) * 0.08, 0))
      break
    }
    case 'grapes': {
      const bloom = fbm('bloom', 8)
      t = dataTexture(S, (u, v, set) => set(0.84 + bloom(u, v) * 0.14, bloom(u, v) * 0.22))
      break
    }
    case 'greens': {
      // dill fronds: thin branching needles on transparent background; bottom strip solid for stems
      const c = document.createElement('canvas')
      c.width = c.height = S
      const ctx = c.getContext('2d')!
      const rnd = seeded('dill')
      ctx.strokeStyle = '#ff0000'
      ctx.lineCap = 'round'
      const branch = (x: number, y: number, a: number, len: number, w: number, depth: number) => {
        const x2 = x + Math.cos(a) * len
        const y2 = y + Math.sin(a) * len
        ctx.lineWidth = w
        ctx.beginPath()
        ctx.moveTo(x, y)
        ctx.lineTo(x2, y2)
        ctx.stroke()
        if (depth > 0) {
          const n = depth > 1 ? 5 : 7
          for (let i = 1; i <= n; i++) {
            const t = i / (n + 1)
            const bx = x + (x2 - x) * t
            const by = y + (y2 - y) * t
            for (const side of [-1, 1]) branch(bx, by, a + side * (0.6 + rnd() * 0.4), len * (0.42 - t * 0.12), Math.max(0.6, w * 0.55), depth - 1)
          }
        }
      }
      for (let i = 0; i < 5; i++) branch(S * (0.3 + i * 0.1), S * 0.98, -Math.PI / 2 + (i - 2) * 0.16 + (rnd() - 0.5) * 0.1, S * 0.62, 2.6, 2)
      ctx.fillStyle = '#ff0000'
      ctx.fillRect(0, S - 6, S, 6)
      const img = ctx.getImageData(0, 0, S, S).data
      const n = noise2('dilln', 32)
      t = dataTexture(
        S,
        (u, v, set) => {
          // DataTexture rows go bottom → top; canvas rows top → bottom
          const px = Math.floor(u * S)
          const py = S - 1 - Math.floor(v * S)
          const a = img[(py * S + px) * 4 + 3] / 255
          set(0.85 + n(u, v) * 0.25, n(u, v) * 0.6, a)
        },
        true,
      )
      break
    }
  }
  texCache.set(kind, t!)
  return t!
}

/* ───────────── material ───────────── */

const ROUGH: Partial<Record<ProduceKind, number>> = {
  apple: 0.36, pear: 0.5, orange: 0.55, mandarin: 0.5, lemon: 0.45, kiwi: 0.95, potato: 0.92, onion: 0.55, garlic: 0.7,
  tomato: 0.22, pepper: 0.18, eggplant: 0.2, persimmon: 0.3, pomegranate: 0.45, cucumber: 0.5, carrot: 0.75,
  cabbage: 0.6, radish: 0.55, banana: 0.55, grapes: 0.35, greens: 0.8,
}

export function createProduceMaterial(p: Product, kind: ProduceKind) {
  const map = getSkinTexture(kind)
  const glossy = ['apple', 'tomato', 'pepper', 'eggplant', 'persimmon'].includes(kind)
  const m = new THREE.MeshPhysicalMaterial({
    color: '#ffffff',
    vertexColors: true,
    map,
    bumpMap: kind === 'greens' ? null : map,
    bumpScale: kind === 'potato' || kind === 'kiwi' ? 2.2 : kind === 'orange' || kind === 'mandarin' || kind === 'lemon' ? 1.4 : 0.8,
    roughness: ROUGH[kind] ?? 0.5,
    clearcoat: glossy ? 0.6 : kind === 'grapes' ? 0.15 : 0,
    clearcoatRoughness: 0.25,
    side: kind === 'greens' ? THREE.DoubleSide : THREE.FrontSide,
    alphaTest: kind === 'greens' ? 0.4 : 0,
    sheen: kind === 'kiwi' || kind === 'grapes' ? 0.6 : 0,
    sheenRoughness: 0.8,
    sheenColor: new THREE.Color(kind === 'grapes' ? '#e8eef2' : '#c9b48a'),
  })
  const alt = new THREE.Color(p.pack.colors[1])
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uAlt = { value: alt }
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aSkin;\nvarying float vSkin;')
      .replace(
        '#include <color_vertex>',
        `vSkin = aSkin;
        vColor = vec4(1.0);
        #ifdef USE_COLOR
          vColor.rgb *= color.rgb;
        #endif
        #ifdef USE_INSTANCING_COLOR
          vColor.rgb *= mix(vec3(1.0), instanceColor.rgb, aSkin);
        #endif`,
      )
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uAlt;\nvarying float vSkin;')
      .replace(
        '#include <map_fragment>',
        `vec4 skinTex = texture2D( map, vMapUv );
        diffuseColor.a *= skinTex.a;`,
      )
      .replace(
        '#include <color_fragment>',
        `vec3 baseCol = mix( vColor.rgb, uAlt, clamp( skinTex.g * vSkin, 0.0, 1.0 ) );
        diffuseColor.rgb *= baseCol * skinTex.r;`,
      )
  }
  m.customProgramCacheKey = () => 'produce-skin'
  return m
}
