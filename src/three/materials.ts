import * as THREE from 'three'
import type { Product } from '../types.ts'
import { drawBread, drawLathe, drawPanel, drawTray, drawWrapped, LATHE_BANDS, LABEL_FONT, readableOn, seeded, shade } from '../lib/packArt.ts'
import { createProduceMaterial, produceKind } from './produce.ts'
import type { MatKey } from './layout.ts'

let maxAniso = 4
export function setMaxAnisotropy(n: number) {
  maxAniso = Math.min(8, n)
}

function canvasTexture(w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void, repeat = false) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  draw(c.getContext('2d')!)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = maxAniso
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping
  return t
}

const pow2 = (n: number) => Math.pow(2, Math.round(Math.log2(Math.max(32, n))))

/* ───────────── product materials ───────────── */

/** Shared crumpled-foil height map for chip bags and wrappers (R channel drives bumpMap). */
let crinkle: THREE.CanvasTexture | null = null
function crinkleTexture() {
  if (crinkle) return crinkle
  crinkle = canvasTexture(256, 256, (ctx) => {
    const rnd = seeded('crinkle')
    ctx.fillStyle = '#808080'
    ctx.fillRect(0, 0, 256, 256)
    // overlapping facets of slightly different height
    for (let i = 0; i < 140; i++) {
      const g = 90 + Math.floor(rnd() * 80)
      ctx.fillStyle = `rgba(${g},${g},${g},0.5)`
      ctx.beginPath()
      const x = rnd() * 256
      const y = rnd() * 256
      ctx.moveTo(x, y)
      for (let k = 0; k < 3; k++) ctx.lineTo(x + (rnd() - 0.5) * 70, y + (rnd() - 0.5) * 70)
      ctx.closePath()
      ctx.fill()
    }
    // sharp crease lines
    for (let i = 0; i < 40; i++) {
      ctx.strokeStyle = rnd() > 0.5 ? 'rgba(255,255,255,0.35)' : 'rgba(0,0,0,0.35)'
      ctx.lineWidth = 1 + rnd() * 1.5
      ctx.beginPath()
      const x = rnd() * 256
      const y = rnd() * 256
      ctx.moveTo(x, y)
      ctx.lineTo(x + (rnd() - 0.5) * 90, y + (rnd() - 0.5) * 30)
      ctx.stroke()
    }
  }, true)
  crinkle.colorSpace = THREE.NoColorSpace
  crinkle.userData.shared = true
  return crinkle
}

/** Printed side panel of a box: brand running up the side, a nutrition table and a barcode. */
function drawSide(ctx: CanvasRenderingContext2D, W: number, H: number, p: Product) {
  const [c0, c1] = p.pack.colors
  const g = ctx.createLinearGradient(0, 0, W, H)
  g.addColorStop(0, shade(c0, 0.02))
  g.addColorStop(1, shade(c0, -0.16))
  ctx.fillStyle = g
  ctx.fillRect(0, 0, W, H)
  const ink = readableOn(c0, [c1, '#ffffff', '#111111'])
  // brand, rotated
  ctx.save()
  ctx.translate(W * 0.5, H * 0.3)
  ctx.rotate(-Math.PI / 2)
  ctx.fillStyle = ink
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  const brand = p.pack.text ?? p.brand
  let fs = W * 0.5
  ctx.font = `800 ${fs}px ${LABEL_FONT}`
  while (ctx.measureText(brand).width > H * 0.5 && fs > 6) ctx.font = `800 ${(fs -= 2)}px ${LABEL_FONT}`
  ctx.fillText(brand, 0, 0)
  ctx.restore()
  // nutrition table
  const tx = W * 0.12
  const ty = H * 0.56
  const tw = W * 0.76
  const th = H * 0.24
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(tx, ty, tw, th)
  ctx.fillStyle = '#222'
  ctx.fillRect(tx + tw * 0.06, ty + th * 0.08, tw * 0.6, Math.max(1, th * 0.07))
  for (let i = 0; i < 6; i++) {
    const y = ty + th * (0.24 + i * 0.12)
    ctx.fillStyle = '#9a9a9a'
    ctx.fillRect(tx + tw * 0.06, y, tw * (0.45 + ((i * 37) % 30) / 100), Math.max(1, th * 0.035))
    ctx.fillRect(tx + tw * 0.78, y, tw * 0.14, Math.max(1, th * 0.035))
  }
  // barcode
  const bx = W * 0.18
  const by = H * 0.85
  const bw = W * 0.64
  const bh = H * 0.1
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(bx - 3, by - 3, bw + 6, bh + 6)
  ctx.fillStyle = '#111'
  const code = p.barcode
  let x = bx
  for (let i = 0; x < bx + bw; i++) {
    const d = Number(code[i % code.length]) || 1
    const lw = Math.max(1, (bw / 60) * (1 + (d % 3)))
    if (i % 2 === 0) ctx.fillRect(x, by, lw, bh)
    x += lw
  }
}

