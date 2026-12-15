import type { Product } from '../types.ts'
import { drawBread, drawLathe, drawPanel, drawTray, drawWrapped, PROFILES, seeded, shade } from './packArt.ts'

/**
 * Renders a studio-style "packshot" of a product from its packaging spec.
 * Used when a product has no photographic image URL.
 */
const cache = new Map<string, string>()
const S = 512

export function getProductImage(p: Product): string {
  if (p.image) return p.image
  const hit = cache.get(p.id)
  if (hit) return hit
  if (typeof document === 'undefined') return ''
  const canvas = document.createElement('canvas')
  canvas.width = S
  canvas.height = S
  const ctx = canvas.getContext('2d')!
  try {
    drawPackshot(ctx, p)
  } catch (e) {
    console.warn('packshot failed', p.id, e)
  }
  const url = canvas.toDataURL('image/png')
  cache.set(p.id, url)
  return url
}

function offscreen(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  draw(c.getContext('2d')!)
  return c
}

function groundShadow(ctx: CanvasRenderingContext2D, cx: number, y: number, w: number) {
  const g = ctx.createRadialGradient(cx, y, 0, cx, y, w * 0.6)
  g.addColorStop(0, 'rgba(0,0,0,0.28)')
  g.addColorStop(1, 'rgba(0,0,0,0)')
  ctx.fillStyle = g
  ctx.save()
  ctx.translate(cx, y)
  ctx.scale(1, 0.16)
  ctx.beginPath()
  ctx.arc(0, 0, w * 0.6, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
}

function cylShade(ctx: CanvasRenderingContext2D, x: number, w: number, y: number, h: number) {
  const g = ctx.createLinearGradient(x, 0, x + w, 0)
  g.addColorStop(0, 'rgba(0,0,0,0.38)')
  g.addColorStop(0.18, 'rgba(0,0,0,0.05)')
  g.addColorStop(0.3, 'rgba(255,255,255,0.32)')
  g.addColorStop(0.38, 'rgba(255,255,255,0.05)')
  g.addColorStop(0.78, 'rgba(0,0,0,0.08)')
  g.addColorStop(1, 'rgba(0,0,0,0.45)')
  ctx.fillStyle = g
  ctx.fillRect(x, y, w, h)
}

/** Fit a w×h (metres) pack into the frame; returns pixel size. */
function fit(w: number, h: number, max = S * 0.74) {
  const k = max / Math.max(w, h)
  return [w * k, h * k] as const
}

function drawPackshot(ctx: CanvasRenderingContext2D, p: Product) {
  const { shape, size, colors } = p.pack
  const base = S * 0.88
  const cx = S / 2
  switch (shape) {
    case 'can':
    case 'tube': {
      const [w, h] = fit(size[0], size[1])
      const x = cx - w / 2
      const top = base - h
      groundShadow(ctx, cx, base, w)
      const tex = offscreen(768, 384, (c) => drawWrapped(c, 768, 384, p))
      ctx.save()
      ctx.beginPath()
      ctx.ellipse(cx, top, w / 2, w * 0.12, 0, Math.PI, 0)
      ctx.lineTo(x + w, base)
      ctx.ellipse(cx, base, w / 2, w * 0.12, 0, 0, Math.PI)
      ctx.closePath()
      ctx.clip()
      ctx.drawImage(tex, 768 / 2 - 768 / 6, 0, 768 / 3, 384, x, top - w * 0.12, w, h + w * 0.24)
      cylShade(ctx, x, w, top - w * 0.2, h + w * 0.4)
      ctx.restore()
      // lid
      const lid = ctx.createLinearGradient(x, 0, x + w, 0)
      const metal = shape === 'can'
      lid.addColorStop(0, metal ? '#8d949b' : shade(colors[0], -0.3))
      lid.addColorStop(0.4, metal ? '#eef1f4' : shade(colors[0], 0.2))
      lid.addColorStop(1, metal ? '#7b8188' : shade(colors[0], -0.35))
      ctx.fillStyle = lid
      ctx.beginPath()
      ctx.ellipse(cx, top, w / 2, w * 0.12, 0, 0, Math.PI * 2)
      ctx.fill()
      if (metal) {
        ctx.strokeStyle = 'rgba(0,0,0,0.25)'
        ctx.lineWidth = 2
        ctx.beginPath()
        ctx.ellipse(cx, top, w * 0.4, w * 0.09, 0, 0, Math.PI * 2)
        ctx.stroke()
        ctx.fillStyle = '#a7adb3'
        ctx.beginPath()
        ctx.ellipse(cx + w * 0.08, top - w * 0.01, w * 0.12, w * 0.04, 0, 0, Math.PI * 2)
        ctx.fill()
      }
      return
    }
    case 'bottle':
    case 'glass':
    case 'jar':
    case 'tub': {
      const [w, h] = fit(size[0], size[1])
      const top = base - h
      const prof = PROFILES[shape]
      groundShadow(ctx, cx, base, w)
      const tex = offscreen(768, 768, (c) => drawLathe(c, 768, 768, p))
      ctx.save()
      ctx.beginPath()
      const N = 60
      for (let i = 0; i <= N; i++) {
        const y = i / N
        const px = cx + prof(y) * w
        const py = base - y * h
        if (i === 0) ctx.moveTo(px, py)
        else ctx.lineTo(px, py)
      }
      for (let i = N; i >= 0; i--) {
        const y = i / N
        ctx.lineTo(cx - prof(y) * w, base - y * h)
      }
      ctx.closePath()
      ctx.clip()
      ctx.drawImage(tex, 768 / 2 - 768 / 6, 0, 768 / 3, 768, cx - w / 2, top, w, h)
      cylShade(ctx, cx - w / 2, w, top, h)
      ctx.restore()
      return
    }
    case 'tray': {
      const [w] = fit(size[0], size[2], S * 0.8)
      const d = w * (size[2] / size[0]) * 0.62
      groundShadow(ctx, cx, base, w)
      const tex = offscreen(512, Math.round((512 * size[2]) / size[0]), (c) =>
        drawTray(c, 512, Math.round((512 * size[2]) / size[0]), p),
      )
      const rimH = w * 0.07
      ctx.fillStyle = '#1c1c1c'
      ctx.beginPath()
      ctx.moveTo(cx - w / 2, base - rimH - d)
      ctx.lineTo(cx + w / 2, base - rimH - d)
      ctx.lineTo(cx + w / 2 - 8, base)
      ctx.lineTo(cx - w / 2 + 8, base)
      ctx.closePath()
      ctx.fill()
      ctx.drawImage(tex, cx - w / 2, base - rimH - d, w, d)
      return
    }
    case 'loaf':
    case 'sausage': {
      const [w, h] = fit(size[0], size[1] * 1.8, S * 0.8)
      const tex = offscreen(512, 256, (c) => drawBread(c, 512, 256, p))
      groundShadow(ctx, cx, base, w)
      ctx.save()
      ctx.beginPath()
      if (shape === 'loaf') ctx.roundRect(cx - w / 2, base - h, w, h, [h * 0.6, h * 0.6, h * 0.15, h * 0.15])
      else ctx.roundRect(cx - w / 2, base - h, w, h, h / 2)
      ctx.clip()
      if (p.category === 'bakery') ctx.drawImage(tex, cx - w / 2, base - h, w, h)
      else {
        const g = ctx.createLinearGradient(0, base - h, 0, base)
        g.addColorStop(0, shade(colors[0], 0.15))
        g.addColorStop(1, shade(colors[0], -0.3))
        ctx.fillStyle = g
        ctx.fillRect(cx - w / 2, base - h, w, h)
        const rnd = seeded(p.id)
        ctx.fillStyle = colors[1]
        for (let i = 0; i < 60; i++) ctx.fillRect(cx - w / 2 + rnd() * w, base - h + rnd() * h, 4, 3)
      }
      const hl = ctx.createLinearGradient(0, base - h, 0, base)
      hl.addColorStop(0, 'rgba(255,255,255,0.0)')
      hl.addColorStop(0.25, 'rgba(255,255,255,0.28)')
      hl.addColorStop(0.5, 'rgba(255,255,255,0)')
      hl.addColorStop(1, 'rgba(0,0,0,0.35)')
      ctx.fillStyle = hl
      ctx.fillRect(cx - w / 2, base - h, w, h)
      if (p.name.toLowerCase().includes('baguette')) {
        ctx.strokeStyle = shade(colors[1], 0.2)
        ctx.lineWidth = 6
        for (let i = 0; i < 5; i++) {
          const x = cx - w * 0.38 + i * w * 0.19
          ctx.beginPath()
          ctx.moveTo(x - w * 0.05, base - h * 0.35)
          ctx.lineTo(x + w * 0.05, base - h * 0.75)
          ctx.stroke()
        }
      }
      ctx.restore()
      return
    }
    case 'flatbread': {
      const w = S * 0.8
      const d = w * 0.5
      const y = base - d / 2 - 10
      groundShadow(ctx, cx, base, w)
      const rim = ctx.createRadialGradient(cx, y - 6, w * 0.25, cx, y, w * 0.5)
      rim.addColorStop(0, shade(colors[0], 0.05))
      rim.addColorStop(0.7, shade(colors[0], -0.22))
      rim.addColorStop(1, shade(colors[0], -0.4))
      ctx.fillStyle = shade(colors[0], -0.45)
      ctx.beginPath()
      ctx.ellipse(cx, y + 12, w / 2, d / 2, 0, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = rim
      ctx.beginPath()
      ctx.ellipse(cx, y, w / 2, d / 2, 0, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = colors[1]
      ctx.beginPath()
      ctx.ellipse(cx, y + 4, w * 0.3, d * 0.3, 0, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = shade(colors[2], 0.15)
      for (let ring = 0; ring < 4; ring++) {
        const n = 6 + ring * 7
        for (let i = 0; i < n; i++) {
          const a = (i / n) * Math.PI * 2
          ctx.beginPath()
          ctx.ellipse(cx + Math.cos(a) * ring * w * 0.065, y + 4 + Math.sin(a) * ring * d * 0.065, 3, 2, 0, 0, Math.PI * 2)
          ctx.fill()
        }
      }
      const rnd = seeded(p.id)
      ctx.fillStyle = '#fbf0d2'
      for (let i = 0; i < 70; i++) {
        const a = rnd() * Math.PI * 2
        const r = 0.33 + rnd() * 0.14
        ctx.fillRect(cx + Math.cos(a) * w * r, y + Math.sin(a) * d * r, 4, 2)
      }
      return
    }
    case 'round':
    case 'long':
    case 'cone':
    case 'banana':
    case 'grapes':
    case 'greens':
      drawProduce(ctx, p)
      return
    default: {
      // boxes, cartons, bars, bags, jugs, packs
      const [w, h] = fit(size[0] + size[2] * 0.35, size[1] + size[2] * 0.25)
      const fw = w * (size[0] / (size[0] + size[2] * 0.35))
      const fh = h * (size[1] / (size[1] + size[2] * 0.25))
      const dx = w - fw
      const dy = h - fh
      const x = cx - w / 2
      const y = base - fh
      groundShadow(ctx, cx + dx / 2, base, w)
      const round = shape === 'jug' || shape === 'pack' ? Math.min(fw, fh) * 0.12 : shape === 'bag' ? 10 : 3
      if (shape !== 'bag') {
        // side + top for depth
        ctx.fillStyle = shade(colors[0], -0.38)
        ctx.beginPath()
        ctx.moveTo(x + fw, y + round)
        ctx.lineTo(x + fw + dx, y - dy + round)
        ctx.lineTo(x + fw + dx, base - dy - round)
        ctx.lineTo(x + fw, base - round)
        ctx.closePath()
        ctx.fill()
        ctx.fillStyle = shade(colors[0], -0.1)
        ctx.beginPath()
        ctx.moveTo(x + round, y)
        ctx.lineTo(x + dx + round, y - dy)
        ctx.lineTo(x + fw + dx - round, y - dy)
        ctx.lineTo(x + fw - round, y)
        ctx.closePath()
        ctx.fill()
      }
      const tex = offscreen(512, Math.round((512 * fh) / fw), (c) => drawPanel(c, 0, 0, 512, Math.round((512 * fh) / fw), p))
      ctx.save()
      ctx.beginPath()
      if (shape === 'bag') {
        // pillow bag with crimped seals
        const z = 10
        ctx.moveTo(x, y + z)
        for (let i = 0; i <= 16; i++) ctx.lineTo(x + (fw * i) / 16, y + (i % 2 ? 0 : z))
        ctx.quadraticCurveTo(x + fw + 8, y + fh / 2, x + fw, base - z)
        for (let i = 16; i >= 0; i--) ctx.lineTo(x + (fw * i) / 16, base - (i % 2 ? 0 : z))
        ctx.quadraticCurveTo(x - 8, y + fh / 2, x, y + z)
      } else ctx.roundRect(x, y, fw, fh, round)
      ctx.clip()
      ctx.drawImage(tex, x, y, fw, fh)
      const g = ctx.createLinearGradient(x, 0, x + fw, 0)
      if (shape === 'bag') {
        g.addColorStop(0, 'rgba(0,0,0,0.35)')
        g.addColorStop(0.25, 'rgba(255,255,255,0.22)')
        g.addColorStop(0.45, 'rgba(255,255,255,0)')
        g.addColorStop(1, 'rgba(0,0,0,0.35)')
      } else {
        g.addColorStop(0, 'rgba(255,255,255,0.12)')
        g.addColorStop(1, 'rgba(0,0,0,0.12)')
      }
      ctx.fillStyle = g
      ctx.fillRect(x, y, fw, fh)
      ctx.restore()
      if (shape === 'jug') {
        ctx.fillStyle = shade(colors[1], -0.1)
        ctx.fillRect(x + fw * 0.62, y - fh * 0.08, fw * 0.24, fh * 0.1)
      }
    }
  }
}

function drawProduce(ctx: CanvasRenderingContext2D, p: Product) {
  const [c0, c1, c2] = p.pack.colors
  const rnd = seeded(p.id)
  const base = S * 0.86
  const cx = S / 2
  groundShadow(ctx, cx, base, S * 0.7)
  const shape = p.pack.shape
  const ball = (x: number, y: number, r: number, sx = 1, sy = 1, rot = 0) => {
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(rot)
    ctx.scale(sx, sy)
    const g = ctx.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.1, 0, 0, r)
    g.addColorStop(0, shade(c1, 0.35))
    g.addColorStop(0.45, c0)
    g.addColorStop(1, shade(c0, -0.45))
    ctx.fillStyle = g
    ctx.beginPath()
    ctx.arc(0, 0, r, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()
  }
  if (shape === 'round') {
    const big = p.pack.size[0] > 0.15
    const items = big
      ? [[0, 0, 1.5]]
      : [
          [-1.05, 0.15, 1],
          [1.05, 0.15, 1],
          [0, 0.25, 1.05],
          [-0.52, -0.62, 1],
          [0.55, -0.6, 1],
        ]
    const r = big ? S * 0.22 : S * 0.15
    const aspect = p.pack.size[1] / p.pack.size[0]
    for (const [ix, iy, k] of items) {
      const x = cx + ix * r * 1.0
      const y = base - r * 1.05 + iy * r * 1.0 - r * 0.2
      ball(x, y, r * k, 1, aspect, (rnd() - 0.5) * 0.4)
      // stem / calyx
      ctx.fillStyle = c2
      ctx.beginPath()
      ctx.ellipse(x + r * 0.05, y - r * k * aspect * 0.9, r * 0.08, r * 0.14, 0.3, 0, Math.PI * 2)
      ctx.fill()
    }
    return
  }
  if (shape === 'long' || shape === 'cone') {
    for (let i = 0; i < 4; i++) {
      const x = cx - S * 0.22 + i * S * 0.14
      const y = base - S * 0.14 - (i % 2) * S * 0.08
      const len = S * 0.34
      const rad = shape === 'long' ? S * 0.07 : S * 0.05
      ctx.save()
      ctx.translate(x, y)
      ctx.rotate(-0.5 + i * 0.25)
      const g = ctx.createLinearGradient(0, -rad, 0, rad)
      g.addColorStop(0, shade(c1, 0.3))
      g.addColorStop(0.4, c0)
      g.addColorStop(1, shade(c0, -0.5))
      ctx.fillStyle = g
      ctx.beginPath()
      if (shape === 'long') ctx.roundRect(-len / 2, -rad, len, rad * 2, rad)
      else {
        ctx.moveTo(-len / 2, -rad)
        ctx.quadraticCurveTo(0, -rad * 0.8, len / 2, 0)
        ctx.quadraticCurveTo(0, rad * 0.8, -len / 2, rad)
        ctx.closePath()
      }
      ctx.fill()
      ctx.fillStyle = c2
      ctx.fillRect(-len / 2 - (shape === 'cone' ? rad * 1.4 : rad * 0.3), -rad * 0.3, shape === 'cone' ? rad * 1.4 : rad * 0.4, rad * 0.6)
      ctx.restore()
    }
    return
  }
  if (shape === 'banana') {
    for (let i = 0; i < 5; i++) {
      ctx.save()
      ctx.translate(cx - S * 0.25, base - S * 0.32)
      ctx.rotate(-0.35 + i * 0.16)
      const g = ctx.createLinearGradient(0, -20, 0, 40)
      g.addColorStop(0, shade(c0, 0.3))
      g.addColorStop(0.5, c0)
      g.addColorStop(1, shade(c0, -0.35))
      ctx.fillStyle = g
      ctx.beginPath()
      ctx.moveTo(0, 0)
      ctx.quadraticCurveTo(S * 0.28, S * 0.2, S * 0.52, -S * 0.02)
      ctx.quadraticCurveTo(S * 0.28, S * 0.12, 0, -S * 0.05)
      ctx.closePath()
      ctx.fill()
      ctx.fillStyle = c2
      ctx.fillRect(S * 0.5, -S * 0.025, 10, 10)
      ctx.restore()
    }
    ctx.fillStyle = c1
    ctx.fillRect(cx - S * 0.3, base - S * 0.37, S * 0.07, S * 0.05)
    return
  }
  if (shape === 'grapes') {
    const r = S * 0.05
    for (let row = 0; row < 7; row++) {
      const n = Math.max(1, 6 - Math.floor(row * 0.8))
      for (let i = 0; i < n; i++) {
        const x = cx + (i - (n - 1) / 2) * r * 1.7 + (rnd() - 0.5) * 6
        const y = S * 0.22 + row * r * 1.55
        ball(x, y, r, 1, 1.15)
      }
    }
    ctx.strokeStyle = c2
    ctx.lineWidth = 6
    ctx.beginPath()
    ctx.moveTo(cx, S * 0.2)
    ctx.lineTo(cx + 10, S * 0.1)
    ctx.stroke()
    return
  }
  // greens bunch
  for (let i = 0; i < 11; i++) {
    ctx.save()
    ctx.translate(cx, base - S * 0.12)
    ctx.rotate(-0.7 + (i / 10) * 1.4)
    const g = ctx.createLinearGradient(0, 0, 0, -S * 0.6)
    g.addColorStop(0, c2)
    g.addColorStop(1, i % 2 ? c0 : c1)
    ctx.strokeStyle = g
    ctx.lineWidth = 5
    ctx.beginPath()
    ctx.moveTo(0, 0)
    ctx.lineTo(0, -S * 0.55)
    ctx.stroke()
    ctx.lineWidth = 2
    for (let k = 0; k < 9; k++) {
      const yy = -S * 0.2 - k * S * 0.04
      ctx.beginPath()
      ctx.moveTo(0, yy)
      ctx.lineTo(-18, yy - 16)
      ctx.moveTo(0, yy)
      ctx.lineTo(18, yy - 16)
      ctx.stroke()
    }
    ctx.restore()
  }
  ctx.fillStyle = '#d8c79a'
  ctx.fillRect(cx - 14, base - S * 0.16, 28, 16)
}
