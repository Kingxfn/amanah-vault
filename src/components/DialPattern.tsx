import { useId } from 'react'

/**
 * Rings and ticks taken from the AmanahVault logo, drawn large and turning very slowly.
 * It is decoration only, so it never takes clicks.
 */
export function DialPattern({ opacity = 1, className }: { opacity?: number; className?: string }) {
  const id = `dial-${useId().replace(/[^a-zA-Z0-9]/g, '')}`
  const ticks = Array.from({ length: 8 }, (_, i) => i * 45)
  return (
    <svg viewBox="0 0 400 400" className={className} fill="none" aria-hidden="true" style={{ opacity, pointerEvents: 'none' }}>
      <defs>
        <linearGradient id={id} x1="40" y1="360" x2="360" y2="40" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#5a3fe0" />
          <stop offset="0.5" stopColor="#4a86e0" />
          <stop offset="1" stopColor="#33B9C2" />
        </linearGradient>
      </defs>
      <g className="dial-turn" stroke={`url(#${id})`}>
        <circle cx="200" cy="200" r="192" strokeWidth="1" opacity="0.55" />
        <circle cx="200" cy="200" r="165" strokeWidth="14" strokeDasharray="95 31" strokeLinecap="round" opacity="0.85" />
        {ticks.map(a => (
          <path key={a} d="M200 17 L200 40" strokeWidth="9" strokeLinecap="round" transform={`rotate(${a} 200 200)`} opacity="0.9" />
        ))}
      </g>
      <g className="dial-turn-back" stroke={`url(#${id})`}>
        <circle cx="200" cy="200" r="125" strokeWidth="1" opacity="0.5" />
        <circle cx="200" cy="200" r="98" strokeWidth="10" strokeDasharray="60 22" strokeLinecap="round" opacity="0.7" />
      </g>
    </svg>
  )
}
