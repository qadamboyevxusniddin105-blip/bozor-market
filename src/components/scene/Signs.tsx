import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import type { Layout, Sign } from '../../three/layout.ts'
import { signTexture } from '../../three/materials.ts'

function SignMesh({ sign }: { sign: Sign }) {
  const material = useMemo(() => {
    const map = signTexture(sign)
    return new THREE.MeshStandardMaterial({
      map,
      transparent: sign.style === 'wall' || sign.style === 'lane',
      roughness: 0.6,
      emissiveMap: map,
      emissive: '#ffffff',
      emissiveIntensity: sign.style === 'lane' ? 1.2 : sign.style === 'aisle' ? 0.45 : 0.18,
      side: THREE.FrontSide,
    })
  }, [sign])
  useEffect(() => () => {
    material.map?.dispose()
    material.dispose()
  }, [material])
  const twoSided = sign.style === 'aisle' || sign.style === 'lane'
  return (
    <group position={sign.pos} rotation-y={sign.rotY}>
      {sign.style === 'aisle' && (
        <mesh>
          <boxGeometry args={[sign.w + 0.04, sign.h + 0.04, 0.03]} />
          <meshStandardMaterial color="#e9ece9" roughness={0.5} />
        </mesh>
      )}
      <mesh position-z={twoSided ? 0.017 : 0.002} material={material}>
        <planeGeometry args={[sign.w, sign.h]} />
      </mesh>
      {twoSided && (
        <mesh position-z={-0.017} rotation-y={Math.PI} material={material}>
          <planeGeometry args={[sign.w, sign.h]} />
        </mesh>
      )}
    </group>
  )
}

export function Signs({ layout }: { layout: Layout }) {
  return (
    <group>
      {layout.signs.map((s, i) => (
        <SignMesh key={i} sign={s} />
      ))}
    </group>
  )
}