export function createProductMaterial(p: Product, hiRes: boolean): THREE.Material | THREE.Material[] {
  const { shape, size, colors } = p.pack
  const R = hiRes ? 1 : 0.5
  const kind = produceKind(p)
  if (kind) return createProduceMaterial(p, kind)
  switch (shape) {
    case 'can':
    case 'tube': {
      const W = 512 * R
      const H = pow2((W * size[1]) / (Math.PI * size[0]))
      const map = canvasTexture(W, Math.min(512 * R, H), (c) => drawWrapped(c, W, Math.min(512 * R, H), p))
      map.wrapS = THREE.RepeatWrapping
      map.offset.x = 0.5
      const label = new THREE.MeshPhysicalMaterial({
        map,
        metalness: shape === 'can' ? 0.6 : 0.1,
        roughness: shape === 'can' ? 0.26 : 0.4,
        clearcoat: shape === 'can' ? 0.8 : 0.3,
        clearcoatRoughness: 0.12,
      })
      const cap =
        shape === 'can'
          ? new THREE.MeshStandardMaterial({ color: '#c9cdd2', metalness: 0.9, roughness: 0.28 })
          : new THREE.MeshStandardMaterial({ color: shade(colors[0], -0.1), roughness: 0.5 })
      return [label, cap]
    }
    case 'bottle':
    case 'glass':
    case 'jar':
    case 'tub': {
      const S = 512 * R
      const map = canvasTexture(S, S, (c) => drawLathe(c, S, S, p))
      map.wrapS = THREE.RepeatWrapping
      map.offset.x = 0.5
      const m = new THREE.MeshPhysicalMaterial({
        map,
        roughness: shape === 'glass' ? 0.06 : shape === 'bottle' ? 0.12 : 0.35,
        clearcoat: shape === 'tub' ? 0.2 : 1,
        clearcoatRoughness: 0.06,
        metalness: 0,
        specularIntensity: 1,
      })
      const band = LATHE_BANDS[shape]
      if (band) liquidShader(m, band)
      return [m]
    }
    case 'tray': {
      const W = 256 * R * 2
      const H = Math.round((W * size[2]) / size[0])
      const map = canvasTexture(W, H, (c) => drawTray(c, W, H, p))
      map.rotation = 0
      return [
        new THREE.MeshPhysicalMaterial({ map, roughness: 0.35, clearcoat: 0.8, clearcoatRoughness: 0.15 }),
        new THREE.MeshStandardMaterial({ color: '#1d1d1f', roughness: 0.6 }),
      ]
    }
    case 'loaf':
    case 'flatbread': {
      const map = canvasTexture(256, 256, (c) => drawBread(c, 256, 256, p))
      return [new THREE.MeshStandardMaterial({ map, roughness: 0.85 })]
    }
    case 'sausage': {
      if (p.category === 'bakery') {
        const map = canvasTexture(256, 128, (c) => drawBread(c, 256, 128, p))
        return [new THREE.MeshStandardMaterial({ map, roughness: 0.8 })]
      }
      return [new THREE.MeshPhysicalMaterial({ color: colors[0], roughness: 0.42, clearcoat: 0.5 })]
    }
    case 'round':
    case 'long':
    case 'cone':
    case 'banana':
    case 'grapes':
    case 'greens':
      return [
        new THREE.MeshPhysicalMaterial({
          color: '#ffffff',
          roughness: shape === 'greens' ? 0.75 : p.name.match(/potato|onion|kiwi|garlic|carrot/i) ? 0.8 : 0.38,
          clearcoat: shape === 'round' || shape === 'long' ? 0.35 : 0,
          clearcoatRoughness: 0.4,
          side: shape === 'greens' ? THREE.DoubleSide : THREE.FrontSide,
        }),
      ]
    default: {
      // box, carton, bar, bag, jug, pack — label on front/back
      const W = 256 * R * (size[0] > 0.12 ? 2 : 1)
      const H = Math.min(1024 * R, pow2((W * size[1]) / size[0]))
      const map = canvasTexture(W, H, (c) => drawPanel(c, 0, 0, W, H, p))
      const foil = shape === 'bag' || shape === 'bar'
      const bump = foil ? crinkleTexture() : null
      const label = new THREE.MeshPhysicalMaterial({
        map,
        bumpMap: bump,
        bumpScale: 1.6,
        metalness: foil ? 0.45 : 0,
        roughness: foil ? 0.3 : shape === 'jug' ? 0.3 : 0.55,
        clearcoat: foil ? 0.5 : shape === 'carton' || shape === 'box' ? 0.35 : 0.2,
        clearcoatRoughness: 0.25,
      })
      // printed side panels for proper boxes; plain colour for thin / soft packs
      const printedSides = (shape === 'box' || shape === 'carton') && size[2] > 0.035
      const side = new THREE.MeshPhysicalMaterial({
        color: printedSides ? '#ffffff' : shade(colors[0], -0.12),
        map: printedSides ? canvasTexture(64 * (hiRes ? 2 : 1), 128 * (hiRes ? 2 : 1), (c) => drawSide(c, 64 * (hiRes ? 2 : 1), 128 * (hiRes ? 2 : 1), p)) : null,
        bumpMap: bump,
        bumpScale: 1.6,
        metalness: foil ? 0.45 : 0,
        roughness: foil ? 0.32 : 0.55,
        clearcoat: printedSides ? 0.35 : 0,
      })
      return [label, side]
    }
  }
}

