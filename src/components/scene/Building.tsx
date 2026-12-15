import { useMemo } from 'react'
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { STORE, type Layout } from '../../three/layout.ts'
import { floorRoughness, floorTexture, getFixtureMaterials, streetTexture } from '../../three/materials.ts'

const W = STORE.maxX - STORE.minX
const D = STORE.maxZ - STORE.minZ
const CX = (STORE.minX + STORE.maxX) / 2
const CZ = (STORE.minZ + STORE.maxZ) / 2
const GLASS_X0 = 8.8

function boxGeom(x: number, y: number, z: number, w: number, h: number, d: number) {
  const g = new THREE.BoxGeometry(w, h, d)
  g.translate(x, y, z)
  return g
}

export function Building({ layout }: { layout: Layout }) {
  const { floorMat, wallMat, ceilingMat, stripeMat, skirtMat, frameMat, glassMat, streetMat, pavementMat, housingMat, glowMat, ductMat } = useMemo(() => {
    const map = floorTexture()
    const rough = floorRoughness()
    map.repeat.set(W / 1.2, D / 1.2)
    rough.repeat.set(W / 1.2, D / 1.2)
    const fx = getFixtureMaterials()
    return {
      floorMat: new THREE.MeshStandardMaterial({ map, roughnessMap: rough, roughness: 0.9, metalness: 0, envMapIntensity: 1.1 }),
      wallMat: new THREE.MeshStandardMaterial({ color: '#efede8', roughness: 0.92 }),
      ceilingMat: new THREE.MeshStandardMaterial({ color: '#5b6067', roughness: 0.95, emissive: '#2a2d31', emissiveIntensity: 0.6 }),
      stripeMat: new THREE.MeshStandardMaterial({ color: '#0f7a4a', roughness: 0.5 }),
      skirtMat: new THREE.MeshStandardMaterial({ color: '#3b3f44', roughness: 0.5 }),
      frameMat: new THREE.MeshStandardMaterial({ color: '#30353b', roughness: 0.35, metalness: 0.7 }),
      glassMat: new THREE.MeshPhysicalMaterial({ color: '#dfeefa', roughness: 0.02, metalness: 0.1, transparent: true, opacity: 0.14, depthWrite: false }),
      streetMat: new THREE.MeshBasicMaterial({ map: streetTexture(), toneMapped: false }),
      pavementMat: new THREE.MeshBasicMaterial({ color: '#b9b4ab' }),
      housingMat: new THREE.MeshStandardMaterial({ color: '#1c1f23', roughness: 0.4, metalness: 0.6 }),
      glowMat: fx.glow,
      ductMat: new THREE.MeshStandardMaterial({ color: '#9aa1a8', roughness: 0.45, metalness: 0.85 }),
    }
  }, [])

  const { walls, stripes, skirts, frames, glass, housings, glows, cables } = useMemo(() => {
    const H = STORE.height
    const t = 0.2
    const walls = mergeGeometries([
      boxGeom(CX, H / 2, STORE.minZ - t / 2, W + 2 * t, H, t),
      boxGeom(STORE.minX - t / 2, H / 2, CZ, t, H, D),
      boxGeom(STORE.maxX + t / 2, H / 2, CZ, t, H, D),
      // front wall: solid left part, glazing on the right with lintel & sill
      boxGeom((STORE.minX + GLASS_X0) / 2, H / 2, STORE.maxZ + t / 2, GLASS_X0 - STORE.minX, H, t),
      boxGeom((GLASS_X0 + STORE.maxX) / 2, (H + 3.4) / 2, STORE.maxZ + t / 2, STORE.maxX - GLASS_X0, H - 3.4, t),
      boxGeom((GLASS_X0 + STORE.maxX) / 2, 0.15, STORE.maxZ + t / 2, STORE.maxX - GLASS_X0, 0.3, t),
    ])!
    const stripeY = 2.62
    const stripes = mergeGeometries([
      boxGeom(CX, stripeY, STORE.minZ + 0.005, W, 0.1, 0.01),
      boxGeom(STORE.minX + 0.005, stripeY, CZ, 0.01, 0.1, D),
      boxGeom(STORE.maxX - 0.005, stripeY, CZ, 0.01, 0.1, D),
      boxGeom((STORE.minX + GLASS_X0) / 2, stripeY, STORE.maxZ - 0.005, GLASS_X0 - STORE.minX, 0.1, 0.01),
    ])!
    const skirts = mergeGeometries([
      boxGeom(CX, 0.06, STORE.minZ + 0.01, W, 0.12, 0.02),
      boxGeom(STORE.minX + 0.01, 0.06, CZ, 0.02, 0.12, D),
      boxGeom(STORE.maxX - 0.01, 0.06, CZ, 0.02, 0.12, D),
    ])!
    const frameParts: THREE.BufferGeometry[] = [
      boxGeom((GLASS_X0 + STORE.maxX) / 2, 3.38, STORE.maxZ, STORE.maxX - GLASS_X0, 0.08, 0.12),
      boxGeom((GLASS_X0 + STORE.maxX) / 2, 0.32, STORE.maxZ, STORE.maxX - GLASS_X0, 0.06, 0.12),
      boxGeom(13, 2.4, STORE.maxZ - 0.05, 4.2, 0.1, 0.2), // door header
    ]
    for (let x = GLASS_X0; x <= STORE.maxX + 0.01; x += (STORE.maxX - GLASS_X0) / 8)
      frameParts.push(boxGeom(x, 1.85, STORE.maxZ, 0.08, 3.1, 0.14))
    const frames = mergeGeometries(frameParts)!
    const glass = boxGeom((GLASS_X0 + STORE.maxX) / 2, 1.85, STORE.maxZ + 0.02, STORE.maxX - GLASS_X0, 3.0, 0.02)

    const housingParts: THREE.BufferGeometry[] = []
    const glowParts: THREE.BufferGeometry[] = []
    const cableParts: THREE.BufferGeometry[] = []
    const y = 4.15
    for (const l of layout.lights) {
      const [w, d] = l.alongZ ? [0.14, l.len] : [l.len, 0.14]
      housingParts.push(boxGeom(l.x, y, l.z, w, 0.07, d))
      glowParts.push(boxGeom(l.x, y - 0.04, l.z, l.alongZ ? 0.09 : l.len - 0.06, 0.012, l.alongZ ? l.len - 0.06 : 0.09))
      for (const k of [-0.42, 0, 0.42]) {
        const cx = l.alongZ ? l.x : l.x + k * l.len
        const cz = l.alongZ ? l.z + k * l.len : l.z
        cableParts.push(boxGeom(cx, (y + STORE.height) / 2, cz, 0.008, STORE.height - y, 0.008))
      }
    }
    // sign cables
    for (const s of layout.signs) {
      if (s.style !== 'aisle') continue
      for (const k of [-0.42, 0.42]) {
        const ox = Math.cos(s.rotY) * k * s.w
        const oz = -Math.sin(s.rotY) * k * s.w
        const top = s.pos[1] + s.h / 2
        cableParts.push(boxGeom(s.pos[0] + ox, (top + STORE.height) / 2, s.pos[2] + oz, 0.008, STORE.height - top, 0.008))
      }
    }
    return {
      walls,
      stripes,
      skirts,
      frames,
      glass,
      housings: mergeGeometries(housingParts)!,
      glows: mergeGeometries(glowParts)!,
      cables: mergeGeometries(cableParts)!,
    }
  }, [layout])

  return (
    <group>
      <mesh rotation-x={-Math.PI / 2} position={[CX, 0, CZ]} receiveShadow material={floorMat}>
        <planeGeometry args={[W, D]} />
      </mesh>
      <mesh rotation-x={Math.PI / 2} position={[CX, STORE.height, CZ]} material={ceilingMat}>
        <planeGeometry args={[W + 1, D + 1]} />
      </mesh>
      <mesh geometry={walls} material={wallMat} receiveShadow />
      <mesh geometry={stripes} material={stripeMat} />
      <mesh geometry={skirts} material={skirtMat} />
      <mesh geometry={frames} material={frameMat} castShadow />
      <mesh geometry={glass} material={glassMat} />
      <mesh geometry={housings} material={housingMat} />
      <mesh geometry={glows} material={glowMat} />
      <mesh geometry={cables} material={housingMat} />
      {/* ventilation ducts */}
      {[-11, -1, 9].map((z) => (
        <mesh key={z} position={[CX, 4.95, z]} rotation-z={Math.PI / 2} material={ductMat}>
          <cylinderGeometry args={[0.32, 0.32, W, 20, 1, true]} />
        </mesh>
      ))}
      {/* outside: pavement and street backdrop */}
      <mesh rotation-x={-Math.PI / 2} position={[(GLASS_X0 + STORE.maxX) / 2, -0.01, STORE.maxZ + 4]} material={pavementMat}>
        <planeGeometry args={[40, 8]} />
      </mesh>
      <mesh position={[(GLASS_X0 + STORE.maxX) / 2, 3.5, STORE.maxZ + 8]} rotation-y={Math.PI} material={streetMat}>
        <planeGeometry args={[44, 11]} />
      </mesh>
    </group>
  )
}
