import { useEffect, useRef, useState } from 'react'
import { Map as MapIcon, Minimize2 } from 'lucide-react'
import { STORE, freeSpot, type Layout } from '../../three/layout.ts'
import { player, useUI } from '../../store/ui.ts'

const PAD = 6

/** Live top-down floor plan. Click anywhere on it to walk there. */
export function MiniMap({ layout, compact }: { layout: Layout; compact: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const [open, setOpen] = useState(!compact)
  const W = compact ? 168 : 216
  const H = Math.round((W * (STORE.maxZ - STORE.minZ)) / (STORE.maxX - STORE.minX))
  const sx = (W - PAD * 2) / (STORE.maxX - STORE.minX)
  const sz = (H - PAD * 2) / (STORE.maxZ - STORE.minZ)
  const toPx = (x: number, z: number) => [PAD + (x - STORE.minX) * sx, PAD + (z - STORE.minZ) * sz] as const

  useEffect(() => {
    if (!open) return
    const c = ref.current!
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    c.width = W * dpr
    c.height = H * dpr
    const ctx = c.getContext('2d')!
    ctx.scale(dpr, dpr)
    let raf = 0
    const draw = () => {
      ctx.clearRect(0, 0, W, H)
      ctx.fillStyle = 'rgba(255,255,255,0.06)'
      ctx.fillRect(PAD, PAD, W - PAD * 2, H - PAD * 2)
      for (const zn of layout.zones) {
        const [x0, z0] = toPx(zn.box.minX, zn.box.minZ)
        const [x1, z1] = toPx(zn.box.maxX, zn.box.maxZ)
        ctx.fillStyle = zn.color + '30'
        ctx.fillRect(x0, z0, x1 - x0, z1 - z0)
      }
      ctx.fillStyle = 'rgba(255,255,255,0.55)'
      for (const f of layout.fixtures) {
        const [x0, z0] = toPx(f.minX, f.minZ)
        const [x1, z1] = toPx(f.maxX, f.maxZ)
        ctx.fillRect(x0, z0, Math.max(1, x1 - x0), Math.max(1, z1 - z0))
      }
      ctx.strokeStyle = 'rgba(255,255,255,0.35)'
      ctx.lineWidth = 1
      ctx.strokeRect(PAD, PAD, W - PAD * 2, H - PAD * 2)
      // entrance
      const [ex0, ez] = toPx(11, STORE.maxZ)
      const [ex1] = toPx(15, STORE.maxZ)
      ctx.fillStyle = '#ffd23f'
      ctx.fillRect(ex0, ez - 1.5, ex1 - ex0, 3)
      // player
      const [px, pz] = toPx(player.x, player.z)
      ctx.save()
      ctx.translate(px, pz)
      ctx.rotate(-player.yaw)
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 22)
      g.addColorStop(0, 'rgba(56,226,143,0.45)')
      g.addColorStop(1, 'rgba(56,226,143,0)')
      ctx.fillStyle = g
      ctx.beginPath()
      ctx.moveTo(0, 0)
      ctx.arc(0, 0, 22, -Math.PI / 2 - 0.55, -Math.PI / 2 + 0.55)
      ctx.closePath()
      ctx.fill()
      ctx.fillStyle = '#38e28f'
      ctx.strokeStyle = '#07211a'
      ctx.lineWidth = 1.5
      ctx.beginPath()
      ctx.moveTo(0, -6)
      ctx.lineTo(4.5, 4.5)
      ctx.lineTo(0, 2.5)
      ctx.lineTo(-4.5, 4.5)
      ctx.closePath()
      ctx.fill()
      ctx.stroke()
      ctx.restore()
      raf = requestAnimationFrame(draw)
    }
    draw()
    return () => cancelAnimationFrame(raf)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [layout, open, W, H])

  const onClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    const x = STORE.minX + (e.clientX - r.left - PAD) / sx
    const z = STORE.minZ + (e.clientY - r.top - PAD) / sz
    const [fx, fz] = freeSpot(layout, x, z)
    useUI.getState().requestTeleport({ x: fx, z: fz, yaw: player.yaw, pitch: 0 })
  }

  if (!open)
    return (
      <button onClick={() => setOpen(true)} className="glass pointer-events-auto grid h-11 w-11 place-items-center rounded-2xl text-white" aria-label="Show store map">
        <MapIcon size={19} />
      </button>
    )
  return (
    <div className="glass pointer-events-auto relative rounded-2xl p-1.5 shadow-2xl" data-testid="minimap">
      <canvas ref={ref} style={{ width: W, height: H }} onClick={onClick} className="cursor-crosshair rounded-xl" title="Click to walk there" />
      <button onClick={() => setOpen(false)} className="absolute right-2.5 top-2.5 grid h-6 w-6 place-items-center rounded-md bg-black/40 text-white/80 hover:text-white" aria-label="Hide map">
        <Minimize2 size={12} />
      </button>
    </div>
  )
}
