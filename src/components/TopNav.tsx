import { useState } from 'react'
import { useAccount, useConfig, useDisconnect, useReadContract } from 'wagmi'
import { Menu, X } from 'lucide-react'
import { Logo } from './brand/Logo'
import { WalletPicker } from './WalletPicker'
import { NAV, type Page } from './nav'
import { CHAIN_ID, chainName } from '@/utils'
import { getUsdc } from '@/onchain-facts'
import { formatUsdc } from '@/onchain-money'

const IS_MAINNET = import.meta.env.VITE_ARC_MAINNET === 'true'
const USDC_ADDRESS = (getUsdc(CHAIN_ID)?.address ?? '0x3600000000000000000000000000000000000000') as `0x${string}`

const BALANCE_ABI = [{ name: 'balanceOf', type: 'function', stateMutability: 'view', inputs: [{ name: '', type: 'address' }], outputs: [{ name: '', type: 'uint256' }] }] as const

/** The glass bar at the top: logo, the pages, the network, and your wallet. */
export function TopNav({ page, onNavigate }: { page: Page; onNavigate: (p: Page) => void }) {
  const { address, isConnected } = useAccount()
  const { disconnectAsync } = useDisconnect()
  const config = useConfig()
  const [open, setOpen] = useState(false)

  // Ask the wallet to let go, then make sure the app itself does too. Some wallets and
  // embedded previews keep the account permission, which would leave the button stuck.
  async function handleDisconnect(): Promise<void> {
    try { await disconnectAsync() } catch { /* the wallet refused to revoke; fall through to the local reset */ }
    if (config.state.status !== 'disconnected') {
      config.setState(x => ({ ...x, connections: new Map(), current: null, status: 'disconnected' }))
    }
  }

  const { data: usdcRaw } = useReadContract({
    address: USDC_ADDRESS, abi: BALANCE_ABI, functionName: 'balanceOf',
    args: [address ?? '0x0000000000000000000000000000000000000000'], chainId: CHAIN_ID,
    query: { enabled: isConnected && !!address },
  })
  const short = address ? `${address.slice(0, 6)}…${address.slice(-4)}` : ''
  const go = (p: Page) => { onNavigate(p); setOpen(false) }

  const pill = (active: boolean): React.CSSProperties => ({
    position: 'relative', display: 'inline-flex', alignItems: 'center', gap: 6, padding: '7px 12px', borderRadius: 999,
    fontSize: 13, fontWeight: 600, fontFamily: 'inherit', cursor: 'pointer', whiteSpace: 'nowrap', transition: 'background 0.2s, color 0.2s, border-color 0.2s',
    color: active ? '#fff' : '#9db6d6',
    background: active ? 'linear-gradient(135deg, rgba(77,73,213,0.50), rgba(51,185,194,0.38))' : 'transparent',
    border: `1px solid ${active ? 'rgba(143,139,255,0.45)' : 'transparent'}`,
    boxShadow: active ? '0 4px 20px rgba(77,73,213,0.30), inset 0 1px 0 rgba(255,255,255,0.18)' : 'none',
  })
  const badge = <span style={{ fontSize: 9, fontWeight: 800, letterSpacing: '0.06em', textTransform: 'uppercase', padding: '1px 5px', borderRadius: 999, background: 'rgba(51,185,194,0.18)', color: '#5eead4', border: '1px solid rgba(51,185,194,0.35)' }}>New</span>

  return (
    <header style={{ position: 'sticky', top: 0, zIndex: 40, padding: '12px 14px 0' }}>
      <div style={{
        maxWidth: 1180, margin: '0 auto', display: 'flex', alignItems: 'center', gap: 14, padding: '8px 12px 8px 16px', borderRadius: 20,
        background: 'linear-gradient(145deg, rgba(20,28,64,0.62), rgba(10,15,38,0.55))',
        border: '1px solid rgba(255,255,255,0.11)', backdropFilter: 'blur(24px) saturate(160%)', WebkitBackdropFilter: 'blur(24px) saturate(160%)',
        boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.10), 0 14px 44px rgba(2,5,20,0.50)',
      }}>
        <button type="button" onClick={() => go('summary')} aria-label="AmanahVault home" style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer', flexShrink: 0 }}>
          <span className="hidden sm:inline-flex"><Logo size={34} /></span>
          <span className="inline-flex sm:hidden"><Logo size={34} wordmark={false} /></span>
        </button>

        <nav className="hidden lg:flex" style={{ flex: 1, justifyContent: 'center', gap: 2 }} aria-label="Pages">
          {NAV.map(item => (
            <button key={item.id} type="button" onClick={() => go(item.id)} style={pill(page === item.id)} aria-current={page === item.id ? 'page' : undefined}>
              {item.label}{item.badge && badge}
            </button>
          ))}
        </nav>
        <div className="lg:hidden" style={{ flex: 1 }} />

        <span className="hidden sm:inline-flex items-center" style={{
          gap: 0, borderRadius: 999, overflow: 'hidden', flexShrink: 0,
          border: '1px solid rgba(255,255,255,0.11)', background: 'rgba(255,255,255,0.04)',
        }}>
          <span style={{
            fontSize: 11, fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', padding: '6px 11px',
            background: IS_MAINNET ? 'rgba(52,211,153,0.12)' : 'rgba(251,191,36,0.12)', color: IS_MAINNET ? '#34d399' : '#fcd34d',
          }}>{chainName()}</span>
          {isConnected && usdcRaw !== undefined && (
            <span className="hidden md:inline" style={{ fontSize: 12, fontWeight: 600, padding: '6px 11px', color: '#5eead4', whiteSpace: 'nowrap' }}>{formatUsdc(usdcRaw)} USDC</span>
          )}
          {isConnected && (
            <span className="hidden 2xl:inline" style={{ fontSize: 11, fontFamily: 'JetBrains Mono, monospace', color: '#8aa3c2', padding: '6px 11px', whiteSpace: 'nowrap', borderLeft: '1px solid rgba(255,255,255,0.09)' }}>{short}</span>
          )}
        </span>

        {isConnected ? (
          <button type="button" onClick={() => void handleDisconnect()} className="btn-ghost" style={{ minHeight: 36, padding: '4px 14px', fontSize: 13, borderRadius: 999 }}>Disconnect</button>
        ) : (
          <WalletPicker />
        )}

        <button type="button" className="inline-flex lg:hidden items-center justify-center" onClick={() => setOpen(o => !o)} aria-label={open ? 'Close menu' : 'Open menu'} aria-expanded={open}
          style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.11)', borderRadius: 12, width: 38, height: 38, color: '#b8cfeb', cursor: 'pointer' }}>
          {open ? <X size={18} /> : <Menu size={18} />}
        </button>
      </div>

      {open && (
        <div className="lg:hidden" style={{
          maxWidth: 1180, margin: '8px auto 0', padding: 10, borderRadius: 18, display: 'grid', gap: 4,
          background: 'linear-gradient(145deg, rgba(20,28,64,0.88), rgba(10,15,38,0.86))', border: '1px solid rgba(255,255,255,0.11)',
          backdropFilter: 'blur(24px)', WebkitBackdropFilter: 'blur(24px)', boxShadow: '0 18px 50px rgba(2,5,20,0.6)',
        }}>
          {NAV.map(item => (
            <button key={item.id} type="button" onClick={() => go(item.id)} style={{ ...pill(page === item.id), justifyContent: 'flex-start', padding: '11px 14px', fontSize: 14, borderRadius: 12 }}>
              <item.icon size={16} /> {item.label}{item.badge && badge}
            </button>
          ))}
        </div>
      )}
    </header>
  )
}
