import { useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import type { Layout } from '../../three/layout.ts'

function bar(a: THREE.Vector3, b: THREE.Vector3, r = 0.005) {
  const len = a.distanceTo(b)
  const g = new THREE.CylinderGeometry(r, r, len, 5, 1, true)
  g.translate(0, len / 2, 0)
  const dir = b.clone().sub(a).normalize()
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir))
  g.translate(a.x, a.y, a.z)
  return g.toNonIndexed()
}

/** Wire shopping cart, built procedurally (length along z, handle at -z). */
export function buildCart() {
  const wire: THREE.BufferGeometry[] = []
  const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)
  // basket: tapered towards the front
  const bot = { y: 0.5, w: 0.22, z0: -0.38, z1: 0.36 }
  const top = { y: 0.93, w: 0.28, z0: -0.45, z1: 0.48 }
  const ring = (y: number, w: number, z0: number, z1: number) => {
    wire.push(bar(V(-w, y, z0), V(w, y, z0)), bar(V(-w, y, z1), V(w, y, z1)), bar(V(-w, y, z0), V(-w, y, z1)), bar(V(w, y, z0), V(w, y, z1)))
  }
  for (let k = 0; k <= 4; k++) {
    const t = k / 4
    ring(bot.y + (top.y - bot.y) * t, bot.w + (top.w - bot.w) * t, bot.z0 + (top.z0 - bot.z0) * t, bot.z1 + (top.z1 - bot.z1) * t)
  }
  const verticals = 9
  for (let i = 0; i <= verticals; i++) {
    const t = i / verticals
    const zb = bot.z0 + (bot.z1 - bot.z0) * t
    const zt = top.z0 + (top.z1 - top.z0) * t
    wire.push(bar(V(-bot.w, bot.y, zb), V(-top.w, top.y, zt)), bar(V(bot.w, bot.y, zb), V(top.w, top.y, zt)))
  }
  for (let i = 0; i <= 6; i++) {
    const x = -bot.w + (2 * bot.w * i) / 6
    const xt = -top.w + (2 * top.w * i) / 6
    wire.push(bar(V(x, bot.y, bot.z0), V(xt, top.y, top.z0)), bar(V(x, bot.y, bot.z1), V(xt, top.y, top.z1)), bar(V(x, bot.y, bot.z0), V(x, bot.y, bot.z1)))
  }
  // chassis
  const frame: THREE.BufferGeometry[] = []
  for (const sx of [-1, 1]) {
    frame.push(bar(V(sx * 0.2, 0.1, -0.42), V(sx * 0.2, 0.1, 0.4), 0.012))
    frame.push(bar(V(sx * 0.2, 0.1, -0.42), V(sx * 0.24, 0.98, -0.5), 0.013))
    frame.push(bar(V(sx * 0.2, 0.1, 0.4), V(sx * 0.2, 0.5, 0.36), 0.01))
  }
  frame.push(bar(V(-0.2, 0.1, -0.42), V(0.2, 0.1, -0.42), 0.01))
  frame.push(bar(V(-0.2, 0.1, 0.4), V(0.2, 0.1, 0.4), 0.01))
  // lower tray
  for (let i = 0; i <= 5; i++) frame.push(bar(V(-0.2 + i * 0.08, 0.17, -0.36), V(-0.2 + i * 0.08, 0.17, 0.34), 0.004))
  const handle = bar(V(-0.27, 1.0, -0.53), V(0.27, 1.0, -0.53), 0.018)
  const wheels: THREE.BufferGeometry[] = []
  for (const sx of [-1, 1])
    for (const z of [-0.42, 0.4]) {
      const w = new THREE.CylinderGeometry(0.05, 0.05, 0.03, 12)
      w.rotateZ(Math.PI / 2)
      w.translate(sx * 0.2, 0.05, z)
      wheels.push(w.toNonIndexed())
    }
  return {
    metal: mergeGeometries([...wire, ...frame])!,
    handle,
    wheels: mergeGeometries(wheels)!,
  }
}

export function Carts({ layout }: { layout: Layout }) {
  const parts = useMemo(buildCart, [])
  const refs = [useRef<THREE.InstancedMesh>(null), useRef<THREE.InstancedMesh>(null), useRef<THREE.InstancedMesh>(null)]
  useLayoutEffect(() => {
    const m = new THREE.Matrix4()
    const q = new THREE.Quaternion()
    for (const r of refs) {
      if (!r.current) continue
      layout.carts.forEach((c, i) => {
        q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), c.rotY)
        m.compose(new THREE.Vector3(c.x, 0, c.z), q, new THREE.Vector3(1, 1, 1))
        r.current!.setMatrixAt(i, m)
      })
      r.current.instanceMatrix.needsUpdate = true
      r.current.computeBoundingSphere()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [layout])
  const n = layout.carts.length
  return (
    <group>
      <instancedMesh ref={refs[0]} args={[parts.metal, undefined, n]} castShadow>
        <meshStandardMaterial color="#d7dbe0" metalness={0.95} roughness={0.22} />
      </instancedMesh>
      <instancedMesh ref={refs[1]} args={[parts.handle, undefined, n]}>
        <meshStandardMaterial color="#0f7a4a" roughness={0.4} />
      </instancedMesh>
      <instancedMesh ref={refs[2]} args={[parts.wheels, undefined, n]}>
        <meshStandardMaterial color="#1a1a1a" roughness={0.7} />
      </instancedMesh>
    </group>
  )
}
