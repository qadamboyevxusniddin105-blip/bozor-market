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
export function drawPanel(ctx: Ctx, x: number, y: number, w: number, h: number, p: Product, opts: { bg?: boolean; hero?: boolean } = {}) {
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

  // product illustration on tall panels (boxes, bags, cartons, bottle labels)
  const heroR = Math.min(w * 0.3, h * 0.15)
  if (h > w * 0.85 && heroR > 6 && opts.hero !== false) drawHero(ctx, cx, y + h * 0.7, heroR, p)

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
  let capFrom = 0.92
  if (shape === 'glass') {
    labelTop = 0.5
    labelBottom = 0.15
    capFrom = 0.93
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

  // headspace above the liquid: clear plastic / glass with a meniscus line
  const fill = LATHE_BANDS[shape]?.[2]
  if (fill !== undefined) {
    const top = vToY(capFrom)
    const fy = vToY(fill)
    const clear = ctx.createLinearGradient(0, top, 0, fy)
    clear.addColorStop(0, shape === 'glass' ? '#cfe0d6' : '#e6eef1')
    clear.addColorStop(1, shape === 'glass' ? '#b7cfc2' : '#d2dde2')
    ctx.fillStyle = clear
    ctx.fillRect(0, top, W, fy - top)
    ctx.fillStyle = 'rgba(255,255,255,0.55)'
    ctx.fillRect(0, fy - 2, W, 2)
    ctx.fillStyle = 'rgba(0,0,0,0.18)'
    ctx.fillRect(0, fy, W, 2)
  }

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

/** Lathe texture bands (v, 0 = bottom): label bottom, label top, liquid fill line, cap start. */
export const LATHE_BANDS: Partial<Record<string, [number, number, number, number]>> = {
  bottle: [0.33, 0.6, 0.8, 0.92],
  glass: [0.15, 0.5, 0.82, 0.93],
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
    // petaloid base
    if (y < 0.04) return 0.4 + smoothstep(0, 0.04, y) * 0.1
    // two grip grooves below the label
    if (y < 0.6) return 0.5 - 0.035 * Math.exp(-Math.pow((y - 0.12) / 0.012, 2)) - 0.035 * Math.exp(-Math.pow((y - 0.24) / 0.012, 2))
    // shoulder
    if (y < 0.84) return 0.5 - smoothstep(0.6, 0.84, y) * 0.34
    if (y < 0.88) return 0.16
    // support ring
    if (y < 0.9) return y < 0.882 || y > 0.898 ? 0.18 : 0.22
    if (y < 0.92) return 0.16
    // cap
    return y > 0.995 ? 0.175 : 0.19
  },
  glass: (y: number) => {
    if (y < 0.02) return 0.46 + y * 2
    if (y < 0.55) return 0.5
    if (y < 0.76) return 0.5 - smoothstep(0.55, 0.76, y) * 0.32
    if (y < 0.9) return 0.18 - (y - 0.76) * 0.08
    if (y < 0.92) return 0.2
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

/* ───────────── "hero" illustration printed on the pack ───────────── */

function ball(ctx: Ctx, x: number, y: number, r: number, col: string, gloss = 0.55) {
  const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.08, x, y, r)
  g.addColorStop(0, shade(col, 0.45))
  g.addColorStop(0.55, col)
  g.addColorStop(1, shade(col, -0.45))
  ctx.fillStyle = g
  ctx.beginPath()
  ctx.arc(x, y, r, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = `rgba(255,255,255,${gloss})`
  ctx.beginPath()
  ctx.ellipse(x - r * 0.38, y - r * 0.42, r * 0.22, r * 0.12, -0.6, 0, Math.PI * 2)
  ctx.fill()
}

function leaf(ctx: Ctx, x: number, y: number, len: number, angle: number, col = '#3f8f2a') {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(angle)
  const g = ctx.createLinearGradient(0, -len * 0.3, 0, len * 0.3)
  g.addColorStop(0, shade(col, 0.25))
  g.addColorStop(1, shade(col, -0.3))
  ctx.fillStyle = g
  ctx.beginPath()
  ctx.moveTo(0, 0)
  ctx.quadraticCurveTo(len * 0.5, -len * 0.38, len, 0)
  ctx.quadraticCurveTo(len * 0.5, len * 0.38, 0, 0)
  ctx.fill()
  ctx.strokeStyle = shade(col, 0.35)
  ctx.lineWidth = Math.max(0.6, len * 0.03)
  ctx.beginPath()
  ctx.moveTo(len * 0.05, 0)
  ctx.lineTo(len * 0.9, 0)
  ctx.stroke()
  ctx.restore()
}

function fruitFor(name: string): { col: string; leaf?: boolean; small?: boolean; seg?: boolean } | null {
  if (/orange|mirinda|fanta/.test(name)) return { col: '#f7861c', leaf: true, seg: true }
  if (/apple/.test(name)) return { col: '#c8202f', leaf: true }
  if (/cherry/.test(name)) return { col: '#9a0c1c', small: true }
  if (/peach|apricot/.test(name)) return { col: '#f59a3a', leaf: true }
  if (/pomegranate/.test(name)) return { col: '#a3122a', small: false }
  if (/lemon|sprite|7up/.test(name)) return { col: '#f2d82a', leaf: true, seg: true }
  if (/strawberry/.test(name)) return { col: '#d81e3a', small: true }
  if (/multifruit/.test(name)) return { col: '#f7861c', leaf: true }
  return null
}

function chip(ctx: Ctx, x: number, y: number, r: number, a: number, col: string, rnd: () => number) {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(a)
  ctx.beginPath()
  const n = 9
  for (let i = 0; i <= n; i++) {
    const t = (i / n) * Math.PI * 2
    const rr = r * (0.82 + rnd() * 0.22)
    const px = Math.cos(t) * rr
    const py = Math.sin(t) * rr * 0.72
    if (i === 0) ctx.moveTo(px, py)
    else ctx.lineTo(px, py)
  }
  ctx.closePath()
  const g = ctx.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.1, 0, 0, r)
  g.addColorStop(0, shade(col, 0.35))
  g.addColorStop(1, shade(col, -0.25))
  ctx.fillStyle = g
  ctx.fill()
  ctx.strokeStyle = shade(col, -0.35)
  ctx.lineWidth = Math.max(0.5, r * 0.05)
  ctx.stroke()
  ctx.fillStyle = shade(col, -0.3)
  for (let i = 0; i < 5; i++) ctx.fillRect((rnd() - 0.5) * r, (rnd() - 0.5) * r * 0.6, r * 0.07, r * 0.07)
  ctx.restore()
}

/** A small product illustration so packs read like real printed packaging. */
export function drawHero(ctx: Ctx, cx: number, cy: number, r: number, p: Product) {
  const name = `${p.name} ${p.pack.sub ?? ''}`.toLowerCase()
  const rnd = seeded(p.id + 'hero')
  ctx.save()
  // soft shadow plate
  ctx.fillStyle = 'rgba(0,0,0,0.12)'
  ctx.beginPath()
  ctx.ellipse(cx, cy + r * 0.82, r * 1.05, r * 0.16, 0, 0, Math.PI * 2)
  ctx.fill()

  const fruit = fruitFor(name)
  if (p.category === 'snacks' || /popcorn|croutons/.test(name)) {
    if (/peanut/.test(name)) {
      for (let i = 0; i < 9; i++) {
        const a = rnd() * Math.PI * 2
        const d = rnd() * r * 0.6
        ctx.save()
        ctx.translate(cx + Math.cos(a) * d, cy + Math.sin(a) * d * 0.6)
        ctx.rotate(rnd() * 3)
        ball(ctx, -r * 0.1, 0, r * 0.19, '#c88a4a', 0.3)
        ball(ctx, r * 0.1, 0, r * 0.19, '#c88a4a', 0.3)
        ctx.restore()
      }
    } else if (/seed/.test(name)) {
      for (let i = 0; i < 26; i++) {
        ctx.save()
        ctx.translate(cx + (rnd() - 0.5) * r * 1.6, cy + (rnd() - 0.5) * r)
        ctx.rotate(rnd() * 6)
        ctx.fillStyle = '#1e1e1e'
        ctx.beginPath()
        ctx.ellipse(0, 0, r * 0.16, r * 0.07, 0, 0, Math.PI * 2)
        ctx.fill()
        ctx.strokeStyle = '#d9d2c0'
        ctx.lineWidth = Math.max(0.5, r * 0.025)
        ctx.stroke()
        ctx.restore()
      }
    } else if (/popcorn/.test(name)) {
      for (let i = 0; i < 14; i++) {
        const x = cx + (rnd() - 0.5) * r * 1.6
        const y = cy + (rnd() - 0.5) * r
        for (let k = 0; k < 4; k++) ball(ctx, x + (rnd() - 0.5) * r * 0.2, y + (rnd() - 0.5) * r * 0.2, r * 0.13, '#fbf3dc', 0.2)
      }
    } else if (/croutons/.test(name)) {
      for (let i = 0; i < 10; i++) {
        ctx.save()
        ctx.translate(cx + (rnd() - 0.5) * r * 1.5, cy + (rnd() - 0.5) * r * 0.8)
        ctx.rotate(rnd() * 2)
        ctx.fillStyle = '#7a4a22'
        ctx.fillRect(-r * 0.18, -r * 0.18, r * 0.36, r * 0.36)
        ctx.fillStyle = '#b98050'
        ctx.fillRect(-r * 0.12, -r * 0.12, r * 0.24, r * 0.24)
        ctx.restore()
      }
    } else if (/cheetos/.test(name)) {
      for (let i = 0; i < 9; i++) {
        ctx.save()
        ctx.translate(cx + (rnd() - 0.5) * r * 1.5, cy + (rnd() - 0.5) * r * 0.8)
        ctx.rotate(rnd() * 3)
        ctx.strokeStyle = '#f27a0c'
        ctx.lineCap = 'round'
        ctx.lineWidth = r * 0.18
        ctx.beginPath()
        ctx.moveTo(-r * 0.3, 0)
        ctx.bezierCurveTo(-r * 0.1, -r * 0.2, r * 0.1, r * 0.2, r * 0.3, 0)
        ctx.stroke()
        ctx.restore()
      }
    } else {
      const col = /nacho|doritos/.test(name) ? '#f0a020' : /sour|onion/.test(name) ? '#f2d27a' : '#f0c04a'
      for (let i = 0; i < 7; i++) chip(ctx, cx + (rnd() - 0.5) * r * 1.3, cy + (rnd() - 0.5) * r * 0.7, r * 0.42, rnd() * 3, col, rnd)
    }
  } else if (fruit && (p.category === 'juices' || p.category === 'dairy' || p.category === 'drinks')) {
    if (fruit.small) {
      for (let i = 0; i < 4; i++) ball(ctx, cx + (i - 1.5) * r * 0.42, cy + (i % 2) * r * 0.15, r * 0.3, fruit.col)
      leaf(ctx, cx - r * 0.2, cy - r * 0.45, r * 0.6, -0.5)
    } else {
      ball(ctx, cx + r * 0.3, cy - r * 0.05, r * 0.62, fruit.col)
      if (fruit.seg) {
        // a cut half
        ctx.fillStyle = shade(fruit.col, 0.25)
        ctx.beginPath()
        ctx.arc(cx - r * 0.45, cy + r * 0.25, r * 0.42, 0, Math.PI * 2)
        ctx.fill()
        ctx.strokeStyle = shade(fruit.col, 0.6)
        ctx.lineWidth = Math.max(0.6, r * 0.04)
        for (let k = 0; k < 8; k++) {
          const a = (k / 8) * Math.PI * 2
          ctx.beginPath()
          ctx.moveTo(cx - r * 0.45, cy + r * 0.25)
          ctx.lineTo(cx - r * 0.45 + Math.cos(a) * r * 0.36, cy + r * 0.25 + Math.sin(a) * r * 0.36)
          ctx.stroke()
        }
        ctx.beginPath()
        ctx.arc(cx - r * 0.45, cy + r * 0.25, r * 0.38, 0, Math.PI * 2)
        ctx.stroke()
      } else {
        ball(ctx, cx - r * 0.42, cy + r * 0.2, r * 0.45, shade(fruit.col, -0.05))
      }
      if (fruit.leaf) leaf(ctx, cx + r * 0.35, cy - r * 0.62, r * 0.6, -0.7)
    }
  } else if (p.category === 'dairy') {
    if (/cheese|gouda/.test(name)) {
      ctx.fillStyle = '#f4c542'
      ctx.beginPath()
      ctx.moveTo(cx - r, cy + r * 0.5)
      ctx.lineTo(cx + r, cy + r * 0.5)
      ctx.lineTo(cx + r * 0.6, cy - r * 0.5)
      ctx.closePath()
      ctx.fill()
    } else if (/butter/.test(name)) {
      ctx.fillStyle = '#f7e08a'
      ctx.fillRect(cx - r * 0.8, cy - r * 0.2, r * 1.6, r * 0.7)
      ctx.fillStyle = '#fff3c0'
      ctx.fillRect(cx - r * 0.8, cy - r * 0.35, r * 1.6, r * 0.18)
    } else if (/egg/.test(name)) {
      for (let i = 0; i < 3; i++) {
        const g = ctx.createRadialGradient(cx + (i - 1) * r * 0.6 - r * 0.1, cy - r * 0.15, r * 0.05, cx + (i - 1) * r * 0.6, cy, r * 0.42)
        g.addColorStop(0, '#fff4e4')
        g.addColorStop(1, '#d8a878')
        ctx.fillStyle = g
        ctx.beginPath()
        ctx.ellipse(cx + (i - 1) * r * 0.6, cy + (i === 1 ? -r * 0.1 : 0), r * 0.32, r * 0.42, 0, 0, Math.PI * 2)
        ctx.fill()
      }
    } else {
      // milk splash
      ctx.fillStyle = '#ffffff'
      ctx.beginPath()
      ctx.moveTo(cx - r * 1.1, cy + r * 0.4)
      for (let i = 0; i <= 8; i++) {
        const x = cx - r * 1.1 + (i / 8) * r * 2.2
        const crest = i % 2 ? -r * (0.5 + rnd() * 0.5) : -r * 0.1
        ctx.quadraticCurveTo(x - r * 0.12, cy + crest, x, cy + (i % 2 ? crest * 0.6 : 0))
      }
      ctx.lineTo(cx + r * 1.1, cy + r * 0.6)
      ctx.lineTo(cx - r * 1.1, cy + r * 0.6)
      ctx.closePath()
      ctx.shadowColor = 'rgba(0,0,0,0.25)'
      ctx.shadowBlur = r * 0.15
      ctx.fill()
      ctx.shadowBlur = 0
      for (let i = 0; i < 5; i++) {
        ctx.beginPath()
        ctx.arc(cx + (rnd() - 0.5) * r * 1.8, cy - r * (0.7 + rnd() * 0.4), r * (0.05 + rnd() * 0.07), 0, Math.PI * 2)
        ctx.fill()
      }
    }
  } else if (p.category === 'sweets') {
    if (/oreo|cookie|choco pie/.test(name)) {
      for (let i = 0; i < 3; i++) {
        const x = cx + (i - 1) * r * 0.55
        ball(ctx, x, cy, r * 0.42, /oreo/.test(name) ? '#2a1e1a' : '#8a5a2a', 0.15)
        if (/oreo/.test(name)) {
          ctx.fillStyle = '#f4f1ea'
          ctx.fillRect(x - r * 0.42, cy - r * 0.04, r * 0.84, r * 0.08)
        }
      }
    } else if (/haribo|bears/.test(name)) {
      const cols = ['#e8261c', '#ffcc00', '#2fa84a', '#f7861c', '#ffffff']
      for (let i = 0; i < 7; i++) {
        const x = cx + (rnd() - 0.5) * r * 1.6
        const y = cy + (rnd() - 0.5) * r * 0.8
        const c = cols[i % cols.length]
        ball(ctx, x, y, r * 0.2, c, 0.5)
        ball(ctx, x, y - r * 0.22, r * 0.14, c, 0.5)
      }
    } else if (/sugar|halva|navat/.test(name)) {
      for (let i = 0; i < 9; i++) {
        ctx.fillStyle = `rgba(255,255,255,${0.7 + rnd() * 0.3})`
        ctx.save()
        ctx.translate(cx + (rnd() - 0.5) * r * 1.6, cy + (rnd() - 0.5) * r * 0.8)
        ctx.rotate(rnd() * 3)
        ctx.fillRect(-r * 0.2, -r * 0.16, r * 0.4, r * 0.32)
        ctx.restore()
      }
    } else if (/ferrero|hazelnut/.test(name)) {
      for (let i = 0; i < 3; i++) ball(ctx, cx + (i - 1) * r * 0.6, cy, r * 0.36, /ferrero/.test(name) ? '#c9a23a' : '#8a5a2a', 0.6)
    } else {
      // chocolate pieces
      for (let i = 0; i < 4; i++) {
        ctx.save()
        ctx.translate(cx + (i - 1.5) * r * 0.5, cy + (i % 2 ? r * 0.12 : -r * 0.1))
        ctx.rotate((rnd() - 0.5) * 0.6)
        ctx.fillStyle = '#4a2814'
        ctx.fillRect(-r * 0.26, -r * 0.26, r * 0.52, r * 0.52)
        ctx.fillStyle = '#6b3c1e'
        ctx.fillRect(-r * 0.2, -r * 0.2, r * 0.4, r * 0.4)
        ctx.fillStyle = 'rgba(255,255,255,0.18)'
        ctx.fillRect(-r * 0.2, -r * 0.2, r * 0.4, r * 0.08)
        ctx.restore()
      }
    }
  } else if (p.category === 'grocery') {
    if (/rice|buckwheat|chickpea|noxat/.test(name)) {
      const col = /buckwheat/.test(name) ? '#8a5a32' : /chickpea|noxat/.test(name) ? '#e0b878' : '#f8f3e4'
      for (let i = 0; i < 70; i++) {
        const a = rnd() * Math.PI
        const d = Math.sqrt(rnd())
        ctx.save()
        ctx.translate(cx + Math.cos(a) * d * r * 1.05, cy + r * 0.45 - Math.sin(a) * d * r * 0.85)
        ctx.rotate(rnd() * 3)
        ctx.fillStyle = shade(col, (rnd() - 0.5) * 0.2)
        ctx.beginPath()
        if (/chickpea|noxat|buckwheat/.test(name)) ctx.arc(0, 0, r * 0.1, 0, Math.PI * 2)
        else ctx.ellipse(0, 0, r * 0.13, r * 0.045, 0, 0, Math.PI * 2)
        ctx.fill()
        ctx.restore()
      }
    } else if (/spaghetti|penne|pasta/.test(name)) {
      ctx.strokeStyle = '#f2c95a'
      ctx.lineCap = 'round'
      ctx.lineWidth = r * (/penne/.test(name) ? 0.2 : 0.06)
      for (let i = 0; i < (/penne/.test(name) ? 7 : 14); i++) {
        const x = cx + (rnd() - 0.5) * r * 1.4
        const y = cy + (rnd() - 0.5) * r * 0.8
        const a = /penne/.test(name) ? rnd() * 3 : -0.5 + rnd() * 0.2
        const l = /penne/.test(name) ? r * 0.2 : r * 0.9
        ctx.beginPath()
        ctx.moveTo(x - Math.cos(a) * l, y - Math.sin(a) * l)
        ctx.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l)
        ctx.stroke()
      }
    } else if (/tea/.test(name)) {
      ctx.fillStyle = '#ffffff'
      ctx.beginPath()
      ctx.ellipse(cx, cy - r * 0.1, r * 0.7, r * 0.18, 0, 0, Math.PI * 2)
      ctx.moveTo(cx - r * 0.7, cy - r * 0.1)
      ctx.quadraticCurveTo(cx - r * 0.6, cy + r * 0.7, cx, cy + r * 0.7)
      ctx.quadraticCurveTo(cx + r * 0.6, cy + r * 0.7, cx + r * 0.7, cy - r * 0.1)
      ctx.fill()
      ctx.fillStyle = /green/.test(name) ? '#a8b84a' : '#8a3a12'
      ctx.beginPath()
      ctx.ellipse(cx, cy - r * 0.1, r * 0.6, r * 0.13, 0, 0, Math.PI * 2)
      ctx.fill()
      leaf(ctx, cx + r * 0.5, cy - r * 0.45, r * 0.55, -0.4)
    } else if (/coffee|nescaf/.test(name)) {
      for (let i = 0; i < 7; i++) {
        ctx.save()
        ctx.translate(cx + (rnd() - 0.5) * r * 1.4, cy + (rnd() - 0.5) * r * 0.7)
        ctx.rotate(rnd() * 3)
        ball(ctx, 0, 0, r * 0.22, '#5a2e14', 0.35)
        ctx.strokeStyle = '#2a140a'
        ctx.lineWidth = r * 0.04
        ctx.beginPath()
        ctx.moveTo(0, -r * 0.18)
        ctx.quadraticCurveTo(r * 0.06, 0, 0, r * 0.18)
        ctx.stroke()
        ctx.restore()
      }
    } else if (/oil/.test(name)) {
      ctx.fillStyle = '#f2c230'
      ctx.beginPath()
      ctx.moveTo(cx, cy - r * 0.8)
      ctx.bezierCurveTo(cx + r * 0.6, cy, cx + r * 0.5, cy + r * 0.6, cx, cy + r * 0.6)
      ctx.bezierCurveTo(cx - r * 0.5, cy + r * 0.6, cx - r * 0.6, cy, cx, cy - r * 0.8)
      ctx.fill()
      ball(ctx, cx + r * 0.6, cy + r * 0.3, r * 0.22, /cotton/.test(name) ? '#f4f1ea' : '#2a2a2a', 0.3)
    } else if (/tomato|ketchup/.test(name)) {
      ball(ctx, cx, cy, r * 0.62, '#d8261c')
      leaf(ctx, cx - r * 0.1, cy - r * 0.55, r * 0.5, -0.3, '#2f7a1f')
    } else {
      // white mound (flour, salt, mayo)
      const g = ctx.createRadialGradient(cx - r * 0.2, cy - r * 0.2, r * 0.1, cx, cy, r)
      g.addColorStop(0, '#ffffff')
      g.addColorStop(1, '#d9d4c8')
      ctx.fillStyle = g
      ctx.beginPath()
      ctx.moveTo(cx - r, cy + r * 0.5)
      ctx.quadraticCurveTo(cx, cy - r * 0.9, cx + r, cy + r * 0.5)
      ctx.fill()
    }
  } else if (p.category === 'household') {
    for (let i = 0; i < 8; i++) {
      const x = cx + (rnd() - 0.5) * r * 1.6
      const y = cy + (rnd() - 0.5) * r
      const rr = r * (0.12 + rnd() * 0.25)
      const g = ctx.createRadialGradient(x - rr * 0.3, y - rr * 0.3, rr * 0.1, x, y, rr)
      g.addColorStop(0, 'rgba(255,255,255,0.95)')
      g.addColorStop(0.7, 'rgba(220,240,255,0.35)')
      g.addColorStop(1, 'rgba(255,255,255,0.8)')
      ctx.fillStyle = g
      ctx.beginPath()
      ctx.arc(x, y, rr, 0, Math.PI * 2)
      ctx.fill()
    }
  } else if (p.category === 'water' || p.category === 'drinks') {
    // fizz
    for (let i = 0; i < 16; i++) {
      ctx.strokeStyle = 'rgba(255,255,255,0.75)'
      ctx.lineWidth = Math.max(0.6, r * 0.03)
      ctx.beginPath()
      ctx.arc(cx + (rnd() - 0.5) * r * 1.8, cy + (rnd() - 0.5) * r, r * (0.04 + rnd() * 0.08), 0, Math.PI * 2)
      ctx.stroke()
    }
  } else if (p.category === 'bakery') {
    for (let i = 0; i < 2; i++) {
      ctx.save()
      ctx.translate(cx + (i - 0.5) * r * 0.9, cy)
      ctx.rotate(-0.3 + i * 0.6)
      const g = ctx.createLinearGradient(0, -r * 0.3, 0, r * 0.3)
      g.addColorStop(0, '#e8a54a')
      g.addColorStop(1, '#9a5a1e')
      ctx.fillStyle = g
      ctx.beginPath()
      ctx.ellipse(0, 0, r * 0.55, r * 0.28, 0, 0, Math.PI * 2)
      ctx.fill()
      ctx.restore()
    }
  }
  ctx.restore()
}
