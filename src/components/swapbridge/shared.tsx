import type { ReactNode } from 'react'
import { ExternalLink } from 'lucide-react'
import { formatUnits } from 'viem'
import { formatUsd } from '@/kit/useUsdPrice'
import type { KitChain } from '@/kit/kit'
import type { Holding } from '@/kit/useBalances'

/** Token symbols the kit understands; each swap is checked with a quote before anything is sent. */
export const SWAP_TOKENS = ['NATIVE', 'USDT', 'USDC', 'DAI', 'WETH', 'WBTC', 'PYUSD', 'EURC'] as const
export type SwapTokenSymbol = (typeof SWAP_TOKENS)[number]

export const tokenLabel = (token: string, chain?: KitChain): string =>
  token === 'NATIVE' ? (chain ? `${chain.nativeSymbol} (native)` : 'Native coin') : token === 'CIRBTC' ? 'cirBTC' : token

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

const BOX = { background: 'rgba(8,13,28,0.75)', border: '1px solid rgba(255,255,255,0.09)', borderRadius: 16, padding: 14 } as const

/** Cuts a long decimal string down without rounding up, so the amount never exceeds the balance. */
export const floorDecimals = (value: string, places = 8): string => {
  const [whole, frac = ''] = value.split('.')
  const cut = frac.slice(0, places).replace(/0+$/, '')
  return cut ? `${whole}.${cut}` : whole
}

/** The "You pay" box of a swap screen: amount, token, what the wallet holds, and a Max button. */
export function PayBox({ label, chain, tokens, token, onToken, amount, onAmount, holdings, loading, labelFor, price }: {
  label: string
  chain?: KitChain
  tokens: readonly string[]
  token: string
  onToken: (token: string) => void
  amount: string
  onAmount: (value: string) => void
  holdings: Record<string, Holding> | null
  loading: boolean
  /** Optional names for tokens, for example wETH instead of WETH on the bridge. */
  labelFor?: (token: string) => string
  /** Dollar price of one token, to show what the amount is worth. */
  price?: number | null
}) {
  const usd = price && isValidAmount(amount) ? Number(amount) * price : null
  const name = (t: string) => (labelFor ? labelFor(t) : t === 'NATIVE' ? (chain?.nativeSymbol ?? 'Native') : tokenLabel(t, chain))
  const held = holdings?.[token]
  const nonZero = holdings ? Object.entries(holdings).filter(([, h]) => h.raw > 0n) : []

  const setMax = () => {
    if (!held || held.raw === 0n) return
    let raw = held.raw
    if (token === 'NATIVE') {
      // Keep a little of the native coin back so the network fee can still be paid.
      // A fixed amount would be more than a small balance, so it is capped at a twentieth of what the wallet holds.
      const cap = 2n * 10n ** BigInt(Math.max(held.decimals - 3, 0))
      const twentieth = raw / 20n
      raw -= twentieth < cap ? twentieth : cap
    }
    onAmount(floorDecimals(formatUnits(raw, held.decimals)))
  }

  return (
    <div style={BOX} className="space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <span className="label-sm">{label}</span>
        <span className="text-[11px] text-[var(--muted)] flex items-center gap-2">
          {loading ? 'Checking your balance…' : held ? (
            <>Balance: <strong className="text-[var(--ink-2)] tabular-nums">{held.text}</strong> {name(token)}</>
          ) : holdings ? 'Balance not shown for this token' : ''}
          {held && held.raw > 0n && (
            <button type="button" onClick={setMax} className="font-semibold text-[var(--accent-hover)] hover:underline">Max</button>
          )}
        </span>
      </div>
      <div className="flex gap-2">
        <input
          className="input flex-1 min-w-0" style={{ fontSize: 20, fontWeight: 600 }} inputMode="decimal" placeholder="0.00" value={amount}
          onChange={e => onAmount(e.target.value.replace(/[^0-9.]/g, ''))} aria-label={`Amount of ${tokenLabel(token, chain)}`}
        />
        <select className="input" style={{ width: 'auto', maxWidth: '55%' }} value={token} onChange={e => onToken(e.target.value)} aria-label="Token">
          {tokens.map(t => (
            <option key={t} value={t}>{labelFor ? labelFor(t) : tokenLabel(t, chain)}{holdings?.[t] ? ` · ${holdings[t].text}` : ''}</option>
          ))}
        </select>
      </div>
      <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--muted)]">
        <span className="tabular-nums">{usd !== null ? `≈ ${formatUsd(usd)}` : ' '}</span>
        {token === 'NATIVE' && <span>Max keeps a little back for the network fee.</span>}
      </div>
      {holdings && (
        <p className="text-[11px] text-[var(--muted)] leading-relaxed">
          In your wallet on {chain?.label}:{' '}
          {nonZero.length > 0
            ? nonZero.map(([sym, h], i) => (
              <span key={sym}>{i > 0 ? ' · ' : ''}<span className="text-[var(--ink-2)] tabular-nums">{h.text}</span> {name(sym)}</span>
            ))
            : 'no tokens found'}
        </p>
      )}
    </div>
  )
}

/** The "You receive" box: the quoted amount once there is one, and where it will land. */
export function ReceiveBox({ amountText, children, footer, usdText }: { amountText: string; children: ReactNode; footer?: ReactNode; usdText?: string }) {
  return (
    <div style={BOX} className="space-y-2">
      <span className="label-sm">You receive</span>
      <div className="flex items-center justify-between gap-3">
        <span className="tabular-nums text-[var(--ink)]" style={{ fontSize: 22, fontWeight: 700 }}>{amountText}</span>
        {children}
      </div>
      {usdText && <div className="text-[11px] text-[var(--muted)] tabular-nums">≈ {usdText}</div>}
      {footer && <div className="text-[11px] leading-relaxed text-[var(--muted)]">{footer}</div>}
    </div>
  )
}


type RouteStep = { type?: string; toolName?: string; tool?: string }

/**
 * Gives each fee in a quote a plain name. The service reports every swap or bridge step as "swap", so the
 * steps of the route (for example a swap, then a bridge) are used to tell them apart.
 */
export function labelFees<T extends { type: string }>(fees: T[], steps: RouteStep[]): (T & { label: string })[] {
  let next = 0
  return fees.map(f => {
    if (f.type === 'gas') return { ...f, label: 'Network fee (gas)' }
    if (f.type === 'provider') return { ...f, label: 'Service fee' }
    if (f.type === 'swap') {
      const step = steps[next++]
      const tool = step ? (step.toolName ?? step.tool) : undefined
      if (step?.type === 'cross') return { ...f, label: tool ? `Bridge fee (${tool})` : 'Bridge fee' }
      return { ...f, label: tool ? `Swap fee (${tool})` : 'Swap fee' }
    }
    return { ...f, label: `Fee (${f.type})` }
  })
}

/** "OKX Dex Aggregator, then AcrossV4" for a route's steps. */
export function describeRoute(steps: RouteStep[]): string {
  return steps.map(st => st.toolName ?? st.tool).filter(Boolean).join(', then ')
}
