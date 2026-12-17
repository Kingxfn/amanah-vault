import { useEffect, useState } from 'react'
import { useAccount, useReadContract, useReadContracts } from 'wagmi'
import { ArrowRight, ArrowLeftRight, Gift, PlusCircle, Vault, ShieldCheck, KeyRound, Layers } from 'lucide-react'
import { AMANA_VAULT_ABI, AMANA_VAULT_ADDRESS } from '@/contract'
import { CHAIN_ID, chainName, formatUsdc } from '@/utils'
import { getUsdc } from '@/onchain-facts'
import { BrandMark } from './brand/Logo'
import { DialPattern } from './DialPattern'
import type { Page } from './nav'

const deployed = AMANA_VAULT_ADDRESS !== '0x0000000000000000000000000000000000000000'
const USDC = (getUsdc(CHAIN_ID)?.address ?? '0x3600000000000000000000000000000000000000') as `0x${string}`
const BALANCE_ABI = [{ name: 'balanceOf', type: 'function', stateMutability: 'view', inputs: [{ name: '', type: 'address' }], outputs: [{ name: '', type: 'uint256' }] }] as const

const TICKER = ['NO ADMIN KEYS', 'YOU HOLD THE CONTROL', 'ONE CHECK-IN RESETS THE TIMER', 'BENEFICIARIES CLAIM THEIR OWN SHARE', 'NO YIELD, NO INTEREST', 'BUILT ON ARC']

const CARDS: { id: Page; icon: typeof Vault; title: string; text: string }[] = [
  { id: 'create',  icon: PlusCircle,     title: 'Create a vault', text: 'Pick your beneficiaries, their shares and a check-in period. One transaction.' },
  { id: 'vaults',  icon: Vault,          title: 'My vaults',      text: 'Check in, deposit, withdraw, and see the full history of every vault.' },
  { id: 'swap',    icon: ArrowLeftRight, title: 'Swap',           text: 'Bring any token from any chain into USDC on Arc, then put it in your vault.' },
  { id: 'inherit', icon: Gift,           title: 'Inheritance',    text: 'Named as a beneficiary? See every vault that lists you and claim your share.' },
]

function ago(seconds: number): string {
  if (seconds < 90) return 'just now'
  if (seconds < 5400) return `${Math.round(seconds / 60)} min ago`
  if (seconds < 129600) return `${Math.round(seconds / 3600)} h ago`
  return `${Math.round(seconds / 86400)} d ago`
}

