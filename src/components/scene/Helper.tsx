import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { HELPER } from '../../three/layout.ts'
import { helperFx, player } from '../../store/ui.ts'

/*
 * The store assistant: a young man in a light-blue pinstripe shirt with rolled sleeves, black trousers
 * and belt, dark hair with a fringe, phone in his right hand, left hand in his pocket.
 * Built from shaped primitives (local frame: facing +z, feet on y = 0, about 1.75 m tall).
 */

const SKIN = '#e2b08c'
const HAIR = '#1a1310'

function shirtTexture() {
  const c = document.createElement('canvas')
  c.width = 256
  c.height = 64
  const g = c.getContext('2d')!
  g.fillStyle = '#c9daf0'
  g.fillRect(0, 0, 256, 64)
  for (let x = 0; x < 256; x += 8) {
    g.fillStyle = '#7d9fd0'
    g.fillRect(x, 0, 1.6, 64)
    g.fillStyle = '#eef4fb'
    g.fillRect(x + 4, 0, 1.2, 64)
  }
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.anisotropy = 4
  return t
}

function labelTexture() {
  const c = document.createElement('canvas')
  c.width = 512
  c.height = 128
  const g = c.getContext('2d')!
  g.fillStyle = '#0f7a4a'
  g.beginPath()
  g.roundRect(8, 16, 496, 96, 48)
  g.fill()
  g.fillStyle = '#ffd23f'
  g.beginPath()
  g.arc(64, 64, 22, 0, Math.PI * 2)
  g.fill()
  g.fillStyle = '#0f7a4a'
  g.font = '800 30px "Plus Jakarta Sans Variable", sans-serif'
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.fillText('?', 64, 66)
  g.fillStyle = '#ffffff'
  g.font = '800 44px "Plus Jakarta Sans Variable", sans-serif'
  g.textAlign = 'left'
  g.fillText('Yordamchi', 104, 66)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

/** Torso of revolution: waist → chest → shoulders → neck (radius, height above the hips). */
function torsoGeometry() {
  const pts = [
    [0.0, 0.0],
    [0.142, 0.0],
    [0.142, 0.08],
    [0.148, 0.18],
    [0.165, 0.3],
    [0.175, 0.38],
    [0.176, 0.44],
    [0.15, 0.5],
    [0.09, 0.535],
    [0.055, 0.545],
  ].map(([r, y]) => new THREE.Vector2(r, y))
  const g = new THREE.LatheGeometry(pts, 28)
  g.scale(1, 1, 0.64)
  return g
}

function taper(rTop: number, rBot: number, len: number, seg = 16) {
  const g = new THREE.CylinderGeometry(rTop, rBot, len, seg, 1)
  g.translate(0, -len / 2, 0) // pivot at the top
  return g
}

function useModel() {
  return useMemo(() => {
    const shirtMap = shirtTexture()
    const torsoMap = shirtMap.clone()
    torsoMap.repeat.set(4, 1)
    torsoMap.needsUpdate = true
    const sleeveMap = shirtMap.clone()
    sleeveMap.repeat.set(1.2, 1)
    sleeveMap.needsUpdate = true
    const mats = {
      shirt: new THREE.MeshStandardMaterial({ map: torsoMap, roughness: 0.82 }),
      sleeve: new THREE.MeshStandardMaterial({ map: sleeveMap, roughness: 0.82 }),
      cuff: new THREE.MeshStandardMaterial({ color: '#d3e1f3', roughness: 0.8 }),
      skin: new THREE.MeshStandardMaterial({ color: SKIN, roughness: 0.6 }),
      lip: new THREE.MeshStandardMaterial({ color: '#a9655b', roughness: 0.5 }),
      hair: new THREE.MeshStandardMaterial({ color: HAIR, roughness: 0.9 }),
      brow: new THREE.MeshStandardMaterial({ color: '#17110d', roughness: 0.9 }),
      white: new THREE.MeshStandardMaterial({ color: '#f4f1ec', roughness: 0.3 }),
      iris: new THREE.MeshStandardMaterial({ color: '#2a1a12', roughness: 0.15 }),
      pants: new THREE.MeshStandardMaterial({ color: '#141518', roughness: 0.75 }),
      belt: new THREE.MeshStandardMaterial({ color: '#0d0d0e', roughness: 0.35, metalness: 0.2 }),
      buckle: new THREE.MeshStandardMaterial({ color: '#b9bcc0', roughness: 0.25, metalness: 0.9 }),
      shoe: new THREE.MeshStandardMaterial({ color: '#101010', roughness: 0.4 }),
      phone: new THREE.MeshStandardMaterial({ color: '#0b0c0e', roughness: 0.25, metalness: 0.5 }),
      button: new THREE.MeshStandardMaterial({ color: '#f5f7fa', roughness: 0.3 }),
      badge: new THREE.MeshStandardMaterial({ color: '#0f7a4a', roughness: 0.5 }),
    }
    const shoe = new THREE.CapsuleGeometry(0.052, 0.17, 4, 12)
    shoe.rotateX(Math.PI / 2)
    shoe.scale(1.05, 0.75, 1)
    // hair: back/sides cap (open at the face), a crown cap and a swept fringe over the forehead
    const hairBack = new THREE.SphereGeometry(0.106, 28, 14, Math.PI / 2 + 0.9, Math.PI * 2 - 1.8, 0, Math.PI * 0.47)
    const hairCrown = new THREE.SphereGeometry(0.107, 28, 8, 0, Math.PI * 2, 0, Math.PI * 0.24)
    const fringe = new THREE.SphereGeometry(0.106, 24, 6, Math.PI / 2 - 0.9, 1.75, Math.PI * 0.14, Math.PI * 0.13)
    // textured tufts along the hairline so the fringe reads as hair, not a helmet
    const tuft = new THREE.SphereGeometry(0.03, 10, 6)
    tuft.scale(1, 0.55, 1.5)
    const geo = {
      shoe,
      leg: taper(0.078, 0.062, 0.84),
      hips: new THREE.CylinderGeometry(0.162, 0.158, 0.2, 24).scale(1, 1, 0.66),
      belt: new THREE.CylinderGeometry(0.162, 0.162, 0.042, 28, 1, true).scale(1, 1, 0.67),
      buckle: new THREE.BoxGeometry(0.055, 0.036, 0.012),
      torso: torsoGeometry(),
      placket: new THREE.BoxGeometry(0.024, 0.44, 0.004),
      button: new THREE.SphereGeometry(0.006, 6, 4),
      collarBand: new THREE.TorusGeometry(0.06, 0.016, 8, 20).scale(1, 1, 1),
      collarTip: new THREE.BoxGeometry(0.07, 0.05, 0.01),
      neck: new THREE.CylinderGeometry(0.047, 0.052, 0.11, 16),
      head: new THREE.SphereGeometry(0.1, 32, 24),
      jaw: new THREE.SphereGeometry(0.078, 24, 16),
      ear: new THREE.SphereGeometry(0.024, 12, 8),
      eye: new THREE.SphereGeometry(0.0135, 12, 8),
      iris: new THREE.SphereGeometry(0.0078, 10, 8),
      brow: new THREE.BoxGeometry(0.036, 0.0075, 0.008),
      nose: new THREE.CapsuleGeometry(0.012, 0.028, 4, 8),
      mouth: new THREE.BoxGeometry(0.034, 0.0065, 0.007),
      hairBack,
      hairCrown,
      fringe,
      tuft,
      upperArm: taper(0.054, 0.048, 0.27),
      cuff: taper(0.056, 0.056, 0.06),
      forearm: taper(0.043, 0.035, 0.21),
      hand: new THREE.CapsuleGeometry(0.032, 0.055, 4, 10),
      phone: new THREE.BoxGeometry(0.074, 0.155, 0.009),
      badge: new THREE.BoxGeometry(0.06, 0.02, 0.004),
      label: new THREE.PlaneGeometry(0.62, 0.155),
    }
    const labelMap = labelTexture()
    return { mats, geo, maps: [shirtMap, torsoMap, sleeveMap, labelMap], labelMap }
  }, [])
}

export function Helper() {
  const { mats, geo, maps, labelMap } = useModel()
  useEffect(
    () => () => {
      Object.values(geo).forEach((g) => g.dispose())
      Object.values(mats).forEach((m) => m.dispose())
      maps.forEach((t) => t.dispose())
    },
    [geo, mats, maps],
  )

  const root = useRef<THREE.Group>(null)
  const body = useRef<THREE.Group>(null)
  const torso = useRef<THREE.Mesh>(null)
  const head = useRef<THREE.Group>(null)
  const mouth = useRef<THREE.Mesh>(null)
  const lids = useRef<THREE.Group>(null)
  const armR = useRef<THREE.Group>(null)
  const foreR = useRef<THREE.Group>(null)
  const armL = useRef<THREE.Group>(null)
  const foreL = useRef<THREE.Group>(null)
  const label = useRef<THREE.Mesh>(null)
  const st = useRef({ yaw: HELPER.yaw, look: 0, near: false, wave: 0, blink: 2 })

  useFrame(({ clock, camera }, rawDt) => {
    const g = root.current
    if (!g) return
    const dt = Math.min(0.05, rawDt)
    const t = clock.elapsedTime
    const now = performance.now()
    const s = st.current
    const dx = player.x - HELPER.x
    const dz = player.z - HELPER.z
    const d2 = dx * dx + dz * dz
    g.visible = d2 < 40 * 40
    if (!g.visible) return
    const toPlayer = Math.atan2(dx, dz)

    // greets with a wave whenever you walk up to him
    const near = d2 < 3.3 * 3.3
    if (near && !s.near) {
      helperFx.waveUntil = now + 2400
      helperFx.talkUntil = now + 2200
    }
    s.near = near

    // turns his whole body towards you when you're close, otherwise faces the door
    const wantYaw = d2 < 4.5 * 4.5 ? toPlayer : HELPER.yaw
    let dy = wantYaw - s.yaw
    while (dy > Math.PI) dy -= Math.PI * 2
    while (dy < -Math.PI) dy += Math.PI * 2
    s.yaw += dy * (1 - Math.exp(-2.2 * dt))
    g.rotation.y = s.yaw

    // weight shift and breathing
    if (body.current) {
      body.current.rotation.z = Math.sin(t * 0.55) * 0.012
      body.current.position.x = Math.sin(t * 0.55) * 0.008
    }
    if (torso.current) torso.current.scale.set(1 + Math.sin(t * 1.7) * 0.008, 1 + Math.sin(t * 1.7) * 0.006, 1 + Math.sin(t * 1.7) * 0.012)

    // head: eye contact within ~8 m, otherwise glancing around
    let lookYaw = Math.sin(t * 0.3) * 0.35 + Math.sin(t * 0.83) * 0.12
    let lookPitch = 0.04
    if (d2 < 64) {
      let rel = toPlayer - s.yaw
      while (rel > Math.PI) rel -= Math.PI * 2
      while (rel < -Math.PI) rel += Math.PI * 2
      lookYaw = Math.max(-1.1, Math.min(1.1, rel))
      lookPitch = -Math.atan2(camera.position.y - 1.66, Math.sqrt(d2)) * 0.8
    }
    s.look += (lookYaw - s.look) * (1 - Math.exp(-5 * dt))
    if (head.current) {
      head.current.rotation.y = s.look
      head.current.rotation.x += (lookPitch - head.current.rotation.x) * (1 - Math.exp(-5 * dt))
      head.current.rotation.z = Math.sin(t * 0.7) * 0.02
    }
    // blinking
    s.blink -= dt
    if (lids.current) lids.current.scale.y = s.blink < 0.12 ? 0.15 : 1
    if (s.blink < 0) s.blink = 2.2 + Math.random() * 3

    // talking
    if (mouth.current) mouth.current.scale.set(1, now < helperFx.talkUntil ? 1 + Math.abs(Math.sin(t * 15)) * 2.6 : 1, 1)

    // right arm: waves (phone still in hand) or holds the phone in front of him
    const waving = now < helperFx.waveUntil
    s.wave += ((waving ? 1 : 0) - s.wave) * (1 - Math.exp(-7 * dt))
    if (armR.current && foreR.current) {
      const w = s.wave
      armR.current.rotation.set(-0.28 * (1 - w) - 0.2 * w, 0, -0.06 * (1 - w) - 2.5 * w)
      foreR.current.rotation.set(-1.45 * (1 - w) - 0.25 * w, 0, w * Math.sin(t * 11) * 0.45)
    }
    if (armL.current && foreL.current) {
      armL.current.rotation.set(0.08, 0, 0.16)
      foreL.current.rotation.set(-0.4, 0, -0.08)
    }
    // the floating name tag always faces you
    if (label.current) {
      label.current.quaternion.copy(camera.quaternion)
      label.current.position.y = 2.05 + Math.sin(t * 2) * 0.015
    }
  })

  const M = mats
  const G = geo
  return (
    <group ref={root} position={[HELPER.x, 0, HELPER.z]}>
      <mesh ref={label} geometry={G.label} position={[0, 2.05, 0]} renderOrder={2}>
        <meshBasicMaterial map={labelMap} transparent depthWrite={false} toneMapped={false} />
      </mesh>
      <group ref={body}>
        {/* shoes and legs */}
        {[-1, 1].map((sx) => (
          <group key={sx}>
            <mesh geometry={G.shoe} material={M.shoe} position={[sx * 0.095, 0.042, 0.035]} rotation={[0, sx * -0.12, 0]} castShadow />
            <mesh geometry={G.leg} material={M.pants} position={[sx * 0.095, 0.92, 0]} rotation={[0, 0, sx * -0.02]} castShadow />
          </group>
        ))}
        <mesh geometry={G.hips} material={M.pants} position={[0, 0.93, 0]} castShadow />
        <mesh geometry={G.belt} material={M.belt} position={[0, 1.01, 0]} />
        <mesh geometry={G.buckle} material={M.buckle} position={[0, 1.01, 0.11]} />

        {/* shirt */}
        <mesh ref={torso} geometry={G.torso} material={M.shirt} position={[0, 0.975, 0]} castShadow />
        <mesh geometry={G.placket} material={M.cuff} position={[0.006, 1.24, 0.1]} rotation={[-0.12, 0, 0]} />
        {[1.08, 1.17, 1.26, 1.35].map((y) => (
          <mesh key={y} geometry={G.button} material={M.button} position={[0.006, y, 0.103 + (y - 1.08) * 0.08]} />
        ))}
        <mesh geometry={G.badge} material={M.badge} position={[0.085, 1.36, 0.118]} rotation={[-0.25, 0, 0]} />
        <mesh geometry={G.collarBand} material={M.cuff} position={[0, 1.505, 0]} rotation={[Math.PI / 2 - 0.15, 0, 0]} scale={[1, 0.9, 1.3]} />
        {/* open collar points */}
        {[-1, 1].map((sx) => (
          <mesh key={sx} geometry={G.collarTip} material={M.cuff} position={[sx * 0.04, 1.47, 0.075]} rotation={[-0.5, sx * 0.25, sx * 0.65]} />
        ))}
        <mesh geometry={G.neck} material={M.skin} position={[0, 1.55, 0.005]} />

        {/* head */}
        <group ref={head} position={[0, 1.585, 0.01]}>
          <mesh geometry={G.head} material={M.skin} position={[0, 0.105, 0]} scale={[0.86, 1.1, 0.97]} castShadow />
          <mesh geometry={G.jaw} material={M.skin} position={[0, 0.06, 0.018]} scale={[0.95, 0.95, 1]} />
          {[-1, 1].map((sx) => (
            <mesh key={sx} geometry={G.ear} material={M.skin} position={[sx * 0.087, 0.1, -0.005]} scale={[0.5, 1, 0.8]} />
          ))}
          <group ref={lids} position={[0, 0.112, 0.082]}>
            {[-1, 1].map((sx) => (
              <group key={sx} position={[sx * 0.033, 0, 0]}>
                <mesh geometry={G.eye} material={M.white} scale={[1, 0.75, 0.5]} />
                <mesh geometry={G.iris} material={M.iris} position={[0, 0, 0.006]} />
              </group>
            ))}
          </group>
          {[-1, 1].map((sx) => (
            <mesh key={sx} geometry={G.brow} material={M.brow} position={[sx * 0.034, 0.136, 0.088]} rotation={[0, 0, sx * -0.12]} />
          ))}
          <mesh geometry={G.nose} material={M.skin} position={[0, 0.088, 0.097]} rotation={[0.35, 0, 0]} />
          <mesh ref={mouth} geometry={G.mouth} material={M.lip} position={[0, 0.047, 0.09]} />
          {/* hair */}
          <mesh geometry={G.hairBack} material={M.hair} position={[0, 0.112, -0.004]} scale={[0.92, 1.1, 1.02]} castShadow />
          <mesh geometry={G.hairCrown} material={M.hair} position={[0, 0.118, 0]} scale={[0.93, 1.12, 1.03]} />
          <mesh geometry={G.fringe} material={M.hair} position={[0.004, 0.112, 0.004]} scale={[0.92, 1.1, 1.03]} rotation={[0.05, 0.14, 0]} />
          {/* swept fringe: tufts along the hairline lean towards his left */}
          {[
            [-0.055, 0.166, 0.066, -0.55, 0.5],
            [-0.025, 0.172, 0.078, -0.45, 0.35],
            [0.008, 0.174, 0.08, -0.4, 0.25],
            [0.04, 0.17, 0.074, -0.35, 0.1],
            [0.066, 0.16, 0.058, -0.4, -0.25],
          ].map(([x, y, z, rx, ry], i) => (
            <mesh key={i} geometry={G.tuft} material={M.hair} position={[x, y, z]} rotation={[rx, ry, 0]} />
          ))}
        </group>

        {/* right arm (his right is -x): phone in hand, waves when you walk up */}
        <group ref={armR} position={[-0.195, 1.435, 0]}>
          <mesh geometry={G.upperArm} material={M.sleeve} castShadow />
          <group ref={foreR} position={[0, -0.27, 0]}>
            <mesh geometry={G.cuff} material={M.cuff} />
            <mesh geometry={G.forearm} material={M.skin} position={[0, -0.05, 0]} />
            <mesh geometry={G.hand} material={M.skin} position={[0, -0.3, 0.01]} />
            <mesh geometry={G.phone} material={M.phone} position={[0.0, -0.33, 0.035]} rotation={[0.1, 0, 0]} />
          </group>
        </group>
        {/* left arm: hand in the trouser pocket */}
        <group ref={armL} position={[0.195, 1.435, 0]}>
          <mesh geometry={G.upperArm} material={M.sleeve} castShadow />
          <group ref={foreL} position={[0, -0.27, 0]}>
            <mesh geometry={G.cuff} material={M.cuff} />
            <mesh geometry={G.forearm} material={M.skin} position={[0, -0.05, 0]} />
          </group>
        </group>
      </group>
    </group>
  )
}
