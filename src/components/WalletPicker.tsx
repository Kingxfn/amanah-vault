import { useEffect, useRef, useState } from 'react'
import { useConnect, type Connector } from 'wagmi'
import { ChevronDown, Wallet } from 'lucide-react'

/**
 * "Connect Wallet" with a list of every wallet found in the browser (MetaMask, OKX, Rabby, ...).
 * Wallets announce themselves separately (EIP-6963), so picking one connects that exact wallet
 * instead of whichever one happened to claim window.ethereum first.
 */
export function WalletPicker() {
  const { connectors, connect, isPending, error, reset } = useConnect()
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)

  // Wallets that announced themselves have their own id (for example io.metamask). The generic
  // "injected" entry is only a fallback for older wallets that do not announce.
  const announced = connectors.filter(c => c.id !== 'injected')
  const generic = connectors.find(c => c.id === 'injected')
  // Only offer the fallback when the browser really has a wallet; otherwise show install help.
  const hasLegacyWallet = typeof window !== 'undefined' && Boolean((window as unknown as { ethereum?: unknown }).ethereum)
  const options: Connector[] = announced.length > 0 ? announced : generic && hasLegacyWallet ? [generic] : []

  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent | TouchEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false) }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('touchstart', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('touchstart', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  function pick(connector: Connector) {
    connect({ connector }, { onSuccess: () => setOpen(false) })
  }

  return (
    <div ref={rootRef} style={{ position: 'relative' }}>
      <button
        type="button"
        onClick={() => { reset(); setOpen(o => !o) }}
        disabled={isPending}
        aria-haspopup="listbox"
        aria-expanded={open}
        style={{
          background: 'linear-gradient(135deg,#4D49D5,#33B9C2)',
          border: 'none', borderRadius: 999, padding: '8px 16px', whiteSpace: 'nowrap',
          fontSize: 13, fontWeight: 600, color: '#fff',
          cursor: isPending ? 'not-allowed' : 'pointer',
          opacity: isPending ? 0.6 : 1,
          fontFamily: 'inherit',
          boxShadow: '0 4px 18px rgba(77,73,213,0.40), inset 0 1px 0 rgba(255,255,255,0.22)',
          display: 'flex', alignItems: 'center', gap: 6,
        }}
      >
        {isPending ? 'Connecting…' : <>Connect<span className="hidden min-[420px]:inline">&nbsp;Wallet</span></>}
        {!isPending && <ChevronDown size={14} />}
      </button>

      {open && (
        <div
          role="listbox"
          style={{
            position: 'absolute', right: 0, top: 'calc(100% + 8px)', zIndex: 60,
            width: 250, maxWidth: 'calc(100vw - 24px)',
            background: 'rgba(10,16,36,0.98)', border: '1px solid rgba(255,255,255,0.12)',
            borderRadius: 12, padding: 6, boxShadow: '0 16px 40px rgba(0,0,0,0.5)',
          }}
        >
          <p style={{ margin: '6px 8px 8px', fontSize: 11, color: '#6a849f', letterSpacing: '0.06em', textTransform: 'uppercase' }}>
            Choose a wallet
          </p>

          {options.length === 0 ? (
            <p style={{ margin: '4px 8px 8px', fontSize: 12, color: '#b8cfeb', lineHeight: 1.5 }}>
              No wallet found in this browser. Install MetaMask or OKX Wallet, then reload this page.
            </p>
          ) : (
            options.map(c => (
              <button
                key={c.uid}
                type="button"
                role="option"
                aria-selected={false}
                onClick={() => pick(c)}
                style={{
                  width: '100%', display: 'flex', alignItems: 'center', gap: 10,
                  background: 'transparent', border: 'none', borderRadius: 8, padding: '9px 8px',
                  color: '#eef4ff', fontSize: 13, fontWeight: 500, cursor: 'pointer', fontFamily: 'inherit', textAlign: 'left',
                }}
                onMouseEnter={e => { e.currentTarget.style.background = 'rgba(255,255,255,0.07)' }}
                onMouseLeave={e => { e.currentTarget.style.background = 'transparent' }}
              >
                {c.icon ? (
                  <img src={c.icon} alt="" width={22} height={22} style={{ borderRadius: 6, flexShrink: 0 }} />
                ) : (
                  <Wallet size={20} style={{ flexShrink: 0, color: '#6a849f' }} />
                )}
                <span>{c.id === 'injected' ? 'Browser wallet' : c.name}</span>
              </button>
            ))
          )}

          {error && (
            <p style={{ margin: '6px 8px 4px', fontSize: 12, color: '#fca5a5' }}>
              {/reject|denied|cancel/i.test(error.message) ? 'Connection cancelled.' : 'Could not connect. Try again.'}
            </p>
          )}
        </div>
      )}
    </div>
  )
}