export function disposeMaterial(m: THREE.Material | THREE.Material[]) {
  for (const x of Array.isArray(m) ? m : [m]) {
    const mm = x as THREE.MeshStandardMaterial
    if (mm.map && !mm.map.userData.shared) mm.map.dispose()
    x.dispose()
  }
}

/**
 * Fake volume for liquid in bottles: the liquid darkens towards the silhouette (light travels
 * through more of it) and glows a little where it faces the viewer. Label and cap bands are
 * left alone. band = [label bottom, label top, fill line, cap start] in texture v.
 */
function liquidShader(m: THREE.MeshPhysicalMaterial, band: [number, number, number, number]) {
  const uBand = { value: new THREE.Vector4(...band) }
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uBand = uBand
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec4 uBand;').replace(
      '#include <opaque_fragment>',
      `{
        float vv = vMapUv.y;
        float onLabel = step( uBand.x, vv ) * step( vv, uBand.y );
        float liquid = step( vv, uBand.z ) * ( 1.0 - onLabel );
        float clearPart = step( uBand.z, vv ) * step( vv, uBand.w );
        float ndv = clamp( dot( normal, normalize( vViewPosition ) ), 0.0, 1.0 );
        outgoingLight *= mix( 1.0, mix( 0.42, 1.12, pow( ndv, 0.65 ) ), liquid );
        outgoingLight += diffuseColor.rgb * liquid * 0.22 * pow( ndv, 3.0 );
        outgoingLight = mix( outgoingLight, outgoingLight * 0.75 + vec3( 0.12 ) * ( 1.0 - ndv ), clearPart );
      }
      #include <opaque_fragment>`,
    )
  }
  m.customProgramCacheKey = () => 'liquid-bottle'
}

/* ───────────── environment textures ───────────── */

export function floorTexture() {
  // 60 × 60 cm porcelain tiles: 2×2 tiles per texture repeat
  const t = canvasTexture(1024, 1024, (ctx) => {
    const rnd = seeded('floor')
    for (let i = 0; i < 2; i++)
      for (let j = 0; j < 2; j++) {
        const base = 232 + Math.floor(rnd() * 8)
        ctx.fillStyle = `rgb(${base},${base - 2},${base - 6})`
        ctx.fillRect(i * 512, j * 512, 512, 512)
        // subtle stone speckle
        for (let k = 0; k < 1800; k++) {
          const g = base - 18 + Math.floor(rnd() * 30)
          ctx.fillStyle = `rgba(${g},${g - 3},${g - 8},0.35)`
          ctx.fillRect(i * 512 + rnd() * 512, j * 512 + rnd() * 512, 1 + rnd() * 2.5, 1 + rnd() * 2.5)
        }
        // soft veining
        ctx.strokeStyle = 'rgba(160,150,140,0.08)'
        ctx.lineWidth = 6
        ctx.beginPath()
        ctx.moveTo(i * 512 + rnd() * 512, j * 512)
        ctx.bezierCurveTo(i * 512 + rnd() * 512, j * 512 + 200, i * 512 + rnd() * 512, j * 512 + 300, i * 512 + rnd() * 512, j * 512 + 512)
        ctx.stroke()
      }
    ctx.fillStyle = '#a9a39a'
    for (let k = 0; k <= 2; k++) {
      ctx.fillRect(k * 512 - 3, 0, 6, 1024)
      ctx.fillRect(0, k * 512 - 3, 1024, 6)
    }
  }, true)
  return t
}

