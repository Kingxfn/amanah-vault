import { useState } from 'react'
import { motion } from 'framer-motion'
import { ExternalLink } from 'lucide-react'
import { Sidebar, MobileNav, type Page } from './components/Sidebar'
import { WalletBar } from './components/WalletBar'
import { DashboardPage } from './components/pages/DashboardPage'
import { HowItWorksPage } from './components/pages/HowItWorksPage'
import { MyVaults } from './components/MyVaults'
import { CreateVaultForm } from './components/CreateVaultForm'
import { ReleasePage } from './components/ReleasePage'
import { ChainGuard } from './components/ChainGuard'
import { addressExplorerUrl, chainName, CHAIN_ID } from './utils'
import { AMANA_VAULT_ADDRESS } from './contract'
import { getUsdc } from './onchain-facts'

const USDC_ADDRESS = (getUsdc(CHAIN_ID)?.address ?? '0x3600000000000000000000000000000000000000') as `0x${string}`
const contractIsDeployed = AMANA_VAULT_ADDRESS !== '0x0000000000000000000000000000000000000000'
const NETWORK_LABEL = chainName()

const PAGE_WIDTH: Record<Page, number> = {
  summary: 1120,
  vaults: 820,
  create: 820,
  release: 820,
  howto: 820,
}

export default function App() {
  const [page, setPage] = useState<Page>('summary')

  return (
    <div style={{ minHeight: '100dvh', color: '#eef4ff', position: 'relative' }}>
      {/* Ambient background: aurora + grid. pointer-events none, sits behind everything. */}
      <div className="bg-ambient" aria-hidden="true">
        <div className="blob blob-a" />
        <div className="blob blob-b" />
        <div className="blob blob-c" />
        <div className="grid" />
      </div>

      <div style={{ position: 'relative', zIndex: 1, display: 'flex', minHeight: '100dvh' }}>
        {/* Desktop sidebar */}
        <div className="md:flex hidden" style={{ flexShrink: 0, position: 'sticky', top: 0, height: '100dvh' }}>
          <Sidebar page={page} onNavigate={setPage} />
        </div>

        {/* Main column */}
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0 }}>
          <div className="md:hidden">
            <MobileNav page={page} onNavigate={setPage} />
          </div>

          <WalletBar />

          {!contractIsDeployed && (
            <div
              style={{
                margin: '16px 20px 0', borderRadius: 12,
                border: '1px solid rgba(245,158,11,0.30)', background: 'rgba(245,158,11,0.08)',
                padding: '10px 14px', fontSize: 13, color: '#fcd34d',
              }}
            >
              Contract not deployed. Set <code className="mono">VITE_VAULT_ADDRESS</code> in <code className="mono">.env</code>.
            </div>
          )}

          <main
            style={{
              flex: 1, width: '100%', margin: '0 auto',
              maxWidth: PAGE_WIDTH[page], padding: '28px 20px 48px',
            }}
          >
            <motion.div
              key={page}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
            >
              {page === 'summary' && <DashboardPage onNavigate={setPage} />}
              {page === 'vaults' && <ChainGuard><MyVaults /></ChainGuard>}
              {page === 'create' && (
                <ChainGuard>
                  <div style={{ maxWidth: 560 }}>
                    <span className="eyebrow"><span className="dot" /> New vault</span>
                    <h2
                      className="display"
                      style={{ margin: '14px 0 6px', fontSize: 'clamp(1.6rem, 4vw, 2.1rem)', fontWeight: 800, color: '#f4f8ff', letterSpacing: '-0.03em' }}
                    >
                      Create a vault
                    </h2>
                    <p style={{ fontSize: 13.5, color: '#8fa6c4', margin: '0 0 20px', lineHeight: 1.7 }} className="text-pretty">
                      Set your beneficiaries, shares, check-in interval and release delay. The vault is created onchain immediately.
                    </p>
                    <div className="card card-blue">
                      <CreateVaultForm onCreated={() => setPage('vaults')} />
                    </div>
                  </div>
                </ChainGuard>
              )}
              {page === 'release' && <ChainGuard><ReleasePage /></ChainGuard>}
              {page === 'howto' && <HowItWorksPage />}
            </motion.div>
          </main>

          <footer style={{ borderTop: '1px solid rgba(120,160,255,0.12)', padding: '14px 20px', fontSize: 11.5, color: '#5d7592' }}>
            <div
              style={{
                maxWidth: PAGE_WIDTH[page], margin: '0 auto', display: 'flex', flexWrap: 'wrap',
                gap: 10, alignItems: 'center', justifyContent: 'space-between',
              }}
            >
              <span>Unaudited. Use small amounts. Not a legal will.</span>
              <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
                {contractIsDeployed && (
                  <a
                    href={addressExplorerUrl(AMANA_VAULT_ADDRESS)}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{ display: 'inline-flex', alignItems: 'center', gap: 4, color: '#8fa6c4', textDecoration: 'none' }}
                  >
                    <ExternalLink size={11} /> Contract
                  </a>
                )}
                <span>{NETWORK_LABEL} · USDC {USDC_ADDRESS.slice(0, 6)}…{USDC_ADDRESS.slice(-4)}</span>
              </div>
            </div>
          </footer>
        </div>
      </div>
    </div>
  )
}
