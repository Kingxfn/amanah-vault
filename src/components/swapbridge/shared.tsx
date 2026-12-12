import type { ReactNode } from 'react'
import { ExternalLink } from 'lucide-react'
import type { KitChain } from '@/kit/kit'

/** Token symbols the kit understands; each swap is checked with a quote before anything is sent. */
export const SWAP_TOKENS = ['NATIVE', 'USDT', 'USDC', 'DAI', 'WETH', 'WBTC', 'PYUSD', 'EURC'] as const
export type SwapTokenSymbol = (typeof SWAP_TOKENS)[number]

export const tokenLabel = (token: string, chain?: KitChain): string =>
  token === 'NATIVE' ? (chain ? `${chain.nativeSymbol} (native)` : 'Native coin') : token

/** Keeps long fee decimals readable, for example 0.00005457681874941 becomes 0.0000545768. */
export const fmt = (value: string | number | null | undefined): string => {
  const n = Number(value)
  if (value === null || value === undefined || value === '' || Number.isNaN(n)) return '0'
  return n.toLocaleString('en-US', { maximumSignificantDigits: 6, maximumFractionDigits: 12 })
}

/** Clear selected state for the small pill buttons (tabs, slippage, speed). */
export const pillStyle = (active: boolean) => (active
  ? { background: 'linear-gradient(135deg,rgba(59,130,246,0.28),rgba(139,92,246,0.22))', color: '#eef4ff', borderColor: 'rgba(96,165,250,0.6)' }
  : undefined)

export const isValidAmount = (value: string): boolean => /^\d*\.?\d+$/.test(value.trim()) && Number(value) > 0

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <div className="space-y-1.5">
      <label className="label-sm">{label}</label>
      {children}
      {hint && <p className="text-[11px] text-[var(--muted)]">{hint}</p>}
    </div>
  )
}

export function ChainSelect({ value, onChange, chains, label }: {
  value: string; onChange: (id: string) => void; chains: readonly KitChain[]; label: string
}) {
  return (
    <Field label={label}>
      <select className="input" value={value} onChange={e => onChange(e.target.value)}>
        {chains.map(c => <option key={c.id} value={c.id}>{c.label}</option>)}
      </select>
    </Field>
  )
}

export function TokenSelect({ value, onChange, chain, tokens, label }: {
  value: string; onChange: (token: string) => void; chain?: KitChain; tokens: readonly string[]; label: string
}) {
  return (
    <Field label={label}>
      <select className="input" value={value} onChange={e => onChange(e.target.value)}>
        {tokens.map(t => <option key={t} value={t}>{tokenLabel(t, chain)}</option>)}
      </select>
    </Field>
  )
}

export function AmountInput({ value, onChange, label = 'Amount' }: { value: string; onChange: (v: string) => void; label?: string }) {
  return (
    <Field label={label}>
      <input
        className="input" inputMode="decimal" placeholder="0.00" value={value}
        onChange={e => onChange(e.target.value.replace(/[^0-9.]/g, ''))}
      />
    </Field>
  )
}

const TONES = {
  info: { bg: 'rgba(59,130,246,0.10)', border: 'rgba(59,130,246,0.30)', color: '#bcd4f8' },
  warn: { bg: 'rgba(251,191,36,0.10)', border: 'rgba(251,191,36,0.32)', color: '#fde68a' },
  error: { bg: 'rgba(239,68,68,0.10)', border: 'rgba(239,68,68,0.32)', color: '#fca5a5' },
  ok: { bg: 'rgba(52,211,153,0.10)', border: 'rgba(52,211,153,0.32)', color: '#86efac' },
} as const

export function Notice({ tone = 'info', children }: { tone?: keyof typeof TONES; children: ReactNode }) {
  const t = TONES[tone]
  return (
    <div className="text-xs leading-relaxed" style={{ background: t.bg, border: `1px solid ${t.border}`, color: t.color, borderRadius: 10, padding: '9px 12px' }}>
      {children}
    </div>
  )
}

export function ExplorerLink({ href, label }: { href: string | null; label: string }) {
  if (!href) return null
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-xs text-[var(--accent-hover)] hover:underline">
      <ExternalLink size={11} />{label}
    </a>
  )
}

export function Row({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-3 text-xs">
      <span className="text-[var(--muted)]">{label}</span>
      <span className="text-right text-[var(--ink)] tabular-nums">{value}</span>
    </div>
  )
}