export function GlassDashboard({ onNavigate }: { onNavigate: (p: Page) => void }) {
  const { isConnected } = useAccount()
  const [now, setNow] = useState(() => Math.floor(Date.now() / 1000))
  useEffect(() => { const t = setInterval(() => setNow(Math.floor(Date.now() / 1000)), 30_000); return () => clearInterval(t) }, [])

  const { data: count } = useReadContract({ address: AMANA_VAULT_ADDRESS, abi: AMANA_VAULT_ABI, functionName: 'vaultCount', chainId: CHAIN_ID, query: { enabled: deployed } })
  const { data: held } = useReadContract({ address: USDC, abi: BALANCE_ABI, functionName: 'balanceOf', args: [AMANA_VAULT_ADDRESS], chainId: CHAIN_ID, query: { enabled: deployed } })
  const total = count !== undefined ? Number(count) : null
  const recentIds = total ? Array.from({ length: Math.min(5, total) }, (_, i) => BigInt(total - i)) : []
  const { data: recent } = useReadContracts({
    contracts: recentIds.map(id => ({ address: AMANA_VAULT_ADDRESS, abi: AMANA_VAULT_ABI, functionName: 'vaults' as const, args: [id] as const, chainId: CHAIN_ID })),
    query: { enabled: recentIds.length > 0 },
  })

  const stats = [
    { icon: Layers,      label: 'Vaults created',        value: total !== null ? String(total) : '…' },
    { icon: ShieldCheck, label: 'USDC held in vaults',   value: held !== undefined ? formatUsdc(held) : '…' },
    { icon: KeyRound,    label: 'Admin keys',            value: 'None' },
  ]

  return (
    <div className="space-y-14">
      {/* Hero */}
      <section className="grid lg:grid-cols-[1.08fr_0.92fr] gap-10 items-center" style={{ paddingTop: 18 }}>
        <div className="rise-in space-y-6">
          <span className="glass-pill eyebrow" style={{ color: '#9db6d6' }}><span style={{ width: 6, height: 6, borderRadius: 999, background: '#33B9C2', boxShadow: '0 0 10px #33B9C2' }} />Onchain inheritance on {chainName()}</span>
          <h1 className="display" style={{ fontSize: 'clamp(40px, 6.4vw, 76px)', lineHeight: 1.02, fontWeight: 700, margin: 0, color: '#fff' }}>
            Leave nothing<br />to <span className="grad-text">chance.</span>
          </h1>
          <p style={{ fontSize: 17, lineHeight: 1.6, color: '#9db6d6', maxWidth: 520, margin: 0 }}>
            A vault that holds your USDC and passes it to the people you trust if you stop checking in.
            No admin keys. You stay in control until you do not.
          </p>
          <div className="flex flex-wrap gap-3">
            <button type="button" className="btn-primary" style={{ padding: '0.75rem 1.6rem', fontSize: 16 }} onClick={() => onNavigate('create')}>Create a vault <ArrowRight size={17} style={{ marginLeft: 8 }} /></button>
            <button type="button" className="btn-ghost" style={{ padding: '0.75rem 1.4rem', fontSize: 15 }} onClick={() => onNavigate(isConnected ? 'vaults' : 'howto')}>{isConnected ? 'Open my vaults' : 'How it works'}</button>
          </div>
          <div className="flex flex-wrap gap-2">
            <span className="glass-pill">Non-custodial</span><span className="glass-pill">No admin keys</span><span className="glass-pill">Claim by beneficiaries</span>
          </div>
        </div>

        <div className="card card-blue rise-in" style={{ position: 'relative', aspectRatio: '1 / 1', maxWidth: 480, width: '100%', margin: '0 auto', padding: 0, overflow: 'hidden', animationDelay: '0.1s' }}>
          <div style={{ position: 'absolute', inset: 0, background: 'radial-gradient(60% 60% at 50% 50%, rgba(77,73,213,0.28), transparent 70%)' }} />
          <DialPattern className="absolute" opacity={0.95} />
          <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}><BrandMark size={150} /></div>
          <span className="glass-pill" style={{ position: 'absolute', top: 18, left: 18 }}>Check in</span>
          <span className="glass-pill" style={{ position: 'absolute', top: 26, right: 18 }}>Release window</span>
          <span className="glass-pill" style={{ position: 'absolute', bottom: 22, left: 24 }}>Beneficiaries claim</span>
        </div>
      </section>

      {/* Ticker */}
      <div style={{ overflow: 'hidden', borderTop: '1px solid rgba(255,255,255,0.08)', borderBottom: '1px solid rgba(255,255,255,0.08)', padding: '14px 0', WebkitMaskImage: 'linear-gradient(90deg, transparent, #000 8%, #000 92%, transparent)', maskImage: 'linear-gradient(90deg, transparent, #000 8%, #000 92%, transparent)' }} aria-hidden="true">
        <div className="ticker-track">
          {[0, 1].map(k => (
            <div key={k} style={{ display: 'flex', alignItems: 'center', flexShrink: 0 }}>
              {TICKER.map(t => <span key={t + k} className="eyebrow" style={{ whiteSpace: 'nowrap', padding: '0 22px', color: '#8aa3c2' }}>{t}<span style={{ display: 'inline-block', width: 7, height: 7, marginLeft: 44, background: '#33B9C2', transform: 'rotate(45deg)', boxShadow: '0 0 10px rgba(51,185,194,0.8)' }} /></span>)}
            </div>
          ))}
        </div>
      </div>

      {/* Live numbers */}
      <section className="grid sm:grid-cols-3 gap-4">
        {stats.map(s => (
          <div key={s.label} className="card card-teal lift flex items-center gap-4">
            <span style={{ width: 44, height: 44, borderRadius: 14, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', background: 'linear-gradient(135deg, rgba(77,73,213,0.35), rgba(51,185,194,0.28))', border: '1px solid rgba(255,255,255,0.14)' }}><s.icon size={20} color="#bfe9f0" /></span>
            <div className="min-w-0">
              <div className="display tabular-nums" style={{ fontSize: 28, fontWeight: 700, color: '#fff', lineHeight: 1.1 }}>{s.value}</div>
              <div className="eyebrow" style={{ marginTop: 4 }}>{s.label}</div>
            </div>
          </div>
        ))}
      </section>

      {/* What you can do */}
      <section className="space-y-5">
        <div><div className="eyebrow">What you can do</div><h2 className="display" style={{ fontSize: 30, fontWeight: 700, color: '#fff', margin: '6px 0 0' }}>One place for your vault.</h2></div>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {CARDS.map((c, i) => (
            <button key={c.id} type="button" onClick={() => onNavigate(c.id)} className="card card-blue lift rise-in text-left" style={{ cursor: 'pointer', animationDelay: `${i * 0.07}s`, color: 'inherit', fontFamily: 'inherit' }}>
              <span style={{ width: 42, height: 42, borderRadius: 14, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', background: 'linear-gradient(135deg, rgba(77,73,213,0.45), rgba(51,185,194,0.35))', border: '1px solid rgba(255,255,255,0.16)', marginBottom: 14 }}><c.icon size={19} color="#e7f7fb" /></span>
              <div className="display" style={{ fontSize: 19, fontWeight: 700, color: '#fff' }}>{c.title}</div>
              <p style={{ fontSize: 13, lineHeight: 1.6, color: '#8aa3c2', margin: '8px 0 14px' }}>{c.text}</p>
              <span className="eyebrow" style={{ color: '#5eead4', display: 'inline-flex', alignItems: 'center', gap: 6 }}>Open <ArrowRight size={13} /></span>
            </button>
          ))}
        </div>
      </section>

      {/* Latest vaults */}
      {recentIds.length > 0 && (
        <section className="card card-purple space-y-1">
          <div className="flex items-center justify-between" style={{ marginBottom: 6 }}>
            <div><div className="eyebrow">Recent activity</div><div className="display" style={{ fontSize: 20, fontWeight: 700, color: '#fff', marginTop: 4 }}>Latest vaults on {chainName()}</div></div>
            <span className="glass-pill" style={{ fontSize: 11 }}>updates every 30 s</span>
          </div>
          {recentIds.map((id, i) => {
            const r = recent?.[i]
            const v = r?.status === 'success' ? (r.result as readonly [string, bigint, bigint, bigint, bigint, boolean, boolean]) : null
            const status = !v ? '…' : v[5] ? 'Released' : v[4] > 0n ? 'Release pending' : now > Number(v[1]) + Number(v[2]) ? 'Overdue' : 'Active'
            const color = status === 'Active' ? '#34d399' : status === 'Overdue' ? '#f87171' : status === 'Release pending' ? '#fb923c' : '#94a3b8'
            return (
              <div key={id.toString()} className="grid items-center gap-3" style={{ gridTemplateColumns: 'auto 1fr auto', padding: '12px 4px', borderTop: '1px solid rgba(255,255,255,0.07)' }}>
                <span className="display" style={{ fontWeight: 700, color: '#fff' }}>Vault #{id.toString()}</span>
                <span style={{ fontSize: 12, color: '#6a849f' }}>{v ? `last check-in ${ago(now - Number(v[1]))}` : ''}</span>
                <span style={{ fontSize: 12, fontWeight: 700, color, border: `1px solid ${color}55`, background: `${color}14`, borderRadius: 999, padding: '2px 10px', justifySelf: 'end', whiteSpace: 'nowrap' }}>{status}</span>
              </div>
            )
          })}
        </section>
      )}

      {/* Call to action */}
      <section className="card card-teal text-center space-y-4" style={{ padding: '2.2rem 1.4rem' }}>
        <h2 className="display" style={{ fontSize: 'clamp(26px, 4vw, 38px)', fontWeight: 700, color: '#fff', margin: 0 }}>Protect your USDC for the people you trust.</h2>
        <p style={{ color: '#8aa3c2', margin: '0 auto', maxWidth: 520, fontSize: 15 }}>Start small. Everything stays in your own wallet until a vault is created, and you can check in or withdraw until a release is final.</p>
        <div className="flex justify-center flex-wrap gap-3">
          <button type="button" className="btn-primary" style={{ padding: '0.7rem 1.6rem' }} onClick={() => onNavigate('create')}>Create a vault</button>
          <button type="button" className="btn-ghost" onClick={() => onNavigate('howto')}>How it works</button>
        </div>
      </section>
    </div>
  )
}
