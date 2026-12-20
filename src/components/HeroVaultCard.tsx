import { useEffect, useState } from 'react'
import { BrandMark } from './brand/Logo'

const BENEFICIARIES = [
  { name: 'Ammi', share: 50, color: '#4D49D5' },
  { name: 'Bhai', share: 30, color: '#4a86e0' },
  { name: 'Charity', share: 20, color: '#33B9C2' },
]
const PERIOD_DAYS = 30
const R = 74
const C = 2 * Math.PI * R

/**
 * An example vault that shows the idea at a glance: the check-in timer runs down, a check-in
 * restarts it, and the shares are fixed. It uses made-up numbers and says so.
 */
export function HeroVaultCard() {
  const [t, setT] = useState(0)

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const id = setInterval(() => setT(v => (v + 0.1) % 12.5), 100)
    return () => clearInterval(id)
  }, [])

  // 0 to 9.5 s the timer runs down; then a short moment where a check-in refills it.
  const running = t < 9.5
  const used = running ? (t / 9.5) * 0.86 : Math.max(0, 0.86 * (1 - (t - 9.5) / 1.2))
  const left = PERIOD_DAYS * (1 - used)
  const days = Math.floor(left)
  const hours = Math.floor((left - days) * 24)
  const soon = used > 0.7 && running
  const color = soon ? '#fbbf24' : '#34d399'
  const label = !running ? 'Checked in' : soon ? 'Check in soon' : 'Active'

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
        <span style={{ fontSize: 11, fontWeight: 700, color, border: `1px solid ${color}55`, background: `${color}14`, borderRadius: 999, padding: '3px 11px', transition: 'color .3s, background .3s, border-color .3s' }}>{label}</span>
      </div>

      <div style={{ position: 'relative', width: 190, height: 190, margin: '18px auto 8px' }}>
        <svg viewBox="0 0 190 190" width="190" height="190" aria-hidden="true" style={{ transform: 'rotate(-90deg)' }}>
          <defs>
            <linearGradient id="hero-ring" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#4D49D5" /><stop offset="0.55" stopColor="#4a86e0" /><stop offset="1" stopColor="#33B9C2" />
            </linearGradient>
          </defs>
          <circle cx="95" cy="95" r={R} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="12" />
          <circle cx="95" cy="95" r={R} fill="none" stroke={soon ? '#fbbf24' : 'url(#hero-ring)'} strokeWidth="12" strokeLinecap="round"
            strokeDasharray={C} strokeDashoffset={C * used} style={{ transition: running ? 'none' : 'stroke-dashoffset 0.9s ease' }} />
        </svg>
        <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
          <span className="eyebrow" style={{ fontSize: 10 }}>Next check-in in</span>
          <span className="display tabular-nums" style={{ fontSize: 34, fontWeight: 700, color: '#fff', lineHeight: 1.1 }}>{days}d {String(hours).padStart(2, '0')}h</span>
          <span style={{ fontSize: 11, color: '#6a849f', marginTop: 2 }}>every {PERIOD_DAYS} days</span>
        </div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 14 }}>
        {BENEFICIARIES.map(b => (
          <div key={b.name} style={{ display: 'grid', gridTemplateColumns: '28px 1fr auto', alignItems: 'center', gap: 10 }}>
            <span style={{ width: 28, height: 28, borderRadius: 999, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: 12, fontWeight: 700, color: '#fff', background: `linear-gradient(135deg, ${b.color}, rgba(255,255,255,0.18))` }}>{b.name[0]}</span>
            <div>
              <div style={{ fontSize: 13, color: '#dbe8fa', fontWeight: 600 }}>{b.name}</div>
              <div style={{ height: 5, borderRadius: 999, background: 'rgba(255,255,255,0.08)', marginTop: 4, overflow: 'hidden' }}>
                <div style={{ width: `${b.share}%`, height: '100%', background: b.color, borderRadius: 999 }} />
              </div>
            </div>
            <span className="tabular-nums" style={{ fontSize: 13, fontWeight: 700, color: '#9db6d6' }}>{b.share}%</span>
          </div>
        ))}
      </div>

      <div className="flex items-center justify-between" style={{ marginTop: 16, paddingTop: 14, borderTop: '1px solid rgba(255,255,255,0.08)' }}>
        <div>
          <div className="eyebrow" style={{ fontSize: 10 }}>In the vault</div>
          <div className="display tabular-nums" style={{ fontSize: 20, fontWeight: 700, color: '#fff' }}>1,250.00 USDC</div>
        </div>
        <span className="btn-primary" style={{ minHeight: 38, padding: '0.45rem 1.1rem', fontSize: 13, opacity: running ? 0.9 : 1, transform: !running ? 'scale(1.06)' : 'none', transition: 'transform .3s', pointerEvents: 'none' }} aria-hidden="true">Check in</span>
      </div>
    </div>
  )
}
