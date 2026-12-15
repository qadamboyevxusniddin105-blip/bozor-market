import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import type { Product } from '../../types.ts'
import type { Layout } from '../../three/layout.ts'
import { useUI } from '../../store/ui.ts'

const unitEdges = new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1))

function boxOf(layout: Layout, i: number) {
  const b = layout.pickBoxes
  const o = i * 6
  return new THREE.Box3(new THREE.Vector3(b[o], b[o + 1], b[o + 2]), new THREE.Vector3(b[o + 3], b[o + 4], b[o + 5]))
}

export function Highlight({ layout, products }: { layout: Layout; products: Product[] }) {
  const hovered = useUI((s) => s.hovered)
  const focusId = useUI((s) => s.focusId)
  const hoverRef = useRef<THREE.Group>(null)
  const focusRef = useRef<THREE.Group>(null)
  const pinRef = useRef<THREE.Mesh>(null)

  const hoverBox = useMemo(() => (hovered ? boxOf(layout, hovered.pick).expandByScalar(0.008) : null), [hovered, layout])

  const focusBox = useMemo(() => {
    if (!focusId) return null
    const pi = products.findIndex((p) => p.id === focusId)
    const a = layout.anchors[pi]
    if (pi < 0 || !a) return null
    // union of this product's items closest to the anchor (the facing block in front of the shopper)
    const box = new THREE.Box3()
    const b = layout.pickBoxes
    let best = Infinity
    let bestI = -1
    for (let i = 0; i < layout.pickCount; i++) {
      if (layout.pickProduct[i] !== pi) continue
      const dx = (b[i * 6] + b[i * 6 + 3]) / 2 - a.x
      const dz = (b[i * 6 + 2] + b[i * 6 + 5]) / 2 - a.z
      const d = dx * dx + dz * dz
      if (d < best) {
        best = d
        bestI = i
      }
    }
    if (bestI < 0) return null
    const seed = boxOf(layout, bestI)
    box.copy(seed)
    for (let i = 0; i < layout.pickCount; i++) {
      if (layout.pickProduct[i] !== pi) continue
      const bi = boxOf(layout, i)
      if (bi.distanceToPoint(seed.getCenter(new THREE.Vector3())) < 0.9 && Math.abs(bi.min.y - seed.min.y) < 0.3) box.union(bi)
    }
    return box.expandByScalar(0.02)
  }, [focusId, layout, products])

  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    if (hoverRef.current) {
      const line = hoverRef.current.children[0] as THREE.LineSegments
      ;(line.material as THREE.LineBasicMaterial).opacity = 0.75 + Math.sin(t * 6) * 0.25
    }
    if (focusRef.current && pinRef.current) {
      pinRef.current.position.y = Math.sin(t * 3) * 0.05
      pinRef.current.rotation.y = t * 1.5
    }
  })

  return (
    <>
      {hoverBox && (
        <group ref={hoverRef} position={hoverBox.getCenter(new THREE.Vector3())} scale={hoverBox.getSize(new THREE.Vector3())}>
          <lineSegments geometry={unitEdges} renderOrder={20}>
            <lineBasicMaterial color="#38e28f" transparent depthTest={false} toneMapped={false} />
          </lineSegments>
          <mesh renderOrder={19}>
            <boxGeometry />
            <meshBasicMaterial color="#38e28f" transparent opacity={0.14} depthWrite={false} toneMapped={false} />
          </mesh>
        </group>
      )}
      {focusBox && (
        <group ref={focusRef}>
          <group position={focusBox.getCenter(new THREE.Vector3())} scale={focusBox.getSize(new THREE.Vector3())}>
            <lineSegments geometry={unitEdges} renderOrder={20}>
              <lineBasicMaterial color="#ffd23f" transparent depthTest={false} toneMapped={false} />
            </lineSegments>
          </group>
          <group position={[focusBox.getCenter(new THREE.Vector3()).x, focusBox.max.y + 0.22, focusBox.getCenter(new THREE.Vector3()).z]}>
            <mesh ref={pinRef} rotation-x={Math.PI}>
              <coneGeometry args={[0.07, 0.16, 4]} />
              <meshBasicMaterial color="#ffd23f" toneMapped={false} />
            </mesh>
          </group>
        </group>
      )}
    </>
  )
}
