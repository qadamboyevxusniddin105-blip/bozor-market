import { useMemo } from 'react'
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import type { Layout, MatKey } from '../../three/layout.ts'
import { getFixtureMaterials } from '../../three/materials.ts'

const NO_SHADOW: MatKey[] = ['glow', 'doorGlass', 'deliGlass', 'screen', 'fridgeInner']

/** All shelving, counters, fridges… merged into one draw call per material. */
export function Fixtures({ layout }: { layout: Layout }) {
  const meshes = useMemo(() => {
    const groups = new Map<MatKey, THREE.BufferGeometry[]>()
    for (const p of layout.prims) {
      const g = new THREE.BoxGeometry(p.size[0], p.size[1], p.size[2])
      if (p.rotY) g.rotateY(p.rotY)
      g.translate(p.pos[0], p.pos[1], p.pos[2])
      // world-space UVs for tiling textures (pegboard / wood)
      const list = groups.get(p.mat) ?? []
      list.push(g)
      groups.set(p.mat, list)
    }
    const mats = getFixtureMaterials()
    return [...groups.entries()].map(([key, list]) => {
      const merged = mergeGeometries(list)!
      list.forEach((g) => g.dispose())
      if (key === 'back' || key === 'wood' || key === 'woodDark' || key === 'pallet') worldUV(merged, key === 'back' ? 1.2 : 0.8)
      return { key, geometry: merged, material: mats[key] }
    })
  }, [layout])

  return (
    <group>
      {meshes.map((m) => (
        <mesh
          key={m.key}
          geometry={m.geometry}
          material={m.material}
          castShadow={!NO_SHADOW.includes(m.key)}
          receiveShadow={m.key !== 'glow'}
          renderOrder={m.key === 'doorGlass' || m.key === 'deliGlass' ? 10 : 0}
        />
      ))}
    </group>
  )
}

/** Box-projected UVs in metres so textures keep a constant scale on any box size. */
function worldUV(g: THREE.BufferGeometry, scale: number) {
  const pos = g.attributes.position
  const nor = g.attributes.normal
  const uv = g.attributes.uv
  for (let i = 0; i < pos.count; i++) {
    const nx = Math.abs(nor.getX(i))
    const ny = Math.abs(nor.getY(i))
    const x = pos.getX(i)
    const y = pos.getY(i)
    const z = pos.getZ(i)
    if (nx > 0.5) uv.setXY(i, z / scale, y / scale)
    else if (ny > 0.5) uv.setXY(i, x / scale, z / scale)
    else uv.setXY(i, x / scale, y / scale)
  }
  uv.needsUpdate = true
}
