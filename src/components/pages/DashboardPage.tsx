import { useAccount, useReadContract } from 'wagmi'
import { motion } from 'framer-motion'
import {
  PlusCircle, Vault, Search, Layers, Coins, ShieldCheck, KeyRound,
  CheckCircle2, Clock, Send, ArrowRight,
} from 'lucide-react'
import { AMANA_VAULT_ADDRESS, AMANA_VAULT_ABI } from '@/contract'
import { CHAIN_ID, chainName } from '@/utils'
import { Hero3D } from '../three/Hero3D'
import { TiltCard } from '../TiltCard'
import { CountUp } from '../CountUp'
import { LifecycleStrip } from './LifecycleStrip'
import type { Page } from '../Sidebar'

const contractIsDeployed = AMANA_VAULT_ADDRESS !== '0x0000000000000000000000000000000000000000'

const fade = (i: number) => ({
  initial: { opacity: 0, y: 16 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.5, delay: 0.06 * i, ease: [0.22, 1, 0.36, 1] as const },
})

const STEPS = [
  { icon: PlusCircle,   title: 'Create a vault',   accent: 'blue' as const,
    desc: 'Add beneficiary addresses, percentage shares that total 100%, a check-in period and a release delay.' },
  { icon: Send,         title: 'Deposit USDC',     accent: 'teal' as const,
    desc: 'Approve and deposit at any time. Each vault keeps its own balance, funds are never pooled.' },
  { icon: CheckCircle2, title: 'Check in',         accent: 'purple' as const,
    desc: 'Any check-in, on any day, restarts the full timer. Only a full period with no check-in makes a vault releasable.' },
  { icon: Clock,        title: 'Release and claim', accent: 'blue' as const,
    desc: 'Anyone can start a release once overdue. The owner can cancel by checking in. After the delay, anyone can finalize and beneficiaries claim. The caller receives nothing.' },
]

