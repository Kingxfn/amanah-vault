import { readVaultFromUrl } from './share'
import { lazy, Suspense, useState } from 'react'
import { ExternalLink, PlusCircle, BookOpen, Send, CheckCircle2, Zap, Shield } from 'lucide-react'
import { TopNav } from './components/TopNav'
import { GlassDashboard } from './components/GlassDashboard'
import type { Page } from './components/nav'
import { MyVaults } from './components/MyVaults'
import { CreateVaultForm } from './components/CreateVaultForm'
import { ReleasePage } from './components/ReleasePage'
import { InheritancePage } from './components/InheritancePage'
import { ChainGuard } from './components/ChainGuard'
import { addressExplorerUrl, chainName } from './utils'
import { AMANA_VAULT_ADDRESS } from './contract'
import { getUsdc } from './onchain-facts'
import { CHAIN_ID } from './utils'

// Circle's App Kit is large, so it only loads when someone opens Swap.
const SwapBridgePage = lazy(() => import('./components/swapbridge/SwapBridgePage').then(m => ({ default: m.SwapBridgePage })))

const NETWORK_LABEL = chainName()

const USDC_ADDRESS = (getUsdc(CHAIN_ID)?.address ?? '0x3600000000000000000000000000000000000000') as `0x${string}`
const contractIsDeployed = AMANA_VAULT_ADDRESS !== '0x0000000000000000000000000000000000000000'

// ─── Shared inline-style helpers ──────────────────────────────────────────────
const glowCard = (accent: 'blue' | 'purple' | 'teal'): React.CSSProperties => {
  const map = {
    blue:   { border: 'rgba(59,130,246,0.30)',  glow: 'rgba(59,130,246,0.12)' },
    purple: { border: 'rgba(139,92,246,0.30)',  glow: 'rgba(139,92,246,0.12)' },
    teal:   { border: 'rgba(20,184,166,0.30)',  glow: 'rgba(20,184,166,0.12)' },
  }[accent]
  return {
    background: 'rgba(13,22,50,0.90)',
    backdropFilter: 'blur(20px)',
    WebkitBackdropFilter: 'blur(20px)',
    border: `1px solid ${map.border}`,
    borderRadius: 16,
    padding: '16px 20px',
    boxShadow: `0 0 0 1px ${map.border}, 0 8px 32px ${map.glow}`,
  }
}

// ─── Root App ─────────────────────────────────────────────────────────────────
export default function App() {
  // A link like /?vault=6 opens Vault Lookup with that vault already searched.
  const [lookupId, setLookupId] = useState<bigint | null>(() => readVaultFromUrl())
  const [page, setPage] = useState<Page>(() => (readVaultFromUrl() !== null ? 'release' : 'summary'))

  return (
    <div style={{ minHeight: '100dvh', color: '#eef4ff', position: 'relative' }}>
      <div className="bg-grid" aria-hidden="true" />
      <div style={{ position: 'relative', zIndex: 1, display: 'flex', flexDirection: 'column', minHeight: '100dvh' }}>
        <TopNav page={page} onNavigate={setPage} />

        {/* Undeployed banner */}
        {!contractIsDeployed && (
          <div style={{
            margin: '16px 20px 0',
            borderRadius: 12,
            border: '1px solid rgba(245,158,11,0.30)',
            background: 'rgba(245,158,11,0.08)',
            padding: '10px 14px',
            fontSize: 13, color: '#fcd34d',
          }}>
            Contract not deployed — set{' '}
            <code style={{ background: 'rgba(245,158,11,0.15)', padding: '1px 5px', borderRadius: 4, fontSize: 11 }}>
              VITE_VAULT_ADDRESS
            </code>{' '}
            in{' '}
            <code style={{ background: 'rgba(245,158,11,0.15)', padding: '1px 5px', borderRadius: 4, fontSize: 11 }}>
              .env
            </code>.
          </div>
        )}

        {/* Page content */}
        <main style={{
          flex: 1,
          padding: '28px 20px 56px',
          maxWidth: page === 'summary' ? 1180 : 780, width: '100%', margin: '0 auto',
        }}>
          {page === 'summary' && <GlassDashboard onNavigate={setPage} />}
          {page === 'vaults'  && <ChainGuard><MyVaults onOpenLookup={id => { setLookupId(id); setPage('release') }} /></ChainGuard>}
          {page === 'create'  && (
            <ChainGuard>
              <div style={{ maxWidth: 540 }}>
                <h2 style={{ margin: '0 0 6px', fontSize: 22, fontWeight: 800, color: '#eef4ff' }}
                    className="display tracking-tight">
                  Create a vault
                </h2>
                <p style={{ fontSize: 13, color: '#6a849f', marginBottom: 20 }}>
                  Set your beneficiaries, shares, and check-in interval. The vault is created onchain immediately.
                </p>
                <div style={{ ...glowCard('blue') }}>
                  <CreateVaultForm
                    onOpenLookup={id => { setLookupId(id); setPage('release') }}
                    onGoVaults={() => setPage('vaults')}
                  />
                </div>
              </div>
            </ChainGuard>
          )}
          {page === 'inherit' && <ChainGuard><InheritancePage /></ChainGuard>}
          {page === 'swap'    && (
            <Suspense fallback={<p style={{ fontSize: 13, color: '#6a849f' }}>Loading Swap…</p>}>
              <SwapBridgePage onNavigate={setPage} />
            </Suspense>
          )}
          {page === 'release' && <ChainGuard><ReleasePage key={lookupId?.toString() ?? 'none'} initialVaultId={lookupId ?? undefined} /></ChainGuard>}
          {page === 'howto'   && <HowItWorksPage />}
        </main>

        {/* Footer */}
        <footer style={{
          borderTop: '1px solid rgba(255,255,255,0.07)',
          padding: '16px 20px',
          fontSize: 11, color: '#5d7794',
        }}>
          <div style={{
            maxWidth: 1180, margin: '0 auto',
            display: 'flex', flexWrap: 'wrap', gap: 10,
            alignItems: 'center', justifyContent: 'space-between',
          }}>
            <span>AmanahVault · onchain inheritance for USDC on Arc</span>
            <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
              {contractIsDeployed && (
                <a
                  href={addressExplorerUrl(AMANA_VAULT_ADDRESS)}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{ display: 'flex', alignItems: 'center', gap: 4, color: '#6a849f', textDecoration: 'none' }}
                >
                  <ExternalLink size={10} />
                  Contract
                </a>
              )}
              <span>{NETWORK_LABEL} · USDC {USDC_ADDRESS.slice(0, 6)}…{USDC_ADDRESS.slice(-4)}</span>
            </div>
          </div>
        </footer>
      </div>
    </div>
  )
}

