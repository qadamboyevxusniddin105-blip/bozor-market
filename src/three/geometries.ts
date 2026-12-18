import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import type { PackShape, Product } from '../types.ts'
import { getProduceGeometry, produceKind, weldLatheSeam } from './produce.ts'
import { PROFILES } from '../lib/packArt.ts'

/**
 * Every pack geometry is normalised to a 1×1×1 box resting on y = 0 and centred on x/z.
 * The per-instance matrix scales it to the real product size.
 * Material slot 0 = printed label, slot 1 = body / caps.
 * The front of every product faces +Z.
 */

function normalise(g: THREE.BufferGeometry): THREE.BufferGeometry {
  g.computeBoundingBox()
  const b = g.boundingBox!
  const size = new THREE.Vector3()
  b.getSize(size)
  g.translate(-(b.min.x + size.x / 2), -b.min.y, -(b.min.z + size.z / 2))
  g.scale(1 / size.x, 1 / size.y, 1 / size.z)
  g.computeBoundingBox()
  g.computeBoundingSphere()
  return g
}

function singleGroup(g: THREE.BufferGeometry, materialIndex: number) {
  g.clearGroups()
  const count = g.index ? g.index.count : g.attributes.position.count
  g.addGroup(0, count, materialIndex)
  return g
}

/** Box: front (+z) and back (-z) faces carry the label. */
function labelledBox(g: THREE.BufferGeometry, labelFaces: number[]) {
  g.groups.forEach((grp, i) => (grp.materialIndex = labelFaces.includes(i) ? 0 : 1))
  return g
}

/** Cylinder: side gets the label, caps get the body material. */
function cylinder(segments: number) {
  const g = new THREE.CylinderGeometry(0.5, 0.5, 1, segments, 1)
  g.groups.forEach((grp, i) => (grp.materialIndex = i === 0 ? 0 : 1))
  return normalise(g)
}

/** Lathe from a radius function sampled uniformly in y so that uv.v === y. */
function lathe(radius: (y: number) => number, steps = 28, segments = 18) {
  const pts: THREE.Vector2[] = [new THREE.Vector2(0.0001, 0)]
  for (let i = 0; i <= steps; i++) {
    const y = i / steps
    pts.push(new THREE.Vector2(Math.max(0.0001, radius(y)), y))
  }
  pts.push(new THREE.Vector2(0.0001, 1))
  const g = new THREE.LatheGeometry(pts, segments)
  return singleGroup(normalise(g), 0)
}

/**
 * Lathe through explicit (radius, height) samples — dense only where the outline turns.
 * uv.v is set to the real height so label bands line up exactly. Optional per-vertex lobes.
 */
function latheSamples(samples: [number, number][], segments: number, lobes?: (phi: number, y: number) => number) {
  const pts = samples.map(([r, y]) => new THREE.Vector2(Math.max(0.0005, r), y))
  const g = new THREE.LatheGeometry(pts, segments)
  const pos = g.attributes.position as THREE.BufferAttribute
  const uv = g.attributes.uv as THREE.BufferAttribute
  let maxY = 0
  for (let i = 0; i < pos.count; i++) maxY = Math.max(maxY, pos.getY(i))
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i)
    if (lobes) {
      const k = lobes(Math.atan2(pos.getX(i), pos.getZ(i)), y / maxY)
      pos.setX(i, pos.getX(i) * k)
      pos.setZ(i, pos.getZ(i) * k)
    }
    uv.setY(i, y / maxY)
  }
  g.computeVertexNormals()
  weldLatheSeam(g, segments, pts.length)
  return singleGroup(normalise(g), 0)
}

/** Drinks can: domed base, straight wall, tapered neck, rolled rim and recessed lid. */
function drinksCan() {
  return latheSamples(
    [
      [0, 0.035], [0.37, 0.0], [0.48, 0.02], [0.5, 0.045], [0.5, 0.88], [0.485, 0.915], [0.44, 0.955],
      [0.415, 0.975], [0.42, 0.99], [0.405, 1.0], [0.375, 0.975], [0, 0.975],
    ],
    14,
  )
}

