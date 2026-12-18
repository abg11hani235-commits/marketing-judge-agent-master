import { useId } from 'react'
import { cn } from '@/lib/utils'

type ContourLinesProps = {
  /** Number of concentric contour rings. */
  lines?: number
  /** Moves the focal centre so two backdrops never look identical. */
  seed?: number
  /** Renders a single Royal Indigo ring as the focal contour. */
  accent?: boolean
  /** Adds the soft Royal Indigo radial glow behind the grid. */
  glow?: boolean
  strokeWidth?: number
  /** Stroke colour comes from `currentColor`, so set it with a text colour utility, e.g. `text-white/10`. */
  className?: string
}

const WIDTH = 800
const HEIGHT = 400

/**
 * Signature surface backdrop: an ultra-fine geometric grid, concentric contour rings and an Indigo radial glow.
 * Absolutely positioned: drop it inside any `relative overflow-hidden` surface.
 */
export function ContourLines({
  lines = 10,
  seed = 0,
  accent = false,
  glow = true,
  strokeWidth = 1,
  className,
}: ContourLinesProps) {
  const uid = useId().replace(/:/g, '')
  const cx = WIDTH * (0.74 + 0.14 * Math.sin(seed))
  const cy = HEIGHT * (0.2 + 0.18 * Math.cos(seed * 1.3))
  const accentIndex = Math.max(Math.round(lines * 0.45), 1)

  return (
    <>
      {glow && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background: `radial-gradient(60% 90% at ${(cx / WIDTH) * 100}% ${(cy / HEIGHT) * 100}%, rgb(79 70 229 / 0.5), transparent 70%), radial-gradient(40% 60% at 4% 108%, rgb(79 70 229 / 0.2), transparent 70%)`,
          }}
        />
      )}
      <svg
        aria-hidden="true"
        focusable="false"
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        preserveAspectRatio="xMidYMid slice"
        className={cn('pointer-events-none absolute inset-0 size-full text-white/10', className)}
      >
        <defs>
          <pattern id={`${uid}-grid`} width="32" height="32" patternUnits="userSpaceOnUse">
            <path d="M32 0H0V32" fill="none" stroke="currentColor" strokeWidth="0.6" />
          </pattern>
          <radialGradient id={`${uid}-fade`} cx={cx} cy={cy} r={WIDTH * 0.75} gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor="#fff" />
            <stop offset="1" stopColor="#fff" stopOpacity="0.15" />
          </radialGradient>
          <mask id={`${uid}-mask`}>
            <rect width={WIDTH} height={HEIGHT} fill={`url(#${uid}-fade)`} />
          </mask>
        </defs>

        <rect width={WIDTH} height={HEIGHT} fill={`url(#${uid}-grid)`} mask={`url(#${uid}-mask)`} />

        <g fill="none" stroke="currentColor" strokeWidth={strokeWidth} mask={`url(#${uid}-mask)`}>
          {Array.from({ length: lines }, (_, i) => (
            <circle
              key={i}
              cx={cx}
              cy={cy}
              r={46 + i * 44}
              vectorEffect="non-scaling-stroke"
              {...(accent && i === accentIndex
                ? { stroke: 'var(--ai-glow)', strokeOpacity: 0.85, strokeWidth: strokeWidth * 1.4 }
                : {})}
            />
          ))}
        </g>

        <g stroke="currentColor" strokeWidth={strokeWidth} vectorEffect="non-scaling-stroke">
          <path d={`M${cx - 10} ${cy}h20M${cx} ${cy - 10}v20`} />
        </g>
      </svg>
    </>
  )
}