export function floorRoughness() {
  return canvasTexture(256, 256, (ctx) => {
    ctx.fillStyle = '#3a3a3a'
    ctx.fillRect(0, 0, 256, 256)
    const rnd = seeded('rough')
    for (let k = 0; k < 600; k++) {
      const g = 40 + Math.floor(rnd() * 50)
      ctx.fillStyle = `rgb(${g},${g},${g})`
      ctx.fillRect(rnd() * 256, rnd() * 256, 3, 3)
    }
    ctx.fillStyle = '#cfcfcf'
    for (let k = 0; k <= 2; k++) {
      ctx.fillRect(k * 128 - 2, 0, 4, 256)
      ctx.fillRect(0, k * 128 - 2, 256, 4)
    }
  }, true)
}

function pegboard() {
  return canvasTexture(128, 128, (ctx) => {
    ctx.fillStyle = '#d9dcdf'
    ctx.fillRect(0, 0, 128, 128)
    ctx.fillStyle = '#9da2a7'
    for (let x = 8; x < 128; x += 16) for (let y = 8; y < 128; y += 16) {
      ctx.beginPath()
      ctx.arc(x, y, 2.2, 0, Math.PI * 2)
      ctx.fill()
    }
  }, true)
}

function woodGrain(base: string) {
  return canvasTexture(512, 512, (ctx) => {
    const rnd = seeded(base)
    ctx.fillStyle = base
    ctx.fillRect(0, 0, 512, 512)
    for (let i = 0; i < 140; i++) {
      ctx.strokeStyle = rnd() > 0.5 ? 'rgba(60,30,10,0.12)' : 'rgba(255,220,180,0.08)'
      ctx.lineWidth = 1 + rnd() * 3
      ctx.beginPath()
      const y = rnd() * 512
      ctx.moveTo(0, y)
      ctx.bezierCurveTo(170, y + (rnd() - 0.5) * 30, 340, y + (rnd() - 0.5) * 30, 512, y + (rnd() - 0.5) * 20)
      ctx.stroke()
    }
  }, true)
}

let fixtureMats: Record<MatKey, THREE.Material> | null = null

export function getFixtureMaterials(): Record<MatKey, THREE.Material> {
  if (fixtureMats) return fixtureMats
  const back = pegboard()
  back.repeat.set(12, 6)
  const wood = woodGrain('#b88452')
  const woodDark = woodGrain('#6b4426')
  fixtureMats = {
    shelf: new THREE.MeshStandardMaterial({ color: '#eef0f2', roughness: 0.42, metalness: 0.25 }),
    shelfDark: new THREE.MeshStandardMaterial({ color: '#3a3f45', roughness: 0.55, metalness: 0.3 }),
    back: new THREE.MeshStandardMaterial({ map: back, roughness: 0.6, metalness: 0.1 }),
    lip: new THREE.MeshStandardMaterial({ color: '#f7f7f7', roughness: 0.25, metalness: 0 }),
    wood: new THREE.MeshStandardMaterial({ map: wood, roughness: 0.62 }),
    woodDark: new THREE.MeshStandardMaterial({ map: woodDark, roughness: 0.7 }),
    fridgeBody: new THREE.MeshStandardMaterial({ color: '#2b3036', roughness: 0.35, metalness: 0.6 }),
    fridgeInner: new THREE.MeshStandardMaterial({ color: '#f4f7fa', roughness: 0.4, emissive: '#dfe9f5', emissiveIntensity: 0.35 }),
    glow: new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#f2f7ff', emissiveIntensity: 3.2, toneMapped: false }),
    counter: new THREE.MeshStandardMaterial({ color: '#e9eaec', roughness: 0.35, metalness: 0.1 }),
    counterTop: new THREE.MeshStandardMaterial({ color: '#2a2c30', roughness: 0.25, metalness: 0.2 }),
    belt: new THREE.MeshStandardMaterial({ color: '#141516', roughness: 0.85 }),
    steel: new THREE.MeshStandardMaterial({ color: '#c8ccd1', roughness: 0.22, metalness: 0.95 }),
    brand: new THREE.MeshStandardMaterial({ color: '#0f7a4a', roughness: 0.4 }),
    brandYellow: new THREE.MeshStandardMaterial({ color: '#ffc928', roughness: 0.4 }),
    black: new THREE.MeshStandardMaterial({ color: '#111214', roughness: 0.3, metalness: 0.3 }),
    pallet: new THREE.MeshStandardMaterial({ map: wood, color: '#d9c4a0', roughness: 0.8 }),
    cardboard: new THREE.MeshStandardMaterial({ color: '#b48a5a', roughness: 0.9 }),
    bin: new THREE.MeshStandardMaterial({ color: '#2c2f33', roughness: 0.7 }),
    screen: new THREE.MeshStandardMaterial({ color: '#0b1a2a', emissive: '#2f7fd8', emissiveIntensity: 0.9 }),
    wall: new THREE.MeshStandardMaterial({ color: '#e4e1db', roughness: 0.9 }),
    deliGlass: new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.04, metalness: 0, transparent: true, opacity: 0.16, depthWrite: false }),
    doorGlass: new THREE.MeshPhysicalMaterial({ color: '#e8f2ff', roughness: 0.03, metalness: 0.1, transparent: true, opacity: 0.12, depthWrite: false, envMapIntensity: 1.4 }),
  }
  return fixtureMats
}

