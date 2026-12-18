import { Canvas } from '@react-three/fiber'
import { AdaptiveDpr, PerformanceMonitor } from '@react-three/drei'
import { Suspense, useState } from 'react'
import * as THREE from 'three'
import type { Product } from '../../types.ts'
import { EYE_HEIGHT, SPAWN, type Layout } from '../../three/layout.ts'
import { setMaxAnisotropy } from '../../three/materials.ts'
import type { Quality } from '../../store/ui.ts'
import { Building } from './Building.tsx'
import { Fixtures } from './Fixtures.tsx'
import { Lighting } from './Lighting.tsx'
import { Products } from './Products.tsx'
import { PriceTags } from './PriceTags.tsx'
import { Signs } from './Signs.tsx'
import { Carts } from './Carts.tsx'
import { Highlight } from './Highlight.tsx'
import { Player } from './Player.tsx'
import { Trolley } from './Trolley.tsx'
import { Cashiers } from './Cashiers.tsx'
import { Helper } from './Helper.tsx'
import { Effects } from './Effects.tsx'

interface Props {
  layout: Layout
  products: Product[]
  quality: Quality
  mobile: boolean
  onReady?: () => void
}

export default function StoreScene({ layout, products, quality, mobile, onReady }: Props) {
  const [dprCap, setDprCap] = useState(quality === 'high' ? 2 : quality === 'medium' ? 1.5 : 1)
  return (
    <Canvas
      shadows={quality !== 'low' ? { type: THREE.PCFSoftShadowMap } : false}
      dpr={[1, dprCap]}
      gl={{ antialias: quality !== 'high', powerPreference: 'high-performance', stencil: false }}
      camera={{ fov: mobile ? 74 : 70, near: 0.05, far: 80, position: [SPAWN.x, EYE_HEIGHT, SPAWN.z] }}
      onCreated={({ gl }) => {
        setMaxAnisotropy(gl.capabilities.getMaxAnisotropy())
        if (import.meta.env.DEV) (window as unknown as { __gl: THREE.WebGLRenderer }).__gl = gl
        gl.toneMapping = THREE.ACESFilmicToneMapping
        gl.toneMappingExposure = 1.0
        requestAnimationFrame(() => onReady?.())
      }}
      style={{ touchAction: 'none' }}
    >
      <PerformanceMonitor onDecline={() => setDprCap((d) => Math.max(1, d - 0.25))} />
      <AdaptiveDpr pixelated={false} />
      <color attach="background" args={['#30343a']} />
      <Lighting quality={quality} />
      <Building layout={layout} />
      <Fixtures layout={layout} />
      <Products layout={layout} products={products} hiRes={quality !== 'low'} maxDist={quality === 'low' ? 28 : quality === 'medium' ? 42 : 60} />
      <PriceTags layout={layout} products={products} />
      <Suspense fallback={null}>
        <Signs layout={layout} />
      </Suspense>
      <Carts layout={layout} />
      <Cashiers layout={layout} />
      <Helper />
      <Highlight layout={layout} products={products} />
      <Player layout={layout} products={products} mobile={mobile} />
      {/* after Player so it follows this frame's camera, not the previous one */}
      <Trolley layout={layout} hiRes={quality !== 'low'} />
      {quality === 'high' && <Effects />}
    </Canvas>
  )
}
