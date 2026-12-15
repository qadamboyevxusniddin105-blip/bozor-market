import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import type { Product } from '../../types.ts'
import type { Layout } from '../../three/layout.ts'
import { priceTagAtlas } from '../../three/materials.ts'

/** Every shelf-edge price label, merged into a single mesh sampling one texture atlas. */
export function PriceTags({ layout, products }: { layout: Layout; products: Product[] }) {
  const { geometry, material } = useMemo(() => {
    const atlas = priceTagAtlas(products, products.length)
    const n = layout.tags.length
    const pos = new Float32Array(n * 4 * 3)
    const uv = new Float32Array(n * 4 * 2)
    const nor = new Float32Array(n * 4 * 3)
    const idx: number[] = []
    const w = 0.09
    const h = 0.045
    const right = new THREE.Vector3()
    const up = new THREE.Vector3()
    const normal = new THREE.Vector3()
    const e = new THREE.Euler()
    layout.tags.forEach((t, i) => {
      e.set(t.tilt, t.rotY, 0, 'YXZ')
      right.set(1, 0, 0).applyEuler(e)
      up.set(0, 1, 0).applyEuler(e)
      normal.set(0, 0, 1).applyEuler(e)
      const [cx, cy, cz] = t.pos
      const corners = [
        [-w / 2, -h / 2],
        [w / 2, -h / 2],
        [w / 2, h / 2],
        [-w / 2, h / 2],
      ]
      const col = t.productIndex % atlas.cols
      const row = Math.floor(t.productIndex / atlas.cols)
      const u0 = (col * atlas.tw) / atlas.W
      const u1 = ((col + 1) * atlas.tw) / atlas.W
      const v1 = 1 - (row * atlas.th) / atlas.H
      const v0 = 1 - ((row + 1) * atlas.th) / atlas.H
      const uvs = [
        [u0, v0],
        [u1, v0],
        [u1, v1],
        [u0, v1],
      ]
      corners.forEach(([a, b], k) => {
        const o = (i * 4 + k) * 3
        pos[o] = cx + right.x * a + up.x * b
        pos[o + 1] = cy + right.y * a + up.y * b
        pos[o + 2] = cz + right.z * a + up.z * b
        nor[o] = normal.x
        nor[o + 1] = normal.y
        nor[o + 2] = normal.z
        uv[(i * 4 + k) * 2] = uvs[k][0]
        uv[(i * 4 + k) * 2 + 1] = uvs[k][1]
      })
      const b = i * 4
      idx.push(b, b + 1, b + 2, b, b + 2, b + 3)
    })
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    geometry.setAttribute('normal', new THREE.BufferAttribute(nor, 3))
    geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
    geometry.setIndex(idx)
    geometry.computeBoundingSphere()
    const material = new THREE.MeshStandardMaterial({
      map: atlas.tex,
      emissiveMap: atlas.tex,
      emissive: '#ffffff',
      emissiveIntensity: 0.35,
      roughness: 0.45,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    })
    return { geometry, material }
  }, [layout, products])

  useEffect(
    () => () => {
      geometry.dispose()
      material.map?.dispose()
      material.dispose()
    },
    [geometry, material],
  )
  return <mesh geometry={geometry} material={material} raycast={() => null} />
}
