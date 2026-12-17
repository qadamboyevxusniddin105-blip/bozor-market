import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import type { Layout } from '../../three/layout.ts'
import { player, useUI } from '../../store/ui.ts'

/* A seated cashier built from simple shapes. Local frame: facing +z, standing on y = 0. */

const SKIN = ['#e3b08a', '#c68863', '#f0c6a3', '#b57650', '#e8b896', '#cf9670']
const HAIR = ['#2b1d14', '#15110e', '#4a2f1c', '#1b1410', '#3a2416', '#0f0d0c']
const LONG_HAIR = [true, false, true, false, true, false]

function useParts() {
  return useMemo(() => {
    const cap = (r: number, len: number) => new THREE.CapsuleGeometry(r, len, 4, 12)
    const upper = cap(0.052, 0.2)
    upper.translate(0, -0.15, 0) // pivot at the shoulder
    const fore = cap(0.045, 0.2)
    fore.translate(0, -0.14, 0) // pivot at the elbow
    const hand = new THREE.SphereGeometry(0.045, 10, 8)
    hand.translate(0, -0.29, 0)
    const hairTop = new THREE.SphereGeometry(0.113, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.55)
    const geo = {
      torso: cap(0.16, 0.3),
      hips: new THREE.BoxGeometry(0.3, 0.14, 0.22),
      thigh: cap(0.065, 0.24),
      shin: cap(0.055, 0.3),
      shoe: new THREE.BoxGeometry(0.1, 0.07, 0.21),
      neck: new THREE.CylinderGeometry(0.048, 0.052, 0.09, 12),
      head: new THREE.SphereGeometry(0.105, 20, 16),
      hairTop,
      hairLong: cap(0.092, 0.16),
      eye: new THREE.SphereGeometry(0.012, 8, 6),
      nose: new THREE.SphereGeometry(0.016, 8, 6),
      badge: new THREE.BoxGeometry(0.075, 0.03, 0.006),
      collar: new THREE.TorusGeometry(0.07, 0.018, 6, 16),
      upper,
      fore,
      hand,
    }
    return geo
  }, [])
}

