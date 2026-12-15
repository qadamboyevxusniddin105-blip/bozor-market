import { useMemo } from 'react'
import type { Product } from '../../types.ts'
import { getProductImage } from '../../lib/packshot.ts'

export function ProductImage({ product, className = '', bg = true }: { product: Product; className?: string; bg?: boolean }) {
  const src = useMemo(() => getProductImage(product), [product])
  return (
    <div
      className={`relative overflow-hidden ${bg ? 'bg-gradient-to-b from-white to-ink-100' : ''} ${className}`}
      style={bg ? { backgroundImage: `radial-gradient(circle at 50% 35%, ${product.pack.colors[0]}1f, transparent 65%)` } : undefined}
    >
      <img src={src} alt={product.name} className="h-full w-full object-contain" draggable={false} loading="lazy" />
    </div>
  )
}
