import { Environment, Lightformer } from '@react-three/drei'
import { useThree } from '@react-three/fiber'
import { useEffect } from 'react'
import * as THREE from 'three'
import type { Quality } from '../../store/ui.ts'

export function Lighting({ quality }: { quality: Quality }) {
  const scene = useThree((s) => s.scene)
  useEffect(() => {
    scene.environmentIntensity = 0.75
  }, [scene])
  const shadowSize = quality === 'high' ? 4096 : 2048
  return (
    <>
      <hemisphereLight args={['#fffaf2', '#a8a196', 1.05]} />
      <ambientLight intensity={0.22} color="#f4f1ea" />
      <directionalLight
        position={[6, 24, 9]}
        intensity={1.55}
        color="#fffaf0"
        castShadow={quality !== 'low'}
        shadow-mapSize={[shadowSize, shadowSize]}
        shadow-bias={-0.0002}
        shadow-normalBias={0.025}
        shadow-camera-left={-24}
        shadow-camera-right={24}
        shadow-camera-top={20}
        shadow-camera-bottom={-20}
        shadow-camera-near={5}
        shadow-camera-far={45}
      />
      <directionalLight position={[-8, 10, 20]} intensity={0.35} color="#e8f0ff" />
      {/* soft reflections of the ceiling light rows on floor, glass and packaging */}
      <Environment frames={1} resolution={256} background={false}>
        <color attach="background" args={['#5d6166']} />
        {[-13.5, -8.5, -3.4, -0.05, 3.25, 6.55, 9.85, 13.15].map((x) => (
          <Lightformer key={x} form="rect" intensity={3.2} position={[x, 4.1, -2.5]} rotation-x={Math.PI / 2} scale={[0.25, 14, 1]} />
        ))}
        <Lightformer form="rect" intensity={1.4} position={[0, 2, 16]} scale={[30, 3, 1]} color="#dbe8f7" />
        <Lightformer form="rect" intensity={0.6} position={[0, 1.5, -16]} rotation-y={Math.PI} scale={[30, 2, 1]} />
        <Lightformer form="rect" intensity={0.5} position={[20, 1.5, 0]} rotation-y={-Math.PI / 2} scale={[30, 2, 1]} color="#fff3e0" />
        <Lightformer form="rect" intensity={0.5} position={[-20, 1.5, 0]} rotation-y={Math.PI / 2} scale={[30, 2, 1]} color="#fff3e0" />
      </Environment>
    </>
  )
}

export const TONE = THREE.ACESFilmicToneMapping
