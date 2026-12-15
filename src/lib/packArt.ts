import type { Product } from '../types.ts'

/** Canvas 2D drawing shared by 3D label textures and UI packshots. */

export const LABEL_FONT = '"Plus Jakarta Sans Variable", "Inter Variable", "Helvetica Neue", Arial, sans-serif'

type Ctx = CanvasRenderingContext2D

function hexToRgb(hex: string): [number, number, number] {
  const h = hex.replace('#', '')
  const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

function luminance(hex: string) {
  const [r, g, b] = hexToRgb(hex).map((v) => {
    const c = v / 255
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

function contrast(a: string, b: string) {
  const la = luminance(a)
  const lb = luminance(b)
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05)
}

export function readableOn(bg: string, prefs: string[]): string {
  for (const c of prefs) if (contrast(bg, c) >= 3.2) return c
  return luminance(bg) > 0.45 ? '#141414' : '#ffffff'
}

export function shade(hex: string, amount: number): string {
  const [r, g, b] = hexToRgb(hex)
  const f = (v: number) =>
    Math.round(amount >= 0 ? v + (255 - v) * amount : v * (1 + amount))
      .toString(16)
      .padStart(2, '0')
  return `#${f(r)}${f(g)}${f(b)}`
}

export function fitFont(ctx: Ctx, text: string, maxW: number, maxSize: number, weight = 800) {
  let size = maxSize
  ctx.font = `${weight} ${size}px ${LABEL_FONT}`
  const w = ctx.measureText(text).width
  if (w > maxW) size = Math.max(6, Math.floor((size * maxW) / w))
  ctx.font = `${weight} ${size}px ${LABEL_FONT}`
  return size
}

function roundRect(ctx: Ctx, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, r)
}

/** The brand "panel": background, swoosh, brand mark, variant and volume. */
export function drawPanel(ctx: Ctx, x: number, y: number, w: number, h: number, p: Product, opts: { bg?: boolean } = {}) {
  const [c0, c1, c2] = p.pack.colors
  ctx.save()
  ctx.beginPath()
  ctx.rect(x, y, w, h)
  ctx.clip()
  if (opts.bg !== false) {
    const g = ctx.createLinearGradient(x, y, x + w, y + h)
    g.addColorStop(0, shade(c0, 0.12))
    g.addColorStop(1, shade(c0, -0.12))
    ctx.fillStyle = g
    ctx.fillRect(x, y, w, h)
  }
  // swoosh
  ctx.fillStyle = c1
  ctx.globalAlpha = 0.9
  ctx.beginPath()
  ctx.moveTo(x, y + h * 0.72)
  ctx.bezierCurveTo(x + w * 0.35, y + h * 0.58, x + w * 0.65, y + h * 0.86, x + w, y + h * 0.66)
  ctx.lineTo(x + w, y + h * 0.74)
  ctx.bezierCurveTo(x + w * 0.65, y + h * 0.94, x + w * 0.35, y + h * 0.66, x, y + h * 0.8)
  ctx.closePath()
  ctx.fill()
  ctx.globalAlpha = 1

  const ink = readableOn(c0, [c2, c1, '#ffffff', '#111111'])
  const brand = p.pack.text ?? p.brand
  const cx = x + w / 2
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'

  // brand mark
  const bs = fitFont(ctx, brand, w * 0.86, Math.min(h * 0.26, w * 0.3), 800)
  ctx.fillStyle = 'rgba(0,0,0,0.18)'
  ctx.fillText(brand, cx + bs * 0.04, y + h * 0.34 + bs * 0.05)
  ctx.fillStyle = ink
  ctx.fillText(brand, cx, y + h * 0.34)

  // variant line
  const sub = p.pack.sub ?? ''
  if (sub) {
    fitFont(ctx, sub, w * 0.84, Math.min(h * 0.1, w * 0.12), 600)
    ctx.fillStyle = ink
    ctx.globalAlpha = 0.92
    ctx.fillText(sub, cx, y + h * 0.52)
    ctx.globalAlpha = 1
  }

  // volume pill
  const vol = p.volume
  const vs = Math.max(7, Math.min(h * 0.075, w * 0.09))
  ctx.font = `700 ${vs}px ${LABEL_FONT}`
  const vw = ctx.measureText(vol).width + vs * 1.2
  const vy = y + h * 0.88
  const pillBg = readableOn(c1, [c0, c2])
  roundRect(ctx, cx - vw / 2, vy - vs * 0.75, vw, vs * 1.5, vs * 0.75)
  ctx.fillStyle = pillBg
  ctx.fill()
  ctx.fillStyle = readableOn(pillBg, ['#ffffff', '#111111'])
  ctx.fillText(vol, cx, vy + vs * 0.04)

  // subtle print sheen
  const sheen = ctx.createLinearGradient(x, y, x, y + h)
  sheen.addColorStop(0, 'rgba(255,255,255,0.10)')
  sheen.addColorStop(0.5, 'rgba(255,255,255,0)')
  sheen.addColorStop(1, 'rgba(0,0,0,0.08)')
  ctx.fillStyle = sheen
  ctx.fillRect(x, y, w, h)
  ctx.restore()
}

/** Texture for cylinders (cans, tubes): full wrap with the main panel centred at u = 0.5. */
export function drawWrapped(ctx: Ctx, W: number, H: number, p: Product) {
  const [c0] = p.pack.colors
  const pw = W / Math.PI
  // background band + panels (front, and back wrapping across the seam)
  const g = ctx.createLinearGradient(0, 0, W, 0)
  g.addColorStop(0, shade(c0, -0.15))
  g.addColorStop(0.5, shade(c0, 0.08))
  g.addColorStop(1, shade(c0, -0.15))
  ctx.fillStyle = g
  ctx.fillRect(0, 0, W, H)
  drawPanel(ctx, W / 2 - pw * 0.6, 0, pw * 1.2, H, p)
  drawPanel(ctx, -pw * 0.6, 0, pw * 1.2, H, p)
  drawPanel(ctx, W - pw * 0.6, 0, pw * 1.2, H, p)
  if (p.pack.shape === 'can') {
    // rolled aluminium rims
    for (const [yy, hh] of [
      [0, H * 0.06],
      [H * 0.94, H * 0.06],
    ] as const) {
      const rg = ctx.createLinearGradient(0, yy, 0, yy + hh)
      rg.addColorStop(0, '#e9ecef')
      rg.addColorStop(0.5, '#9aa1a8')
      rg.addColorStop(1, '#d9dde1')
      ctx.fillStyle = rg
      ctx.fillRect(0, yy, W, hh)
    }
  }
}

/** Texture for lathe bottles/jars/tubs: vertical regions (canvas top = top of pack). */
export function drawLathe(ctx: Ctx, W: number, H: number, p: Product) {
  const [c0, c1, c2] = p.pack.colors
  const shape = p.pack.shape
  const vToY = (v: number) => (1 - v) * H
  const pw = W / Math.PI
  const liquid = shape === 'bottle' || shape === 'glass' ? liquidColour(p) : c0
  ctx.fillStyle = liquid
  ctx.fillRect(0, 0, W, H)

  let labelTop = 0.6
  let labelBottom = 0.33
  let capFrom = 0.93
  if (shape === 'glass') {
    labelTop = 0.5
    labelBottom = 0.15
    capFrom = 0.92
  } else if (shape === 'jar') {
    labelTop = 0.8
    labelBottom = 0.08
    capFrom = 0.84
  } else if (shape === 'tub') {
    labelTop = 0.88
    labelBottom = 0.04
    capFrom = 0.9
  }
  // vertical plastic/glass sheen
  const sh = ctx.createLinearGradient(0, 0, W, 0)
  for (let i = 0; i <= 8; i++) sh.addColorStop(i / 8, i % 2 ? 'rgba(255,255,255,0.10)' : 'rgba(0,0,0,0.10)')
  ctx.fillStyle = sh
  ctx.fillRect(0, 0, W, H)

  // cap / lid
  const capColour = shape === 'tub' ? shade(c1, 0) : shape === 'jar' ? c2 === '#ffffff' ? c1 : c2 : c1 === '#ffffff' ? c2 : c1
  ctx.fillStyle = shape === 'glass' ? '#c9ced3' : capColour
  ctx.fillRect(0, 0, W, vToY(capFrom))
  ctx.fillStyle = 'rgba(0,0,0,0.12)'
  for (let x = 0; x < W; x += 6) ctx.fillRect(x, 0, 2, vToY(capFrom))

  // label band
  const ly = vToY(labelTop)
  const lh = vToY(labelBottom) - ly
  const band = ctx.createLinearGradient(0, 0, W, 0)
  band.addColorStop(0, shade(c0, -0.1))
  band.addColorStop(0.5, shade(c0, 0.06))
  band.addColorStop(1, shade(c0, -0.1))
  ctx.fillStyle = band
  ctx.fillRect(0, ly, W, lh)
  drawPanel(ctx, W / 2 - pw * 0.65, ly, pw * 1.3, lh, p)
  drawPanel(ctx, -pw * 0.65, ly, pw * 1.3, lh, p)
  drawPanel(ctx, W - pw * 0.65, ly, pw * 1.3, lh, p)
}

export function liquidColour(p: Product): string {
  const name = `${p.name} ${p.pack.sub ?? ''}`.toLowerCase()
  if (/cola|pepsi|max/.test(name)) return '#2a1208'
  if (/fanta|mirinda|orange/.test(name)) return '#f07d12'
  if (/sprite|7up|lemon-lime|water|mineral|still|sparkling|pure/.test(name)) return '#b8dbe8'
  if (/tea/.test(name)) return '#8a4a12'
  if (/qatiq|ayran|milk|kefir/.test(name)) return '#f6f4ee'
  if (/sunflower/.test(name)) return '#f2c230'
  if (/cottonseed/.test(name)) return '#d89a1a'
  if (/ketchup/.test(name)) return '#a5121b'
  if (/dish|fairy/.test(name)) return '#c8e63a'
  if (/shampoo/.test(name)) return '#e8eef6'
  return shade(p.pack.colors[0], -0.2)
}

/** Meat / cheese tray top: product under film + sticker. */
export function drawTray(ctx: Ctx, W: number, H: number, p: Product) {
  const [c0, c1] = p.pack.colors
  ctx.fillStyle = '#1b1b1b'
  ctx.fillRect(0, 0, W, H)
  const m = W * 0.06
  const g = ctx.createRadialGradient(W / 2, H / 2, W * 0.05, W / 2, H / 2, W * 0.55)
  g.addColorStop(0, shade(c0, 0.1))
  g.addColorStop(1, shade(c0, -0.25))
  ctx.fillStyle = g
  roundRect(ctx, m, m, W - m * 2, H - m * 2, W * 0.1)
  ctx.fill()
  // marbling / texture
  const rnd = seeded(p.id)
  ctx.strokeStyle = c1
  ctx.globalAlpha = 0.45
  for (let i = 0; i < 14; i++) {
    ctx.lineWidth = 1 + rnd() * 3
    ctx.beginPath()
    const sx = m + rnd() * (W - m * 2)
    const sy = m + rnd() * (H - m * 2)
    ctx.moveTo(sx, sy)
    ctx.bezierCurveTo(sx + rnd() * 40 - 20, sy + rnd() * 40 - 20, sx + rnd() * 60 - 30, sy + rnd() * 60 - 30, sx + rnd() * 80 - 40, sy + rnd() * 30 - 15)
    ctx.stroke()
  }
  ctx.globalAlpha = 1
  // film reflection
  const f = ctx.createLinearGradient(0, 0, W, H)
  f.addColorStop(0.2, 'rgba(255,255,255,0)')
  f.addColorStop(0.35, 'rgba(255,255,255,0.35)')
  f.addColorStop(0.42, 'rgba(255,255,255,0)')
  ctx.fillStyle = f
  ctx.fillRect(0, 0, W, H)
  // sticker
  const sw = W * 0.42
  const sh = H * 0.3
  roundRect(ctx, W - sw - m * 1.2, H - sh - m * 1.2, sw, sh, 6)
  ctx.fillStyle = '#ffffff'
  ctx.fill()
  ctx.fillStyle = '#0f7a4a'
  ctx.fillRect(W - sw - m * 1.2, H - sh - m * 1.2, sw, sh * 0.28)
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = '#ffffff'
  fitFont(ctx, 'BOZOR', sw * 0.8, sh * 0.2, 800)
  ctx.fillText('BOZOR', W - sw / 2 - m * 1.2, H - sh - m * 1.2 + sh * 0.14)
  ctx.fillStyle = '#111'
  fitFont(ctx, p.name, sw * 0.9, sh * 0.2, 700)
  ctx.fillText(p.name, W - sw / 2 - m * 1.2, H - m * 1.2 - sh * 0.45)
  ctx.fillStyle = '#555'
  fitFont(ctx, p.volume, sw * 0.8, sh * 0.16, 600)
  ctx.fillText(p.volume, W - sw / 2 - m * 1.2, H - m * 1.2 - sh * 0.18)
}

/** Bread crust (loaf / baguette) or tandir non texture. */
export function drawBread(ctx: Ctx, W: number, H: number, p: Product) {
  const [c0, c1, c2] = p.pack.colors
  const rnd = seeded(p.id)
  if (p.pack.shape === 'flatbread') {
    // v: 0 = bottom centre, ~0.45 = outer rim, 0.93..1 = stamped centre
    const g = ctx.createLinearGradient(0, H, 0, 0)
    g.addColorStop(0, shade(c1, -0.1))
    g.addColorStop(0.4, c0)
    g.addColorStop(0.62, shade(c0, -0.28))
    g.addColorStop(0.85, c0)
    g.addColorStop(0.92, c1)
    g.addColorStop(1, shade(c1, 0.12))
    ctx.fillStyle = g
    ctx.fillRect(0, 0, W, H)
    // stamp (chekich) dots and sesame
    ctx.fillStyle = shade(c2, 0.1)
    for (let row = 0; row < 3; row++) {
      const y = H * (0.012 + row * 0.018)
      for (let x = 0; x < W; x += 10 + row * 4) ctx.fillRect(x, y, 3, 2)
    }
    ctx.fillStyle = '#f7ecd0'
    for (let i = 0; i < 160; i++) ctx.fillRect(rnd() * W, rnd() * H * 0.55 + H * 0.1, 3, 1.5)
  } else {
    const g = ctx.createLinearGradient(0, 0, 0, H)
    g.addColorStop(0, shade(c0, -0.15))
    g.addColorStop(0.5, c0)
    g.addColorStop(1, shade(c0, -0.3))
    ctx.fillStyle = g
    ctx.fillRect(0, 0, W, H)
    ctx.globalAlpha = 0.5
    for (let i = 0; i < 18; i++) {
      ctx.fillStyle = i % 2 ? c1 : c2
      ctx.beginPath()
      ctx.ellipse(rnd() * W, rnd() * H, 10 + rnd() * 30, 3 + rnd() * 6, rnd() * 3, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.globalAlpha = 1
  }
  // crumb noise
  for (let i = 0; i < 900; i++) {
    ctx.fillStyle = rnd() > 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.08)'
    ctx.fillRect(rnd() * W, rnd() * H, 2, 2)
  }
}

export function seeded(key: string) {
  let h = 2166136261
  for (let i = 0; i < key.length; i++) h = Math.imul(h ^ key.charCodeAt(i), 16777619)
  let a = h >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

// ── Shared silhouettes (used by the 3D lathe geometry and the 2D packshot) ──
const smoothstep = (a: number, b: number, t: number) => {
  const x = Math.min(1, Math.max(0, (t - a) / (b - a)))
  return x * x * (3 - 2 * x)
}

export const PROFILES = {
  bottle: (y: number) => {
    if (y < 0.03) return 0.4 + (y / 0.03) * 0.1
    if (y < 0.6) return 0.5 - (y > 0.1 ? Math.sin(((y - 0.1) / 0.5) * Math.PI) * 0.025 : 0)
    if (y < 0.82) return 0.5 - smoothstep(0.6, 0.82, y) * 0.34
    if (y < 0.93) return 0.16
    return 0.18
  },
  glass: (y: number) => {
    if (y < 0.55) return 0.5
    if (y < 0.72) return 0.5 - smoothstep(0.55, 0.72, y) * 0.32
    if (y < 0.93) return 0.17
    return 0.19
  },
  jar: (y: number) => {
    if (y < 0.02) return 0.45
    if (y < 0.82) return 0.5
    if (y < 0.86) return 0.44
    return 0.49
  },
  tub: (y: number) => (y < 0.9 ? 0.4 + y * 0.11 : 0.53),
}
