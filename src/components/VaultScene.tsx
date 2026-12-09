import { useEffect, useRef, useState } from 'react'

interface Props {
  released?: boolean
}

interface CoinConfig {
  cx: number
  cy: number
  r: number
  depth: number
  delay: string
  dur: string
}

const COINS: CoinConfig[] = [
  { cx: 52,  cy: 48,  r: 14, depth: 26, delay: '0s',   dur: '3.4s' },
  { cx: 248, cy: 44,  r: 11, depth: 22, delay: '0.7s', dur: '2.9s' },
  { cx: 44,  cy: 174, r: 10, depth: 18, delay: '1.3s', dur: '3.8s' },
  { cx: 256, cy: 170, r: 12, depth: 24, delay: '0.3s', dur: '3.2s' },
  { cx: 150, cy: 22,  r: 9,  depth: 20, delay: '1.0s', dur: '4.1s' },
]

const SPARKLES = [
  { cx: 84,  cy: 56,  r: 3,   delay: '0s',   color: '#a78bfa' },
  { cx: 222, cy: 50,  r: 2.5, delay: '0.6s', color: '#60a5fa' },
  { cx: 70,  cy: 160, r: 3,   delay: '1.2s', color: '#2dd4bf' },
  { cx: 230, cy: 164, r: 2.5, delay: '1.8s', color: '#a78bfa' },
  { cx: 152, cy: 32,  r: 2.5, delay: '0.3s', color: '#60a5fa' },
  { cx: 158, cy: 196, r: 3,   delay: '1.1s', color: '#2dd4bf' },
  { cx: 106, cy: 30,  r: 2,   delay: '0.9s', color: '#a78bfa' },
  { cx: 194, cy: 190, r: 2,   delay: '1.5s', color: '#60a5fa' },
  { cx: 265, cy: 100, r: 2,   delay: '0.5s', color: '#2dd4bf' },
  { cx: 35,  cy: 110, r: 2,   delay: '1.7s', color: '#a78bfa' },
]