/** Large printed signage. */
export function signTexture(sign: { title: string; subtitle?: string; number?: string; color: string; style: string; w: number; h: number }) {
  const W = sign.style === 'lane' ? 128 : 1024
  const H = Math.max(64, Math.round((W * sign.h) / sign.w))
  return canvasTexture(W, H, (ctx) => {
    ctx.textBaseline = 'middle'
    const font = '"Plus Jakarta Sans Variable", "Inter Variable", Arial, sans-serif'
    if (sign.style === 'lane') {
      ctx.fillStyle = '#0f7a4a'
      ctx.beginPath()
      ctx.arc(W / 2, H / 2, W / 2 - 4, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = '#fff'
      ctx.textAlign = 'center'
      ctx.font = `800 ${H * 0.6}px ${font}`
      ctx.fillText(sign.number ?? '', W / 2, H / 2 + 4)
      return
    }
    if (sign.style === 'wall') {
      ctx.clearRect(0, 0, W, H)
      ctx.fillStyle = sign.color
      ctx.fillRect(0, H * 0.86, W * 0.18, H * 0.06)
      ctx.fillStyle = '#1d2a24'
      ctx.textAlign = 'left'
      let fs = H * 0.5
      ctx.font = `800 ${fs}px ${font}`
      while (ctx.measureText(sign.title).width > W * 0.98 && fs > 10) {
        fs -= 2
        ctx.font = `800 ${fs}px ${font}`
      }
      ctx.fillText(sign.title, 0, H * 0.36)
      ctx.fillStyle = sign.color
      ctx.font = `600 ${H * 0.2}px ${font}`
      ctx.fillText(sign.subtitle ?? '', 0, H * 0.72)
      return
    }
    // aisle + header: rounded panel
    ctx.fillStyle = '#ffffff'
    ctx.beginPath()
    ctx.roundRect(0, 0, W, H, H * 0.12)
    ctx.fill()
    ctx.fillStyle = sign.style === 'header' ? sign.color : '#0f7a4a'
    ctx.fillRect(0, 0, W, H * (sign.style === 'header' ? 1 : 0.06))
    if (sign.style === 'header') {
      ctx.fillStyle = '#ffffff'
      ctx.textAlign = 'center'
      let fs = H * 0.46
      ctx.font = `800 ${fs}px ${font}`
      while (ctx.measureText(sign.title).width > W * 0.88 && fs > 10) {
        fs -= 2
        ctx.font = `800 ${fs}px ${font}`
      }
      ctx.fillText(sign.title, W / 2, sign.subtitle ? H * 0.4 : H * 0.52)
      if (sign.subtitle) {
        ctx.font = `600 ${H * 0.2}px ${font}`
        ctx.globalAlpha = 0.85
        ctx.fillText(sign.subtitle, W / 2, H * 0.74)
      }
      return
    }
    const pad = H * 0.16
    if (sign.number) {
      ctx.fillStyle = '#0f7a4a'
      ctx.beginPath()
      ctx.roundRect(pad, pad, H - pad * 2, H - pad * 2, H * 0.1)
      ctx.fill()
      ctx.fillStyle = '#fff'
      ctx.textAlign = 'center'
      ctx.font = `800 ${H * 0.46}px ${font}`
      ctx.fillText(sign.number, H / 2, H / 2 + 4)
    }
    const tx = sign.number ? H + pad * 0.2 : pad * 2
    ctx.textAlign = 'left'
    ctx.fillStyle = '#16211c'
    let fs = H * 0.3
    ctx.font = `800 ${fs}px ${font}`
    while (ctx.measureText(sign.title).width > W - tx - pad && fs > 10) {
      fs -= 2
      ctx.font = `800 ${fs}px ${font}`
    }
    ctx.fillText(sign.title, tx, H * 0.4)
    ctx.fillStyle = '#4b5a53'
    ctx.font = `600 ${H * 0.17}px ${font}`
    ctx.fillText(sign.subtitle ?? '', tx, H * 0.72)
  })
}

/** Exterior backdrop seen through the entrance glazing. */
export function streetTexture() {
  return canvasTexture(2048, 512, (ctx) => {
    const sky = ctx.createLinearGradient(0, 0, 0, 512)
    sky.addColorStop(0, '#9cc7ec')
    sky.addColorStop(0.55, '#e3eef6')
    sky.addColorStop(0.56, '#c9c4ba')
    sky.addColorStop(1, '#8f8a82')
    ctx.fillStyle = sky
    ctx.fillRect(0, 0, 2048, 512)
    const rnd = seeded('street')
    for (let i = 0; i < 26; i++) {
      const w = 60 + rnd() * 160
      const h = 80 + rnd() * 170
      const x = rnd() * 2048
      ctx.fillStyle = `rgba(${200 + rnd() * 40},${200 + rnd() * 35},${190 + rnd() * 30},0.9)`
      ctx.fillRect(x, 286 - h, w, h)
      ctx.fillStyle = 'rgba(120,150,180,0.5)'
      for (let wy = 286 - h + 10; wy < 276; wy += 22) for (let wx = x + 8; wx < x + w - 12; wx += 20) ctx.fillRect(wx, wy, 10, 12)
    }
    for (let i = 0; i < 18; i++) {
      const x = rnd() * 2048
      ctx.fillStyle = '#4f7a3a'
      ctx.beginPath()
      ctx.arc(x, 260, 26 + rnd() * 20, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = '#5a4430'
      ctx.fillRect(x - 3, 270, 6, 26)
    }
  })
}

export function priceTagAtlas(products: Product[], count: number) {
  const cols = 8
  const tw = 256
  const th = 128
  const rows = Math.ceil(count / cols)
  const H = pow2(rows * th)
  const tex = canvasTexture(cols * tw, H, (ctx) => {
    const font = '"Plus Jakarta Sans Variable", "Inter Variable", Arial, sans-serif'
    products.forEach((p, i) => {
      const x = (i % cols) * tw
      const y = Math.floor(i / cols) * th
      ctx.fillStyle = '#ffffff'
      ctx.fillRect(x, y, tw, th)
      ctx.fillStyle = '#ffd23f'
      ctx.fillRect(x, y, tw, 30)
      ctx.fillStyle = '#0f7a4a'
      ctx.fillRect(x, y + th - 8, tw, 8)
      ctx.fillStyle = '#1a1a1a'
      ctx.textBaseline = 'middle'
      ctx.textAlign = 'left'
      let fs = 18
      ctx.font = `700 ${fs}px ${font}`
      const name = p.name
      while (ctx.measureText(name).width > tw - 16 && fs > 9) {
        fs--
        ctx.font = `700 ${fs}px ${font}`
      }
      ctx.fillText(name, x + 8, y + 15)
      const price = Math.round(p.price).toLocaleString('ru-RU').replace(/ |,/g, ' ')
      ctx.font = `800 50px ${font}`
      ctx.fillText(price, x + 8, y + 68)
      const pw = ctx.measureText(price).width
      ctx.font = `700 18px ${font}`
      ctx.fillStyle = '#444'
      ctx.fillText(p.unit === 'kg' ? "so'm/kg" : "so'm", x + 14 + pw, y + 78)
      ctx.font = `500 13px ${font}`
      ctx.fillStyle = '#666'
      ctx.fillText(p.barcode, x + 8, y + 106)
    })
  })
  return { tex, cols, tw, th, W: cols * tw, H }
}