// ─── How it works full page ───────────────────────────────────────────────────
function HowItWorksPage() {
  const steps = [
    {
      title: 'Create a vault',
      desc: 'Call createVault() with your beneficiary addresses, their percentage shares (must total 100%), and your preferred check-in interval (1 day to 1 year).',
      accent: 'blue' as const,
      icon: <PlusCircle size={20} color="#3b82f6" />,
    },
    {
      title: 'Deposit USDC',
      desc: 'Approve and deposit any amount of USDC. The balance is tracked per-vault — no pooling, no mixing. You can deposit multiple times.',
      accent: 'teal' as const,
      icon: <Send size={20} color="#14b8a6" />,
    },
    {
      title: 'Check in before your deadline',
      desc: 'Call checkIn() at any point before the period expires. Any check-in restarts the full timer. If the entire period passes with no check-in, anyone can trigger the release — but only listed beneficiaries can claim funds.',
      accent: 'purple' as const,
      icon: <CheckCircle2 size={20} color="#8b5cf6" />,
    },
    {
      title: 'Start release (step 1 of 2)',
      desc: 'Once overdue, anyone can call startRelease(). The owner then has a release delay window — set at vault creation — to cancel by checking in. The caller receives nothing.',
      accent: 'blue' as const,
      icon: <Zap size={20} color="#3b82f6" />,
    },
    {
      title: 'Finalize release (step 2 of 2)',
      desc: 'After the release delay expires with no cancellation, anyone can call finalizeRelease() to permanently allocate funds to beneficiaries. This is irreversible. The caller receives nothing.',
      accent: 'blue' as const,
      icon: <Zap size={20} color="#f87171" />,
    },
    {
      title: 'Claim your share',
      desc: 'Each beneficiary independently calls claim() to pull their USDC. There is no admin key — no one can freeze or redirect funds once the vault is created.',
      accent: 'teal' as const,
      icon: <BookOpen size={20} color="#14b8a6" />,
    },
    {
      title: 'Withdraw (owner only)',
      desc: 'While the vault is active and not yet released, the owner can withdraw the full balance at any time using withdraw().',
      accent: 'purple' as const,
      icon: <Shield size={20} color="#8b5cf6" />,
    },
  ]

  return (
    <div style={{ maxWidth: 640 }}>
      <h2 className="display tracking-tight"
          style={{ margin: '0 0 6px', fontSize: 22, fontWeight: 800, color: '#eef4ff' }}>
        How it works
      </h2>
      <p style={{ fontSize: 13, color: '#6a849f', marginBottom: 24, lineHeight: 1.65 }}>
        AmanahVault is a non-custodial, multi-tenant USDC vault on {NETWORK_LABEL}.
        No admin keys, no upgradeability, no proxies.
      </p>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        {steps.map((step, i) => (
          <div key={i} style={{
            ...glowCard(step.accent),
            display: 'flex', gap: 16, alignItems: 'flex-start',
            padding: '16px 20px',
          }}>
            <div style={{
              flexShrink: 0,
              width: 38, height: 38, borderRadius: '50%',
              background: step.accent === 'blue'
                ? 'rgba(59,130,246,0.14)'
                : step.accent === 'teal'
                ? 'rgba(20,184,166,0.14)'
                : 'rgba(139,92,246,0.14)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              position: 'relative',
            }}>
              {step.icon}
              <span style={{
                position: 'absolute', top: -4, right: -4,
                width: 16, height: 16, borderRadius: '50%',
                background: 'linear-gradient(135deg,#3b82f6,#8b5cf6)',
                fontSize: 9, fontWeight: 700, color: '#fff',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
              }}>
                {i + 1}
              </span>
            </div>
            <div>
              <div style={{ fontSize: 14, fontWeight: 700, color: '#eef4ff', marginBottom: 5 }}>{step.title}</div>
              <p style={{ margin: 0, fontSize: 13, color: '#6a849f', lineHeight: 1.65 }}>{step.desc}</p>
            </div>
          </div>
        ))}
      </div>

    </div>
  )
}
