import { useEffect, useState } from 'react'
import { BrandMark } from './brand/Logo'

const BENEFICIARIES = [
  { name: 'Mother', share: 50, color: '#4D49D5' },
  { name: 'Father', share: 30, color: '#4a86e0' },
  { name: 'Son', share: 20, color: '#33B9C2' },
]
const PERIOD_DAYS = 30
const WINDOW_DAYS = 3
const R = 74
const C = 2 * Math.PI * R
const STEPS = ['Check-in period', 'Release delay window', 'Beneficiaries claim']

// One loop of the story, in seconds: the check-in timer runs, it ends, the release delay window counts down, a check-in cancels it.
const T_DUE = 6
const T_WINDOW = 7
const T_CANCEL = 12.5
const T_END = 14.5

type Stage = 'active' | 'due' | 'window' | 'cancelled'

const span = (days: number) => {
  const d = Math.floor(days)
  return `${d}d ${String(Math.floor((days - d) * 24)).padStart(2, '0')}h`
}

/**
 * An example vault that tells the whole idea: the check-in timer runs down, when it ends a release delay
 * window starts counting, and a check-in during that window cancels the release. Made-up numbers, labeled so.
 */
export function HeroVaultCard() {
  const [t, setT] = useState(0)

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const id = setInterval(() => setT(v => (v + 0.1) % T_END), 100)
    return () => clearInterval(id)
  }, [])

  const stage: Stage = t < T_DUE ? 'active' : t < T_WINDOW ? 'due' : t < T_CANCEL ? 'window' : 'cancelled'
  const used =
    stage === 'active' ? (t / T_DUE) * 0.88
    : stage === 'due' ? 0.88 + ((t - T_DUE) / (T_WINDOW - T_DUE)) * 0.12
    : stage === 'window' ? ((t - T_WINDOW) / (T_CANCEL - T_WINDOW)) * 0.86
    : Math.max(0, 0.86 * (1 - (t - T_CANCEL) / 1.3))

  const soon = stage === 'active' && used > 0.7
  const color = stage === 'window' ? '#fb923c' : stage === 'due' ? '#f87171' : soon ? '#fbbf24' : '#34d399'
  const label = stage === 'window' ? 'Release pending' : stage === 'due' ? 'Overdue' : stage === 'cancelled' ? 'Release cancelled' : soon ? 'Check in soon' : 'Active'
  const eyebrow = stage === 'window' ? 'Release delay window' : stage === 'due' ? 'Check-in period over' : stage === 'cancelled' ? 'You checked in' : 'Next check-in in'
  const big = stage === 'window' ? span(WINDOW_DAYS * (1 - used / 0.86)) : stage === 'due' ? 'Overdue' : stage === 'cancelled' ? 'Cancelled' : span(PERIOD_DAYS * (1 - used))
  const sub = stage === 'window' ? 'Check in to cancel' : stage === 'due' ? 'A release can start' : stage === 'cancelled' ? 'The release is called off' : `every ${PERIOD_DAYS} days`
  const step = stage === 'window' ? 1 : 0

  return (
    <div className="card card-blue" style={{ maxWidth: 440, width: '100%', margin: '0 auto', padding: '1.4rem', animation: 'hero-float 7s ease-in-out infinite' }}>
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <BrandMark size={34} />
          <div>
            <div className="display" style={{ fontSize: 18, fontWeight: 700, color: '#fff', lineHeight: 1.1 }}>Vault #7</div>
            <div className="eyebrow" style={{ fontSize: 10, marginTop: 3 }}>Example vault</div>
          </div>
        </div>
        <span style={{ fontSize: 11, fontWeight: 700, color, border: `1px solid ${color}55`, background: `${color}14`, borderRadius: 999, padding: '3px 11px', whiteSpace: 'nowrap', transition: 'color .3s, background .3s, border-color .3s' }}>{label}</span>
      </div>

      <div style={{ position: 'relative', width: 190, height: 190, margin: '16px auto 6px' }}>
        <svg viewBox="0 0 190 190" width="190" height="190" aria-hidden="true" style={{ transform: 'rotate(-90deg)' }}>
          <defs>
            <linearGradient id="hero-ring" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#4D49D5" /><stop offset="0.55" stopColor="#4a86e0" /><stop offset="1" stopColor="#33B9C2" />
            </linearGradient>
          </defs>
          <circle cx="95" cy="95" r={R} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="12" />
          <circle cx="95" cy="95" r={R} fill="none" stroke={stage === 'active' && !soon ? 'url(#hero-ring)' : color} strokeWidth="12" strokeLinecap="round"
            strokeDasharray={C} strokeDashoffset={C * used} style={{ transition: stage === 'cancelled' ? 'stroke-dashoffset 0.9s ease' : 'none' }} />
        </svg>
        <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '0 22px', textAlign: 'center' }}>
          <span className="eyebrow" style={{ fontSize: 10, color: stage === 'window' ? '#fdba74' : undefined }}>{eyebrow}</span>
          <span className="display tabular-nums" style={{ fontSize: stage === 'active' || stage === 'window' ? 32 : 26, fontWeight: 700, color: '#fff', lineHeight: 1.15, marginTop: 2 }}>{big}</span>
          <span style={{ fontSize: 11, color: stage === 'window' ? '#fdba74' : '#6a849f', marginTop: 3 }}>{sub}</span>
        </div>
      </div>

      <div className="grid" style={{ gridTemplateColumns: 'repeat(3, 1fr)', gap: 6, marginBottom: 14 }}>
        {STEPS.map((s, i) => {
          const on = i === step
          return (
            <div key={s} style={{ textAlign: 'center' }}>
              <div style={{ height: 4, borderRadius: 999, background: on ? (i === 1 ? '#fb923c' : 'linear-gradient(90deg,#4D49D5,#33B9C2)') : 'rgba(255,255,255,0.10)', transition: 'background .3s' }} />
              <div style={{ fontSize: 10, marginTop: 6, color: on ? '#e7f1ff' : '#5d7794', fontWeight: on ? 700 : 500, lineHeight: 1.25, transition: 'color .3s' }}>{s}</div>
            </div>
          )
        })}
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
        {BENEFICIARIES.map(b => (
          <div key={b.name} style={{ display: 'grid', gridTemplateColumns: '26px 1fr auto', alignItems: 'center', gap: 10 }}>
            <span style={{ width: 26, height: 26, borderRadius: 999, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: 11, fontWeight: 700, color: '#fff', background: `linear-gradient(135deg, ${b.color}, rgba(255,255,255,0.18))` }}>{b.name[0]}</span>
            <div>
              <div style={{ fontSize: 13, color: '#dbe8fa', fontWeight: 600 }}>{b.name}</div>
              <div style={{ height: 4, borderRadius: 999, background: 'rgba(255,255,255,0.08)', marginTop: 3, overflow: 'hidden' }}>
                <div style={{ width: `${b.share}%`, height: '100%', background: b.color, borderRadius: 999 }} />
              </div>
            </div>
            <span className="tabular-nums" style={{ fontSize: 13, fontWeight: 700, color: '#9db6d6' }}>{b.share}%</span>
          </div>
        ))}
      </div>

      <div className="flex items-center justify-between" style={{ marginTop: 14, paddingTop: 12, borderTop: '1px solid rgba(255,255,255,0.08)' }}>
        <div>
          <div className="eyebrow" style={{ fontSize: 10 }}>In the vault</div>
          <div className="display tabular-nums" style={{ fontSize: 19, fontWeight: 700, color: '#fff' }}>1,250.00 USDC</div>
        </div>
        <span className="btn-primary" style={{ minHeight: 38, padding: '0.45rem 1.1rem', fontSize: 13, transform: stage === 'window' ? 'scale(1.05)' : 'none', boxShadow: stage === 'window' ? '0 0 0 4px rgba(251,146,60,0.25), 0 6px 24px rgba(77,73,213,0.4)' : undefined, transition: 'transform .3s, box-shadow .3s', pointerEvents: 'none' }} aria-hidden="true">
          {stage === 'window' ? 'Check in to cancel' : 'Check in'}
        </span>
      </div>
    </div>
  )
}