export function DashboardPage({ onNavigate }: { onNavigate: (p: Page) => void }) {
  const { isConnected } = useAccount()
  const { data: vaultCount } = useReadContract({
    address: AMANA_VAULT_ADDRESS,
    abi: AMANA_VAULT_ABI,
    functionName: 'vaultCount',
    chainId: CHAIN_ID,
    query: { enabled: contractIsDeployed },
  })
  const total = contractIsDeployed && vaultCount !== undefined ? <CountUp value={Number(vaultCount)} /> : '—'

  return (
    <div style={{ width: '100%' }}>
      {/* Hero */}
      <section
        style={{
          display: 'grid', gap: 8, alignItems: 'center', marginBottom: 40,
          gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
        }}
      >
        <motion.div {...fade(0)} style={{ minWidth: 0, order: 1 }}>
          <span className="eyebrow"><span className="dot" /> USDC Dead-Man's Switch</span>
          <h1
            className="display"
            style={{ fontSize: 'clamp(2.1rem, 5vw, 3.5rem)', fontWeight: 800, lineHeight: 1.05, margin: '18px 0 16px', color: '#f4f8ff' }}
          >
            Protect your USDC<br />
            <span className="grad-brand">with AmanahVault</span>
          </h1>
          <p style={{ color: '#8fa6c4', fontSize: 15, lineHeight: 1.75, margin: '0 0 22px', maxWidth: 460 }} className="text-pretty">
            Deposit USDC, set your beneficiaries and choose a period. Check in once within that period and your timer restarts.
            Only if the entire period passes with no check-in can anyone start a release, and the owner still has a delay window to cancel before funds are distributed.
          </p>

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 26 }}>
            {[
              { i: ShieldCheck, t: 'Non-custodial' },
              { i: KeyRound,    t: 'No admin keys' },
              { i: Coins,       t: 'Pull-claim payouts' },
            ].map(({ i: Icon, t }) => (
              <span
                key={t}
                style={{
                  display: 'inline-flex', alignItems: 'center', gap: 7, fontSize: 12.5, color: '#b8cfeb',
                  padding: '6px 12px', borderRadius: 999,
                  background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(120,160,255,0.18)',
                }}
              >
                <Icon size={13} color="#5fa2ff" /> {t}
              </span>
            ))}
          </div>

          {isConnected ? (
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <button className="btn-primary" onClick={() => onNavigate('create')} style={{ gap: 8 }}>
                <PlusCircle size={16} /> New Vault <ArrowRight size={15} />
              </button>
              <button className="btn-ghost" onClick={() => onNavigate('vaults')} style={{ gap: 8 }}>
                <Vault size={15} /> My Vaults
              </button>
              <button className="btn-ghost" onClick={() => onNavigate('release')} style={{ gap: 8 }}>
                <Search size={15} /> Vault Lookup
              </button>
            </div>
          ) : (
            <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
              <p style={{ fontSize: 13.5, color: '#8fa6c4', margin: 0 }}>Connect your wallet above to get started.</p>
              <button className="btn-ghost" onClick={() => onNavigate('release')} style={{ gap: 8 }}>
                <Search size={15} /> Look up a vault
              </button>
            </div>
          )}
        </motion.div>

        <motion.div {...fade(2)} style={{ minWidth: 0, order: 0 }}>
          <Hero3D height="clamp(300px, 46vw, 480px)" />
        </motion.div>
      </section>

      {/* Live stats */}
      <section style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: 14, marginBottom: 44 }}>
        {[
          { icon: Layers,      label: 'Total vaults', value: total,          accent: 'blue' as const,   color: '#7fb0ff' },
          { icon: Coins,       label: 'Asset',        value: 'USDC',         accent: 'teal' as const,   color: '#5eead4' },
          { icon: ShieldCheck, label: 'Network',      value: chainName(),    accent: 'purple' as const, color: '#b69bff' },
          { icon: KeyRound,    label: 'Admin keys',   value: 'None',         accent: 'blue' as const,   color: '#7fb0ff' },
        ].map(({ icon: Icon, label, value, accent, color }, i) => (
          <motion.div key={label} {...fade(i + 3)}>
            <TiltCard accent={accent}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
                <Icon size={16} color={color} />
                <span className="label-sm">{label}</span>
              </div>
              <div
                className="display tabular-nums"
                style={{ fontSize: 26, fontWeight: 800, color, letterSpacing: '-0.02em' }}
              >
                {value}
              </div>
            </TiltCard>
          </motion.div>
        ))}
      </section>

      {/* 3D story: wallet → vault → locked */}
      <section style={{ marginBottom: 44 }}>
        <h2 className="display" style={{ fontSize: 22, fontWeight: 700, color: '#f4f8ff', margin: '0 0 6px', letterSpacing: '-0.02em' }}>
          See it in action
        </h2>
        <p style={{ margin: '0 0 16px', fontSize: 13.5, color: '#8fa6c4', maxWidth: 560, lineHeight: 1.65 }} className="text-pretty">
          USDC leaves your wallet, goes into your vault and the door locks. It only reaches your beneficiaries if a full period passes with no check-in.
        </p>
        <div className="card card-blue" style={{ padding: 0, overflow: 'hidden' }}>
          <Hero3D variant="story" height="clamp(320px, 44vw, 480px)" />
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 14 }}>
          {['Deposit USDC', 'Vault locks', 'Check in to keep it locked'].map((t, i) => (
            <span
              key={t}
              style={{
                display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 12.5, color: '#b8cfeb',
                padding: '6px 12px', borderRadius: 999,
                background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(120,160,255,0.18)',
              }}
            >
              <span className="mono" style={{ color: '#5eead4', fontSize: 11 }}>0{i + 1}</span> {t}
            </span>
          ))}
        </div>
      </section>

      <LifecycleStrip />

      {/* How it works */}
      <section>
        <h2 className="display" style={{ fontSize: 22, fontWeight: 700, color: '#f4f8ff', margin: '0 0 16px', letterSpacing: '-0.02em' }}>
          How it works
        </h2>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))', gap: 14 }}>
          {STEPS.map(({ icon: Icon, title, desc, accent }, i) => (
            <motion.div
              key={title}
              initial={{ opacity: 0, y: 26 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: '-40px' }}
              transition={{ duration: 0.55, delay: 0.09 * i, ease: [0.22, 1, 0.36, 1] }}
            >
              <TiltCard accent={accent} className="h-full">
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
                  <span
                    style={{
                      width: 40, height: 40, borderRadius: 12, display: 'grid', placeItems: 'center',
                      background: 'linear-gradient(135deg, rgba(52,224,196,0.16), rgba(109,69,242,0.22))',
                      border: '1px solid rgba(120,160,255,0.22)',
                    }}
                  >
                    <Icon size={18} color="#9cc3ff" />
                  </span>
                  <span className="mono" style={{ fontSize: 12, color: '#4e6684' }}>0{i + 1}</span>
                </div>
                <div style={{ fontSize: 15, fontWeight: 700, color: '#f4f8ff', marginBottom: 6 }}>{title}</div>
                <p style={{ margin: 0, fontSize: 13, color: '#8fa6c4', lineHeight: 1.65 }} className="text-pretty">{desc}</p>
              </TiltCard>
            </motion.div>
          ))}
        </div>
      </section>
    </div>
  )
}