/** PET bottle: petaloid base, grip grooves, label panel, shoulder, neck with support ring and ribbed cap. */
function petBottle() {
  const P = PROFILES.bottle
  const ys = [0, 0.02, 0.04, 0.11, 0.12, 0.13, 0.23, 0.24, 0.25, 0.6, 0.66, 0.72, 0.78, 0.84, 0.879, 0.881, 0.886, 0.894, 0.899, 0.901, 0.92, 0.921, 0.995, 1]
  const samples: [number, number][] = [[0, 0.018], ...ys.map((y) => [P(y), y] as [number, number]), [0, 1]]
  return latheSamples(samples, 12, (phi, y) => (y < 0.035 ? 1 - 0.07 * Math.max(0, Math.cos(phi * 5)) : y > 0.925 ? 1 + 0.025 * Math.cos(phi * 28) : 1))
}

function glassBottle() {
  const P = PROFILES.glass
  const ys = [0, 0.02, 0.55, 0.62, 0.69, 0.76, 0.9, 0.901, 0.92, 0.921, 0.93, 0.931, 1]
  const samples: [number, number][] = [[0, 0.03], ...ys.map((y) => [P(y), y] as [number, number]), [0, 1]]
  return latheSamples(samples, 12, (phi, y) => (y > 0.93 ? 1 + 0.03 * Math.cos(phi * 21) : 1))
}

function flatbread() {
  // tandir non profile (r, h): thin stamped centre, thick puffy rim
  const pts: THREE.Vector2[] = [new THREE.Vector2(0.0001, 0), new THREE.Vector2(0.38, 0)]
  const rim = 12
  for (let i = 1; i <= rim; i++) {
    const a = (i / rim) * Math.PI
    pts.push(new THREE.Vector2(0.38 + Math.sin(a) * 0.12, 0.5 - Math.cos(a) * 0.5))
  }
  pts.push(new THREE.Vector2(0.3, 0.5), new THREE.Vector2(0.0001, 0.38))
  const g = new THREE.LatheGeometry(pts, 24)
  return singleGroup(normalise(g), 0)
}

function bag() {
  const g = new THREE.BoxGeometry(1, 1, 1, 10, 12, 1)
  const pos = g.attributes.position as THREE.BufferAttribute
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i)
    const y = pos.getY(i)
    const z = pos.getZ(i)
    const fx = Math.pow(Math.max(0, Math.cos(x * Math.PI)), 0.45)
    const crimp = Math.abs(y) > 0.42 ? 0.06 : 1
    const fy = Math.pow(Math.max(0, Math.cos(y * Math.PI * 0.92)), 0.4) * crimp
    pos.setZ(i, z * Math.max(0.03, fx * fy))
  }
  g.computeVertexNormals()
  labelledBox(g, [4, 5])
  return normalise(g)
}

function capsuleAlongX(radialSegments = 10) {
  const g = new THREE.CapsuleGeometry(0.5, 2, 4, radialSegments)
  g.rotateZ(Math.PI / 2)
  return singleGroup(normalise(g), 0)
}

function cone() {
  const g = new THREE.ConeGeometry(0.5, 1, 8, 1)
  g.rotateZ(Math.PI / 2)
  return singleGroup(normalise(g), 0)
}

function banana() {
  // a hand of 5 curved, tapered fingers joined at a crown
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
    const tube = new THREE.TubeGeometry(curve, 12, 0.075, 6, false)
    // taper both ends
    const pos = tube.attributes.position as THREE.BufferAttribute
    const pts = curve.getSpacedPoints(12)
    for (let k = 0; k < pos.count; k++) {
      const seg = Math.floor(k / 7)
      const t = seg / 12
      const c = pts[Math.min(12, seg)]
      const taper = 0.45 + Math.sin(Math.PI * Math.min(1, t * 1.05)) * 0.55
      pos.setXYZ(k, c.x + (pos.getX(k) - c.x) * taper, c.y + (pos.getY(k) - c.y) * taper, c.z + (pos.getZ(k) - c.z) * taper)
    }
    tube.computeVertexNormals()
    parts.push(tube.toNonIndexed())
  }
  const crown = new THREE.CylinderGeometry(0.05, 0.07, 0.14, 6)
  crown.rotateZ(Math.PI / 2.4)
  crown.translate(-0.04, 0.2, 0)
  parts.push(crown.toNonIndexed())
  const g = mergeGeometries(parts)!
  return singleGroup(normalise(g), 0)
}