export function VaultScene({ released = false }: Props) {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const frameRef     = useRef<number>(0)

  const [angle, setAngle]         = useState(0)
  const [paused, setPaused]       = useState(false)
  const [hovered, setHovered]     = useState(false)
  const [boost, setBoost]         = useState(0)
  const [glowAlpha, setGlowAlpha] = useState(0.45)
  const [tilt, setTilt]           = useState({ rx: 0, ry: 0 })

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
    let t = 0

    function tick(now: number) {
      const dt = Math.min(now - last, 50)
      last = now
      t += dt * 0.001

      setBoost(prev => Math.max(0, prev - dt * 0.0025))
      const baseSpeed = hovered ? 0.065 : 0.02
      const speed = baseSpeed + boost * 0.14

      setAngle(a => (a + dt * speed) % 360)
      setGlowAlpha(0.38 + 0.38 * Math.sin(t * 1.2))

      frameRef.current = requestAnimationFrame(tick)
    }

    frameRef.current = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frameRef.current)
  }, [paused, hovered, boost, reducedMotion])

  function handlePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (reducedMotion || !containerRef.current) return
    const rect = containerRef.current.getBoundingClientRect()
    const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1
    const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1
    setTilt({
      rx: Number((-ny * 14).toFixed(2)),
      ry: Number((nx * 16).toFixed(2)),
    })
  }

  function handlePointerEnter() {
    setHovered(true)
  }

  function handlePointerLeave() {
    setHovered(false)
    setTilt({ rx: 0, ry: 0 })
  }

  function handleClick() {
    if (!reducedMotion) {
      setBoost(1)
    }
  }

  const parallaxX = tilt.ry * 0.85
  const parallaxY = -tilt.rx * 0.85

  return (
    <div
      ref={containerRef}
      onPointerMove={handlePointerMove}
      onPointerEnter={handlePointerEnter}
      onPointerLeave={handlePointerLeave}
      onClick={handleClick}
      title="Hover to tilt & spin dial • Click to pulse"
      style={{
        width: '100%',
        maxWidth: 320,
        margin: '0 auto',
        userSelect: 'none',
        cursor: 'pointer',
        perspective: '900px',
        filter: `drop-shadow(0 ${hovered ? 28 : 18}px ${hovered ? 42 : 26}px rgba(45,212,191,${hovered ? 0.24 : 0.14}))`,
        transition: 'filter 0.35s ease',
      }}
      aria-hidden
    >
      <div
        style={{
          transformStyle: 'preserve-3d',
          transform: `rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg) scale(${hovered ? 1.03 : 1})`,
          transition: hovered
            ? 'transform 0.12s ease-out'
            : 'transform 0.55s cubic-bezier(0.22, 1, 0.36, 1)',
        }}
      >
        <svg
          viewBox="0 0 300 220"
          xmlns="http://www.w3.org/2000/svg"
          style={{ width: '100%', overflow: 'visible', display: 'block' }}
        >
          <defs>
            <linearGradient id="g-body" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%"   stopColor="#1b3b73" />
              <stop offset="50%"  stopColor="#102552" />
              <stop offset="100%" stopColor="#071232" />
            </linearGradient>

            <linearGradient id="g-side-3d" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%"   stopColor="#0a1938" />
              <stop offset="100%" stopColor="#040919" />
            </linearGradient>

            <linearGradient id="g-door" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%"   stopColor="#2c559c" />
              <stop offset="45%"  stopColor="#19326b" />
              <stop offset="100%" stopColor="#0c1842" />
            </linearGradient>

            <linearGradient id="g-sheen" x1="0" y1="0" x2="0.6" y2="1">
              <stop offset="0%"   stopColor="rgba(185,222,255,0.28)" />
              <stop offset="55%"  stopColor="rgba(45,212,191,0.06)" />
              <stop offset="100%" stopColor="rgba(160,200,255,0)" />
            </linearGradient>

            <linearGradient id="g-bevel" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%"   stopColor="rgba(195,225,255,0.42)" />
              <stop offset="100%" stopColor="rgba(180,215,255,0)" />
            </linearGradient>

            <linearGradient id="g-rim" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%"   stopColor={hovered ? '#5eead4' : '#2dd4bf'} />
              <stop offset="50%"  stopColor={hovered ? '#93c5fd' : '#60a5fa'} />
              <stop offset="100%" stopColor={hovered ? '#c4b5fd' : '#a78bfa'} />
            </linearGradient>

            <radialGradient id="g-glow-b" cx="50%" cy="50%" r="50%">
              <stop offset="0%"   stopColor="#2dd4bf" stopOpacity={(glowAlpha + boost * 0.25) * 0.72} />
              <stop offset="100%" stopColor="#2dd4bf" stopOpacity="0" />
            </radialGradient>
            <radialGradient id="g-glow-p" cx="50%" cy="50%" r="50%">
              <stop offset="0%"   stopColor="#a78bfa" stopOpacity={glowAlpha * 0.75} />
              <stop offset="100%" stopColor="#a78bfa" stopOpacity="0" />
            </radialGradient>
            <radialGradient id="g-glow-t" cx="50%" cy="50%" r="50%">
              <stop offset="0%"   stopColor="#60a5fa" stopOpacity={glowAlpha * 0.65} />
              <stop offset="100%" stopColor="#60a5fa" stopOpacity="0" />
            </radialGradient>

            <radialGradient id="g-coin" cx="32%" cy="28%" r="72%">
              <stop offset="0%"   stopColor="#fef9c3" />
              <stop offset="55%"  stopColor="#f59e0b" />
              <stop offset="100%" stopColor="#92400e" />
            </radialGradient>

            <linearGradient id="g-dial" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%"   stopColor="#2dd4bf" />
              <stop offset="50%"  stopColor="#60a5fa" />
              <stop offset="100%" stopColor="#a78bfa" />
            </linearGradient>

            <linearGradient id="g-handle" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%"   stopColor="#466288" />
              <stop offset="35%"  stopColor="#8ab6e0" />
              <stop offset="65%"  stopColor="#b6d6f4" />
              <stop offset="100%" stopColor="#466288" />
            </linearGradient>

            <linearGradient id="g-crack" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%"   stopColor="#5eead4" stopOpacity="0.95" />
              <stop offset="50%"  stopColor="#93c5fd" stopOpacity="0.7" />
              <stop offset="100%" stopColor="#c4b5fd" stopOpacity="0.95" />
            </linearGradient>

            <radialGradient id="g-light-a" cx="45%" cy="40%" r="60%">
              <stop offset="0%"   stopColor="#5eead4" />
              <stop offset="100%" stopColor="#0f766e" />
            </radialGradient>
            <radialGradient id="g-light-r" cx="45%" cy="40%" r="60%">
              <stop offset="0%"   stopColor="#6ee7b7" />
              <stop offset="100%" stopColor="#047857" />
            </radialGradient>
          </defs>

          <ellipse cx="150" cy="128" rx="112" ry="66" fill="url(#g-glow-b)" />
          <ellipse cx="128" cy="118" rx="74"  ry="46" fill="url(#g-glow-p)" />
          <ellipse cx="172" cy="138" rx="58"  ry="36" fill="url(#g-glow-t)" />

          <g transform={`translate(${parallaxX * -0.4}, ${parallaxY * -0.4})`}>
            <ellipse
              cx="150"
              cy="122"
              rx="96"
              ry="70"
              fill="none"
              stroke="url(#g-rim)"
              strokeWidth="0.9"
              strokeDasharray="6 6"
              strokeOpacity={hovered ? 0.35 : 0.16}
            />
          </g>

          {COINS.map((c, i) => {
            const factor = c.depth / 22
            return (
              <g
                key={i}
                transform={`translate(${parallaxX * factor}, ${parallaxY * factor})`}
                style={{
                  animation: reducedMotion
                    ? undefined
                    : `coin-float ${c.dur} ${c.delay} ease-in-out infinite`,
                }}
              >
                <ellipse
                  cx={c.cx}
                  cy={c.cy + c.r + 3.5}
                  rx={c.r * 0.68}
                  ry={c.r * 0.2}
                  fill="rgba(0,0,0,0.34)"
                />
                <circle cx={c.cx} cy={c.cy} r={c.r} fill="url(#g-coin)" />
                <circle
                  cx={c.cx}
                  cy={c.cy}
                  r={c.r}
                  fill="none"
                  stroke="#fde68a"
                  strokeWidth="0.9"
                  strokeOpacity="0.55"
                />
                <path
                  d={`M ${c.cx - c.r * 0.55} ${c.cy - c.r * 0.48}
                      A ${c.r} ${c.r} 0 0 1 ${c.cx + c.r * 0.55} ${c.cy - c.r * 0.48}`}
                  fill="none"
                  stroke="rgba(255,248,200,0.6)"
                  strokeWidth="1.4"
                  strokeLinecap="round"
                />
                <text
                  x={c.cx}
                  y={c.cy + 0.8}
                  textAnchor="middle"
                  dominantBaseline="middle"
                  fontSize={c.r * 0.92}
                  fill="#78350f"
                  fontWeight="bold"
                  fontFamily="'Space Grotesk', system-ui, sans-serif"
                >
                  $
                </text>
              </g>
            )
          })}

          {SPARKLES.map((s, i) => (
            <circle
              key={i}
              cx={s.cx}
              cy={s.cy}
              r={s.r}
              fill={s.color}
              style={{
                animation: reducedMotion
                  ? undefined
                  : `sparkle-pop 2.4s ${s.delay} ease-in-out infinite`,
                opacity: reducedMotion ? 0.6 : 0,
              }}
            />
          ))}

          <g
            className="vault-float"
            transform={`translate(${parallaxX * 0.35}, ${parallaxY * 0.35})`}
          >
            <ellipse cx="150" cy="195" rx="68" ry="8" fill="rgba(0,0,0,0.48)" />
            <rect x="74" y="62" width="164" height="126" rx="14" fill="url(#g-side-3d)" />
            <rect x="68" y="58" width="164" height="126" rx="14" fill="url(#g-body)" />
            <rect
              x="68"
              y="58"
              width="164"
              height="126"
              rx="14"
              fill="none"
              stroke="url(#g-rim)"
              strokeWidth={hovered ? 2.1 : 1.4}
              strokeOpacity={hovered ? 0.82 : 0.52}
            />
            <rect x="68" y="58" width="164" height="40" rx="14" fill="url(#g-bevel)" />

            <rect x="68" y="68" width="4" height="106" rx="2" fill="rgba(45,212,191,0.28)" />
            <rect x="224" y="76" width="3.5" height="92" rx="1.75" fill="url(#g-dial)" fillOpacity="0.6" />

            <rect x="85" y="73" width="98" height="98" rx="10" fill="rgba(0,0,0,0.25)" />
            <rect x="87" y="75" width="94" height="94" rx="9" fill="url(#g-door)" />
            <rect
              x="87"
              y="75"
              width="94"
              height="94"
              rx="9"
              fill="none"
              stroke="url(#g-rim)"
              strokeWidth={hovered ? 1.9 : 1.15}
              strokeOpacity={hovered ? 0.68 : 0.38}
            />
            <rect x="87" y="75" width="94" height="48" rx="9" fill="url(#g-sheen)" />

            {released && (
              <>
                <rect
                  x="131"
                  y="75"
                  width="4"
                  height="94"
                  fill="url(#g-crack)"
                  style={{ animation: 'glow-pulse 1.6s ease-in-out infinite' }}
                />
                <rect x="131" y="75" width="4" height="94" fill="rgba(180,210,255,0.14)" />
              </>
            )}

            <rect x="78" y="87" width="12" height="18" rx="4" fill="#162644" />
            <rect x="78" y="137" width="12" height="18" rx="4" fill="#162644" />
            <rect x="78" y="87" width="12" height="18" rx="4" fill="none" stroke="rgba(94,234,212,0.38)" strokeWidth="0.8" />
            <rect x="78" y="137" width="12" height="18" rx="4" fill="none" stroke="rgba(94,234,212,0.38)" strokeWidth="0.8" />
            <circle cx="84" cy="96" r="3" fill="#254876" />
            <circle cx="84" cy="146" r="3" fill="#254876" />

            <g transform={`translate(${parallaxX * 0.25}, ${parallaxY * 0.25})`}>
              <circle
                cx="134"
                cy="122"
                r="26"
                fill="#0d1830"
                stroke="url(#g-rim)"
                strokeWidth="1.9"
                strokeOpacity={hovered ? 0.88 : 0.58}
              />
              <circle cx="134" cy="122" r="21" fill="#080e20" stroke="rgba(59,130,246,0.22)" strokeWidth="0.8" />
              <circle cx="134" cy="122" r="16" fill="#060a18" stroke="rgba(139,92,246,0.18)" strokeWidth="0.8" />

              <g transform={`rotate(${angle}, 134, 122)`}>
                {[0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330].map((a, i) => {
                  const rad = (a * Math.PI) / 180
                  const major = i % 3 === 0
                  const inner = major ? 11 : 13
                  const outer = 15
                  return (
                    <line
                      key={a}
                      x1={134 + inner * Math.cos(rad)}
                      y1={122 + inner * Math.sin(rad)}
                      x2={134 + outer * Math.cos(rad)}
                      y2={122 + outer * Math.sin(rad)}
                      stroke={major ? '#2dd4bf' : '#a78bfa'}
                      strokeWidth={major ? 2.2 : 1.2}
                      strokeLinecap="round"
                      strokeOpacity={major ? 0.95 : 0.55}
                    />
                  )
                })}
                {[0, 90, 180, 270].map(a => {
                  const rad = (a * Math.PI) / 180
                  return (
                    <circle
                      key={a}
                      cx={134 + 8 * Math.cos(rad)}
                      cy={122 + 8 * Math.sin(rad)}
                      r="1.8"
                      fill="#60a5fa"
                      fillOpacity="0.75"
                    />
                  )
                })}
              </g>

              <circle cx="134" cy="122" r="5.5" fill="url(#g-dial)" />
              <circle cx="134" cy="122" r="2.8" fill="#fff" fillOpacity="0.9" />
              <circle cx="134" cy="122" r="7" fill="none" stroke="url(#g-dial)" strokeWidth="0.8" strokeOpacity="0.5" />
            </g>

            <g transform={`translate(${parallaxX * 0.45}, ${parallaxY * 0.45})`}>
              <rect x="193" y="108" width="26" height="28" rx="13" fill="none" stroke="url(#g-handle)" strokeWidth="4.8" />
              <rect x="197" y="119" width="18" height="6" rx="3" fill="url(#g-handle)" />
              <rect x="196" y="109" width="12" height="4" rx="2" fill="rgba(225,244,255,0.28)" />
            </g>

            <rect
              x="90"
              y="155"
              width="74"
              height="15"
              rx="4"
              fill="rgba(0,0,0,0.42)"
              stroke="rgba(45,212,191,0.24)"
              strokeWidth="0.8"
            />
            {['A', 'M', 'N', 'H'].map((ch, i) => (
              <text
                key={i}
                x={99 + i * 15}
                y="164"
                textAnchor="middle"
                dominantBaseline="middle"
                fontSize="7.5"
                fill={released ? '#34d399' : '#5eead4'}
                fontFamily="'JetBrains Mono', monospace"
                fontWeight="bold"
              >
                {ch}
              </text>
            ))}

            <circle
              cx="202"
              cy="88"
              r="6"
              fill={released ? 'url(#g-light-r)' : 'url(#g-light-a)'}
              style={{ animation: 'glow-pulse 2.2s ease-in-out infinite' }}
            />
            <circle
              cx="202"
              cy="88"
              r="9.5"
              fill="none"
              stroke={released ? 'rgba(52,211,153,0.45)' : 'rgba(45,212,191,0.45)'}
              strokeWidth="1.2"
            />
            <circle cx="199" cy="85" r="2.2" fill="rgba(255,255,255,0.35)" />
          </g>
        </svg>
      </div>
    </div>
  )
}
