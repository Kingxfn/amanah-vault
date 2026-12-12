import { useState } from 'react'
import { ArrowLeftRight, Wallet, ShieldCheck, Coins } from 'lucide-react'
import { IS_MAINNET } from '@/kit/kit'
import { SwapTab } from './SwapTab'
import { BridgeTab } from './BridgeTab'
import { pillStyle } from './shared'
import type { Page } from '../Sidebar'

type Tab = 'swap' | 'bridge'

const TABS: { id: Tab; label: string; blurb: string }[] = [
  { id: 'swap', label: 'Swap', blurb: 'Pay with any token on any chain and receive any token on any chain. USDC on Arc is picked for you.' },
  { id: 'bridge', label: 'Bridge', blurb: 'Move the same token between chains with Circle CCTP. Your ETH goes through Swap.' },
]

const STEPS = [
  { icon: Wallet, title: 'Choose', text: 'Pick the chain and token your money is in.' },
  { icon: ShieldCheck, title: 'Review', text: 'See the quote, the fees and the minimum you get before you confirm.' },
  { icon: Coins, title: 'Deposit', text: 'Receive USDC on Arc in your own wallet, then put it into your vault.' },
]

export function SwapBridgePage({ onNavigate }: { onNavigate: (page: Page) => void }) {
  const [tab, setTab] = useState<Tab>('swap')
  const [handoff, setHandoff] = useState<{ fromId: string; amount: string; n: number }>({ fromId: '', amount: '', n: 0 })

  return (
    <div style={{ maxWidth: 640 }} className="space-y-5">
      <div>
        <div className="flex items-center gap-2 flex-wrap">
          <ArrowLeftRight size={20} className="text-[#2dd4bf]" />
          <h2 className="display text-2xl font-bold text-[var(--ink)] tracking-tight">Swap &amp; Bridge</h2>
          <span style={{
            fontSize: 10, fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', padding: '3px 8px', borderRadius: 999,
            background: IS_MAINNET ? 'rgba(52,211,153,0.12)' : 'rgba(251,191,36,0.12)',
            color: IS_MAINNET ? '#34d399' : '#fcd34d',
            border: `1px solid ${IS_MAINNET ? 'rgba(52,211,153,0.3)' : 'rgba(251,191,36,0.3)'}`,
          }}>
            {IS_MAINNET ? 'Mainnet' : 'Testnet'}
          </span>
        </div>
        <p className="text-sm text-[var(--muted)] mt-1.5 leading-relaxed">
          Your savings may be on another chain or in a coin whose price moves. Bring them into USDC, a dollar stablecoin, on Arc,
          and then deposit into your vault. You sign everything in your own wallet, and nothing is ever sent without your click.
        </p>
      </div>

      <div className="grid sm:grid-cols-3 gap-2.5">
        {STEPS.map((s, i) => (
          <div key={s.title} className="rounded-xl p-3" style={{ background: 'rgba(10,16,36,0.7)', border: '1px solid rgba(255,255,255,0.07)' }}>
            <div className="flex items-center gap-2 mb-1">
              <s.icon size={14} className="text-[#60a5fa]" />
              <span className="text-xs font-semibold text-[var(--ink)]">{i + 1}. {s.title}</span>
            </div>
            <p className="text-[11px] leading-relaxed text-[var(--muted)]">{s.text}</p>
          </div>
        ))}
      </div>

      <div className="flex gap-2 flex-wrap" role="tablist">
        {TABS.map(t => (
          <button
            key={t.id} type="button" role="tab" aria-selected={tab === t.id} onClick={() => setTab(t.id)}
            style={pillStyle(tab === t.id)} className="btn-ghost text-sm px-4 py-2"
          >
            {t.label}
          </button>
        ))}
      </div>
      <p className="text-xs text-[var(--muted)] -mt-2">{TABS.find(t => t.id === tab)?.blurb}</p>

      <div className="card card-blue">
        {tab === 'swap' && <SwapTab key={handoff.n} initial={handoff} onGoVaults={() => onNavigate('vaults')} />}
        {tab === 'bridge' && <BridgeTab onSwapInstead={(fromId, amount) => { setHandoff(h => ({ fromId, amount, n: h.n + 1 })); setTab('swap') }} />}
      </div>
    </div>
  )
}