function grapes() {
  const parts: THREE.BufferGeometry[] = []
  const rng = mulberry(7)
  for (let layer = 0; layer < 7; layer++) {
    const y = 1 - layer * 0.14
    const ring = Math.max(1, 6 - layer)
    const rad = 0.08 + (6 - layer) * 0.05
    for (let k = 0; k < ring; k++) {
      const a = (k / ring) * Math.PI * 2 + layer
      const s = new THREE.SphereGeometry(0.11, 7, 5)
      s.scale(1, 1.25, 1)
      s.translate(Math.cos(a) * rad + (rng() - 0.5) * 0.04, y, Math.sin(a) * rad)
      parts.push(s.toNonIndexed())
    }
  }
  const g = mergeGeometries(parts)!
  return singleGroup(normalise(g), 0)
}

function greens() {
  const parts: THREE.BufferGeometry[] = []
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2
    const leaf = new THREE.ConeGeometry(0.16, 0.75, 5, 1, true)
    leaf.rotateX(Math.PI)
    leaf.rotateZ(Math.cos(a) * 0.35)
    leaf.rotateX(Math.sin(a) * 0.35)
    leaf.translate(Math.cos(a) * 0.12, 0.62, Math.sin(a) * 0.12)
    parts.push(leaf.toNonIndexed())
  }
  const stems = new THREE.CylinderGeometry(0.08, 0.06, 0.35, 6)
  stems.translate(0, 0.17, 0)
  parts.push(stems.toNonIndexed())
  const g = mergeGeometries(parts)!
  g.computeVertexNormals()
  return singleGroup(normalise(g), 0)
}

function sphere() {
  const g = new THREE.SphereGeometry(0.5, 10, 8)
  return singleGroup(normalise(g), 0)
}

export function mulberry(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const cache = new Map<PackShape, THREE.BufferGeometry>()

export function getPackGeometry(shape: PackShape): THREE.BufferGeometry {
  const hit = cache.get(shape)
  if (hit) return hit
  let g: THREE.BufferGeometry
  switch (shape) {
    case 'can':
      g = drinksCan()
      break
    case 'tube':
      g = cylinder(16)
      break
    case 'bottle':
      g = petBottle()
      break
    case 'glass':
      g = glassBottle()
      break
    case 'jar':
      g = lathe(PROFILES.jar, 12, 16)
      break
    case 'tub':
      g = lathe(PROFILES.tub, 8, 16)
      break
    case 'bag':
      g = bag()
      break
    case 'jug':
      g = normalise(labelledBox(new RoundedBoxGeometry(1, 1, 1, 2, 0.14), [4, 5]))
      break
    case 'pack':
      g = normalise(labelledBox(new RoundedBoxGeometry(1, 1, 1, 2, 0.08), [4, 5]))
      break
    case 'loaf':
      g = singleGroup(normalise(new RoundedBoxGeometry(1, 1, 1, 3, 0.4)), 0)
      break
    case 'tray':
      g = normalise(labelledBox(new THREE.BoxGeometry(1, 1, 1), [2]))
      break
    case 'flatbread':
      g = flatbread()
      break
    case 'sausage':
      g = capsuleAlongX(10)
      break
    case 'long':
      g = capsuleAlongX(8)
      break
    case 'cone':
      g = cone()
      break
    case 'banana':
      g = banana()
      break
    case 'grapes':
      g = grapes()
      break
    case 'greens':
      g = greens()
      break
    case 'round':
      g = sphere()
      break
    case 'carton':
    case 'box':
    case 'bar':
    default:
      g = normalise(labelledBox(new THREE.BoxGeometry(1, 1, 1), [4, 5]))
  }
  cache.set(shape, g)
  return g
}

/** Shapes rendered as loose produce (instance colour varies per item, no printed label). */
export const PRODUCE_SHAPES: PackShape[] = ['round', 'long', 'cone', 'banana', 'grapes', 'greens']
export const BAKED_SHAPES: PackShape[] = ['loaf', 'flatbread']

/** Shapes whose label wraps around a cylinder/lathe (u = angle, front at u = 0). */
export const WRAPPED_SHAPES: PackShape[] = ['can', 'tube', 'bottle', 'glass', 'jar', 'tub']

/** Geometry for one product: a real produce silhouette when we know the kind, else its pack shape. */
export function getProductGeometry(p: Product): THREE.BufferGeometry {
  const k = produceKind(p)
  return k ? getProduceGeometry(k) : getPackGeometry(p.pack.shape)
}
