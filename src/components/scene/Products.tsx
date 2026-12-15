import { useFrame } from '@react-three/fiber'
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import type { Product } from '../../types.ts'
import type { Layout } from '../../three/layout.ts'
import { getPackGeometry } from '../../three/geometries.ts'
import { createProductMaterial, disposeMaterial } from '../../three/materials.ts'

const CELL = 7

interface Chunk {
  key: string
  matrices: Float32Array
  colours: Float32Array | null
  centre: THREE.Vector3
}

/** Split a product's instances into spatial cells so frustum & distance culling can skip them. */
function chunkify(matrices: Float32Array, colours: Float32Array | null): Chunk[] {
  const cells = new Map<string, { m: number[]; c: number[]; sx: number; sz: number; n: number }>()
  const n = matrices.length / 16
  for (let i = 0; i < n; i++) {
    const x = matrices[i * 16 + 12]
    const z = matrices[i * 16 + 14]
    const key = `${Math.floor(x / CELL)}:${Math.floor(z / CELL)}`
    let cell = cells.get(key)
    if (!cell) cells.set(key, (cell = { m: [], c: [], sx: 0, sz: 0, n: 0 }))
    for (let k = 0; k < 16; k++) cell.m.push(matrices[i * 16 + k])
    if (colours) cell.c.push(colours[i * 3], colours[i * 3 + 1], colours[i * 3 + 2])
    cell.sx += x
    cell.sz += z
    cell.n++
  }
  return [...cells.entries()].map(([key, c]) => ({
    key,
    matrices: new Float32Array(c.m),
    colours: colours ? new Float32Array(c.c) : null,
    centre: new THREE.Vector3(c.sx / c.n, 1, c.sz / c.n),
  }))
}

function ChunkMesh({ geometry, material, chunk, maxDist }: { geometry: THREE.BufferGeometry; material: THREE.Material | THREE.Material[]; chunk: Chunk; maxDist: number }) {
  const ref = useRef<THREE.InstancedMesh>(null)
  useLayoutEffect(() => {
    const mesh = ref.current
    if (!mesh) return
    mesh.instanceMatrix.array.set(chunk.matrices)
    mesh.instanceMatrix.needsUpdate = true
    if (chunk.colours) mesh.instanceColor = new THREE.InstancedBufferAttribute(chunk.colours, 3)
    mesh.computeBoundingSphere()
  }, [chunk])
  useFrame(({ camera }) => {
    const m = ref.current
    if (m) m.visible = camera.position.distanceToSquared(chunk.centre) < maxDist * maxDist
  })
  return <instancedMesh ref={ref} args={[geometry, material, chunk.matrices.length / 16]} receiveShadow raycast={() => null} />
}

function ProductMeshes({ product, matrices, colours, hiRes, maxDist }: { product: Product; matrices: Float32Array; colours: Float32Array | null; hiRes: boolean; maxDist: number }) {
  const geometry = getPackGeometry(product.pack.shape)
  const material = useMemo(() => createProductMaterial(product, hiRes), [product, hiRes])
  useEffect(() => () => disposeMaterial(material), [material])
  const chunks = useMemo(() => chunkify(matrices, colours), [matrices, colours])
  return (
    <>
      {chunks.map((c) => (
        <ChunkMesh key={c.key} geometry={geometry} material={material} chunk={c} maxDist={maxDist} />
      ))}
    </>
  )
}

/** Instanced products: one material per product, instances bucketed in 7 m cells. */
export function Products({ layout, products, hiRes, maxDist }: { layout: Layout; products: Product[]; hiRes: boolean; maxDist: number }) {
  return (
    <group>
      {products.map((p, i) =>
        layout.counts[i] > 0 ? (
          <ProductMeshes key={`${p.id}-${hiRes}`} product={p} matrices={layout.matrices[i]} colours={layout.colours[i]} hiRes={hiRes} maxDist={maxDist} />
        ) : null,
      )}
    </group>
  )
}
