import { useId } from 'react'
import { cn } from '@/lib/utils'

// Rays fanned behind the sun, upper half only
const RAYS = Array.from({ length: 11 }, (_, i) => (Math.PI * (i + 1)) / 12)
// Fluting on each column
const FLUTES = [8, 16, 24]

function Column({ x }: { x: number }) {
  return (
    <g>
      <rect x={x - 6} y={196} width={44} height={10} rx={2} fill="#fbfbf7" />
      <rect x={x} y={206} width={32} height={276} fill="#fbfbf7" />
      {FLUTES.map((f) => (
        <path key={f} d={`M${x + f} 212V476`} stroke="#d9dcd2" strokeWidth={1.5} />
      ))}
      <rect x={x - 6} y={480} width={44} height={20} rx={2} fill="#fbfbf7" />
    </g>
  )
}

/**
 * The landing illustration: a classical arch opening onto a sun rising over a green field, with a
 * path leading toward it. Pure SVG in the site's palette, so it costs no image download.
 */
export function ArchScene({ className }: { className?: string }) {
  const id = useId()
  const arch = 'M0 500V200A200 200 0 0 1 400 200V500Z'
  return (
    <svg
      viewBox="0 0 400 500"
      role="img"
      aria-label="A classical arch opening onto a sun rising over a green field, with a path leading toward it"
      className={cn('block h-auto w-full', className)}
    >
      <defs>
        <clipPath id={`${id}a`}>
          <path d={arch} />
        </clipPath>
        <linearGradient id={`${id}s`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#e3eee8" />
          <stop offset="0.72" stopColor="#fdf3da" />
        </linearGradient>
        <radialGradient id={`${id}h`}>
          <stop offset="0.45" stopColor="#f5b21a" stopOpacity="0.35" />
          <stop offset="1" stopColor="#f5b21a" stopOpacity="0" />
        </radialGradient>
      </defs>

      <g clipPath={`url(#${id}a)`}>
        <rect width="400" height="500" fill={`url(#${id}s)`} />
        <circle cx="200" cy="352" r="170" fill={`url(#${id}h)`} />
        <g stroke="#f5b21a" strokeWidth="2" strokeLinecap="round" opacity="0.55">
          {RAYS.map((a) => (
            <path key={a} d={`M${200 + Math.cos(a) * 104} ${352 - Math.sin(a) * 104}L${200 + Math.cos(a) * 150} ${352 - Math.sin(a) * 150}`} />
          ))}
        </g>
        <circle className="arch-sun" cx="200" cy="352" r="84" fill="#f5b21a" />
        {/* Field, horizon and the path toward the sun */}
        <rect y="352" width="400" height="148" fill="#00573f" />
        <path d="M188 352h24l70 148H118Z" fill="#f1f5f0" />
        <path d="M200 352V500" stroke="#d9dcd2" strokeWidth="2" strokeDasharray="10 12" />
        <rect y="349" width="400" height="5" fill="#8b1335" />
        <Column x={34} />
        <Column x={334} />
      </g>

      {/* The arch frame: ivory band with a maroon inner line */}
      <path d={arch} fill="none" stroke="#fbfbf7" strokeWidth="16" />
      <path d="M10 500V200A190 190 0 0 1 390 200V500" fill="none" stroke="#8b1335" strokeWidth="1.5" />
    </svg>
  )
}
