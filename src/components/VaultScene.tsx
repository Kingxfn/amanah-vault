import { useEffect, useRef, useState, type PointerEvent } from 'react'

interface Props {
  released?: boolean
}

const SEGMENTS = [0, 45, 90, 135, 180, 225, 270, 315]
const ARC_SEGMENTS = [15, 60, 105, 150, 195, 240, 285, 330]

const ORBIT_NODES = [
  { angle: 25,  radius: 112, size: 11, color: '#22d3ee', depth: 24 },
  { angle: 145, radius: 116, size: 9,  color: '#818cf8', depth: 20 },
  { angle: 225, radius: 108, size: 12, color: '#2dd4bf', depth: 28 },
  { angle: 325, radius: 114, size: 8,  color: '#c084fc', depth: 18 },
]

export function VaultScene({ released = false }: Props) {
  const wrapRef = useRef<HTMLDivElement | null>(null)
  const rafRef = useRef<number>(0)

  const [tilt, setTilt] = useState({ rx: 6, ry: -8 })
  const [hovered, setHovered] = useState(false)
  const [pulse, setPulse] = useState(0)
  const [dialAngle, setDialAngle] = useState(0)
  const [paused, setPaused] = useState(false)

  const reducedMotion =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

  useEffect(() => {
    const onVis = () => setPaused(document.hidden)
    document.addEventListener('visibilitychange', onVis)
    return () => document.removeEventListener('visibilitychange', onVis)
  }, [])

  useEffect(() => {
    if (paused || reducedMotion) return
    let last = performance.now()

    function step(now: number) {
      const dt = Math.min(now - last, 50)
      last = now
      setPulse(p => Math.max(0, p - dt * 0.0022))
      const speed = (hovered ? 0.045 : 0.014) + pulse * 0.12
      setDialAngle(a => (a + dt * speed) % 360)
      rafRef.current = requestAnimationFrame(step)
    }

    rafRef.current = requestAnimationFrame(step)
    return () => cancelAnimationFrame(rafRef.current)
  }, [paused, hovered, pulse, reducedMotion])

  function handlePointerMove(e: PointerEvent<HTMLDivElement>) {
    if (reducedMotion || !wrapRef.current) return
    const rect = wrapRef.current.getBoundingClientRect()
    const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1
    const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1
    setTilt({
      rx: Number((-ny * 18).toFixed(2)),
      ry: Number((nx * 20).toFixed(2)),
    })
  }

  function handlePointerLeave() {
    setHovered(false)
    setTilt({ rx: 5, ry: -6 })
  }

  const px = tilt.ry * 0.75
  const py = -tilt.rx * 0.75

  return (
    <div
      ref={wrapRef}
      onPointerMove={handlePointerMove}
      onPointerEnter={() => setHovered(true)}
      onPointerLeave={handlePointerLeave}
      onClick={() => !reducedMotion && setPulse(1)}
      style={{
        width: '100%',
        maxWidth: 310,
        margin: '0 auto',
        perspective: 1000,
        userSelect: 'none',
        cursor: 'pointer',
      }}
      aria-hidden
    >
      <div
        style={{
          transformStyle: 'preserve-3d',
          transform: `rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg) scale(${hovered ? 1.04 : 1})`,
          transition: hovered
            ? 'transform 0.12s ease-out'
            : 'transform 0.6s cubic-bezier(0.22, 1, 0.36, 1)',
        }}
      >
        <svg
          viewBox="0 0 280 280"
          xmlns="http://www.w3.org/2000/svg"
          style={{ width: '100%', overflow: 'visible', display: 'block' }}
        >
          <defs>
            <linearGradient id="av3-grad" x1="12%" y1="4%" x2="88%" y2="96%">
              <stop offset="0%" stopColor="#2dd4bf" />
              <stop offset="48%" stopColor="#22d3ee" />
              <stop offset="100%" stopColor="#818cf8" />
            </linearGradient>

            <linearGradient id="av3-released-grad" x1="12%" y1="4%" x2="88%" y2="96%">
              <stop offset="0%" stopColor="#34d399" />
              <stop offset="55%" stopColor="#22d3ee" />
              <stop offset="100%" stopColor="#a78bfa" />
            </linearGradient>

            <linearGradient id="av3-glass-body" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="rgba(45, 212, 191, 0.22)" />
              <stop offset="45%" stopColor="rgba(15, 28, 66, 0.72)" />
              <stop offset="100%" stopColor="rgba(129, 140, 248, 0.22)" />
            </linearGradient>

            <linearGradient id="av3-glass-shine" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="rgba(255, 255, 255, 0.42)" />
              <stop offset="48%" stopColor="rgba(255, 255, 255, 0.08)" />
              <stop offset="100%" stopColor="rgba(255, 255, 255, 0)" />
            </linearGradient>

            <radialGradient id="av3-aura" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#22d3ee" stopOpacity={hovered || pulse > 0 ? 0.34 : 0.2} />
              <stop offset="55%" stopColor="#818cf8" stopOpacity={0.14} />
              <stop offset="100%" stopColor="#050814" stopOpacity="0" />
            </radialGradient>
          </defs>

          {/* Back ambient glow */}
          <circle cx="140" cy="142" r="126" fill="url(#av3-aura)" />

          {/* Tilted glass orbital ring */}
          <g transform={`translate(${px * -0.45}, ${py * -0.45})`}>
            <ellipse
              cx="140"
              cy="144"
              rx="108"
              ry="42"
              transform="rotate(-18 140 144)"
              fill="none"
              stroke="url(#av3-grad)"
              strokeWidth="1.4"
              strokeDasharray="10 8"
              strokeOpacity={hovered ? 0.65 : 0.35}
            />
          </g>

          {/* Floating depth nodes */}
          {ORBIT_NODES.map((n, idx) => {
            const rad = (n.angle * Math.PI) / 180
            const cx = 140 + n.radius * Math.cos(rad) + px * (n.depth / 22)
            const cy = 142 + n.radius * Math.sin(rad) + py * (n.depth / 22)
            return (
              <g key={idx}>
                <circle cx={cx} cy={cy + 4} r={n.size} fill="rgba(2, 6, 20, 0.55)" />
                <circle
                  cx={cx}
                  cy={cy}
                  r={n.size}
                  fill="rgba(10, 20, 48, 0.85)"
                  stroke={n.color}
                  strokeWidth="2"
                />
                <circle cx={cx - n.size * 0.28} cy={cy - n.size * 0.28} r={n.size * 0.28} fill="#ffffff" fillOpacity="0.65" />
              </g>
            )
          })}

          {/* Layer 1: Deep 3D extruded back shield */}
          <g transform={`translate(${px * 0.15}, ${py * 0.15 + 10})`}>
            <path
              d="M140 34 L214 64 V124 C214 174 182 211 140 228 C98 211 66 174 66 124 V64 Z"
              fill="rgba(4, 10, 28, 0.88)"
              stroke="rgba(34, 211, 238, 0.18)"
              strokeWidth="2"
            />
          </g>

          {/* Layer 2: Main 3D Glass Shield */}
          <g transform={`translate(${px * 0.35}, ${py * 0.35})`}>
            <path
              d="M140 28 L214 58 V118 C214 168 182 205 140 222 C98 205 66 168 66 118 V58 Z"
              fill="url(#av3-glass-body)"
              stroke={released ? 'url(#av3-released-grad)' : 'url(#av3-grad)'}
              strokeWidth="8"
              strokeLinejoin="round"
            />

            {/* Glossy top glass reflection */}
            <path
              d="M140 34 L207 62 V112 C172 104 108 104 73 112 V62 Z"
              fill="url(#av3-glass-shine)"
            />

            {/* Segmented timer dial + checkmark */}
            <g transform={`translate(${px * 0.25}, ${py * 0.25})`}>
              <g transform={`rotate(${dialAngle}, 140, 127)`}>
                {SEGMENTS.map((deg) => {
                  const rad = ((deg - 90) * Math.PI) / 180
                  const x1 = 140 + 40 * Math.cos(rad)
                  const y1 = 127 + 40 * Math.sin(rad)
                  const x2 = 140 + 55 * Math.cos(rad)
                  const y2 = 127 + 55 * Math.sin(rad)
                  return (
                    <line
                      key={deg}
                      x1={x1}
                      y1={y1}
                      x2={x2}
                      y2={y2}
                      stroke="url(#av3-grad)"
                      strokeWidth="8.5"
                      strokeLinecap="round"
                    />
                  )
                })}

                {ARC_SEGMENTS.map((deg) => {
                  const a1 = ((deg - 15 - 90) * Math.PI) / 180
                  const a2 = ((deg + 15 - 90) * Math.PI) / 180
                  const r = 47.5
                  const x1 = 140 + r * Math.cos(a1)
                  const y1 = 127 + r * Math.sin(a1)
                  const x2 = 140 + r * Math.cos(a2)
                  const y2 = 127 + r * Math.sin(a2)
                  return (
                    <path
                      key={deg}
                      d={`M ${x1} ${y1} A ${r} ${r} 0 0 1 ${x2} ${y2}`}
                      fill="none"
                      stroke="url(#av3-grad)"
                      strokeWidth="5.5"
                      strokeLinecap="round"
                      strokeOpacity="0.88"
                    />
                  )
                })}
              </g>

              {/* Inner glass ring */}
              <circle
                cx="140"
                cy="127"
                r="25"
                fill="rgba(6, 14, 34, 0.72)"
                stroke="url(#av3-grad)"
                strokeWidth="8"
              />

              {/* Center verified checkmark */}
              <path
                d="M126 128 L137 139 L163 108"
                fill="none"
                stroke={released ? '#34d399' : 'url(#av3-grad)'}
                strokeWidth="9.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </g>
          </g>
        </svg>
      </div>
    </div>
  )
}
