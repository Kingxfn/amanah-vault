import { useId } from 'react'

/**
 * AmanahVault brand mark — shield + dial + check, drawn as SVG so it stays
 * sharp at any size. Gradient runs teal (top right) to violet (bottom left).
 */
export function BrandMark({ size = 36, glow = false }: { size?: number; glow?: boolean }) {
  const gid = useId().replace(/:/g, '')
  const ticks = Array.from({ length: 8 }, (_, i) => {
    const a = (i * Math.PI) / 4
    return {
      x1: 32 + Math.cos(a) * 17,
      y1: 37 + Math.sin(a) * 17,
      x2: 32 + Math.cos(a) * 22,
      y2: 37 + Math.sin(a) * 22,
    }
  })

  return (
    <svg
      width={size}
      height={(size * 72) / 64}
      viewBox="0 0 64 72"
      fill="none"
      role="img"
      aria-label="AmanahVault"
      style={glow ? { filter: 'drop-shadow(0 0 14px rgba(59,130,246,0.55))' } : undefined}
    >
      <defs>
        <linearGradient id={gid} x1="58" y1="8" x2="8" y2="68" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#34e0c4" />
          <stop offset="0.5" stopColor="#3b82f6" />
          <stop offset="1" stopColor="#6d45f2" />
        </linearGradient>
      </defs>
      <path
        d="M32 3 C24 9 14 11 6 11 V38 C6 54 18 64 32 70 C46 64 58 54 58 38 V11 C50 11 40 9 32 3 Z"
        stroke={`url(#${gid})`}
        strokeWidth="4"
        strokeLinejoin="round"
      />
      <circle
        cx="32" cy="37" r="13"
        stroke={`url(#${gid})`}
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeDasharray="9 3.4"
      />
      {ticks.map((t, i) => (
        <line
          key={i}
          x1={t.x1} y1={t.y1} x2={t.x2} y2={t.y2}
          stroke={`url(#${gid})`}
          strokeWidth="3.2"
          strokeLinecap="round"
        />
      ))}
      <circle cx="32" cy="37" r="7.2" stroke={`url(#${gid})`} strokeWidth="3" />
      <path
        d="M27.5 37.5 L31 41 L39 30.5"
        stroke={`url(#${gid})`}
        strokeWidth="3.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export function Logo({ size = 34, compact = false }: { size?: number; compact?: boolean }) {
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}>
      <BrandMark size={size} />
      {!compact && (
        <span
          style={{
            fontFamily: 'Space Grotesk, system-ui, sans-serif',
            fontWeight: 700,
            fontSize: size * 0.56,
            letterSpacing: '-0.02em',
            color: '#f4f8ff',
            lineHeight: 1,
          }}
        >
          AmanahVault
        </span>
      )}
    </span>
  )
}