function Cashier({ x, z, index, lane, parts, mats }: { x: number; z: number; index: number; lane: number; parts: ReturnType<typeof useParts>; mats: ReturnType<typeof useMats> }) {
  const root = useRef<THREE.Group>(null)
  const torso = useRef<THREE.Mesh>(null)
  const head = useRef<THREE.Group>(null)
  const armR = useRef<THREE.Group>(null)
  const foreR = useRef<THREE.Group>(null)
  const armL = useRef<THREE.Group>(null)
  const foreL = useRef<THREE.Group>(null)
  const skin = mats.skin[index % SKIN.length]
  const hair = mats.hair[index % HAIR.length]
  const longHair = LONG_HAIR[index % LONG_HAIR.length]
  const seed = index * 1.7
  const look = useRef(0)

  useFrame(({ clock }, rawDt) => {
    const g = root.current
    if (!g) return
    const dt = Math.min(0.05, rawDt)
    const t = clock.elapsedTime + seed
    const near = (player.x - x) ** 2 + (player.z - z) ** 2 < 30
    g.visible = (player.x - x) ** 2 + (player.z - z) ** 2 < 900
    if (!g.visible) return
    const scanning = useUI.getState().kassa?.lane === lane
    // breathing
    if (torso.current) torso.current.scale.set(1, 1 + Math.sin(t * 1.9) * 0.012, 0.72)
    // head: glances at the customer when one is close, looks at the belt while scanning
    let want = Math.sin(t * 0.35) * 0.25
    if (scanning) want = 0.55 + Math.sin(t * 6) * 0.15
    else if (near) {
      // angle from the cashier (facing -x in the world) to the player
      const a = Math.atan2(player.x - x, player.z - z) // world yaw of the direction to the player
      let rel = a - -Math.PI / 2
      while (rel > Math.PI) rel -= Math.PI * 2
      while (rel < -Math.PI) rel += Math.PI * 2
      want = Math.max(-1, Math.min(1, rel))
    }
    look.current += (want - look.current) * (1 - Math.exp(-5 * dt))
    if (head.current) {
      head.current.rotation.y = look.current
      head.current.rotation.x = scanning ? 0.25 : 0.05 + Math.sin(t * 0.8) * 0.02
    }
    // arms: resting on the till, or scanning item after item with the right hand
    if (armR.current && foreR.current) {
      if (scanning) {
        const k = 0.5 + 0.5 * Math.sin(t * 7)
        armR.current.rotation.set(-0.7 - 0.25 * k, 0, -0.35 - 0.55 * k)
        foreR.current.rotation.set(-0.9 + 0.3 * k, 0, 0)
      } else {
        armR.current.rotation.set(-0.42, 0, -0.08)
        foreR.current.rotation.set(-1.25 + Math.sin(t * 2.3) * 0.04, 0, 0)
      }
    }
    if (armL.current && foreL.current) {
      armL.current.rotation.set(-0.42, 0, 0.08)
      foreL.current.rotation.set(-1.25 + (scanning ? Math.sin(t * 7 + 1.5) * 0.08 : 0), 0, 0)
    }
  })

  return (
    // the cashier faces the customer lane (-x in the world)
    <group ref={root} position={[x, 0, z]} rotation={[0, -Math.PI / 2, 0]}>
      {/* legs, seated on the stool */}
      <mesh geometry={parts.hips} material={mats.pants} position={[0, 0.72, 0]} />
      {[-1, 1].map((s) => (
        <group key={s}>
          <mesh geometry={parts.thigh} material={mats.pants} position={[s * 0.085, 0.71, 0.16]} rotation={[Math.PI / 2, 0, 0]} />
          <mesh geometry={parts.shin} material={mats.pants} position={[s * 0.085, 0.38, 0.32]} />
          <mesh geometry={parts.shoe} material={mats.shoe} position={[s * 0.085, 0.035, 0.36]} />
        </group>
      ))}
      {/* body in the store's green uniform */}
      <mesh ref={torso} geometry={parts.torso} material={mats.shirt} position={[0, 1.02, 0]} scale={[1, 1, 0.72]} castShadow />
      <mesh geometry={parts.collar} material={mats.collar} position={[0, 1.32, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[1, 0.8, 1]} />
      <mesh geometry={parts.badge} material={mats.badge} position={[0.075, 1.17, 0.113]} />
      <mesh geometry={parts.neck} material={skin} position={[0, 1.37, 0]} />
      {/* head */}
      <group ref={head} position={[0, 1.41, 0]}>
        <mesh geometry={parts.head} material={skin} position={[0, 0.09, 0]} scale={[0.93, 1.06, 1]} castShadow />
        <mesh geometry={parts.hairTop} material={hair} position={[0, 0.1, -0.008]} rotation={[-0.35, 0, 0]} />
        {longHair && <mesh geometry={parts.hairLong} material={hair} position={[0, 0.01, -0.055]} />}
        <mesh geometry={parts.eye} material={mats.eye} position={[-0.036, 0.1, 0.094]} />
        <mesh geometry={parts.eye} material={mats.eye} position={[0.036, 0.1, 0.094]} />
        <mesh geometry={parts.nose} material={skin} position={[0, 0.07, 0.104]} />
      </group>
      {/* arms: right hand is on the cashier's right (-x locally), the belt side */}
      <group ref={armR} position={[-0.2, 1.26, 0]}>
        <mesh geometry={parts.upper} material={mats.shirt} />
        <group ref={foreR} position={[0, -0.28, 0]}>
          <mesh geometry={parts.fore} material={skin} />
          <mesh geometry={parts.hand} material={skin} />
        </group>
      </group>
      <group ref={armL} position={[0.2, 1.26, 0]}>
        <mesh geometry={parts.upper} material={mats.shirt} />
        <group ref={foreL} position={[0, -0.28, 0]}>
          <mesh geometry={parts.fore} material={skin} />
          <mesh geometry={parts.hand} material={skin} />
        </group>
      </group>
    </group>
  )
}

function useMats() {
  return useMemo(
    () => ({
      skin: SKIN.map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.65 })),
      hair: HAIR.map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.8 })),
      shirt: new THREE.MeshStandardMaterial({ color: '#0f7a4a', roughness: 0.75 }),
      collar: new THREE.MeshStandardMaterial({ color: '#ffd23f', roughness: 0.6 }),
      badge: new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.4, emissive: '#ffffff', emissiveIntensity: 0.15 }),
      pants: new THREE.MeshStandardMaterial({ color: '#262b33', roughness: 0.8 }),
      shoe: new THREE.MeshStandardMaterial({ color: '#111111', roughness: 0.5 }),
      eye: new THREE.MeshStandardMaterial({ color: '#1a1410', roughness: 0.2 }),
    }),
    [],
  )
}

/** One cashier at every checkout lane. */
export function Cashiers({ layout }: { layout: Layout }) {
  const parts = useParts()
  const mats = useMats()
  useEffect(
    () => () => {
      Object.values(parts).forEach((g) => g.dispose())
      Object.values(mats).forEach((m) => (Array.isArray(m) ? m.forEach((x) => x.dispose()) : m.dispose()))
    },
    [parts, mats],
  )
  return (
    <group>
      {layout.lanes.map((l, i) => (
        <Cashier key={i} x={l.cashier.x} z={l.cashier.z} index={i} lane={i} parts={parts} mats={mats} />
      ))}
    </group>
  )
}
