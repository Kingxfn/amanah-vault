import { useAccount, useConnect, useDisconnect, useReadContract } from 'wagmi'
import { injected } from 'wagmi/connectors'
import { Wallet, LogOut } from 'lucide-react'
import { getUsdc } from '@/onchain-facts'
import { formatUsdc } from '@/onchain-money'
import { CHAIN_ID, chainName } from '@/utils'

const USDC_ADDRESS = (getUsdc(CHAIN_ID)?.address ?? '0x3600000000000000000000000000000000000000') as `0x${string}`
const NETWORK_LABEL = chainName()
const IS_MAINNET = import.meta.env.VITE_ARC_MAINNET === 'true'

const BALANCE_ABI = [{
  name: 'balanceOf', type: 'function', stateMutability: 'view',
  inputs: [{ name: '', type: 'address' }],
  outputs: [{ name: '', type: 'uint256' }],
}] as const

export function WalletBar() {
  const { address, isConnected } = useAccount()
  const { connect, isPending } = useConnect()
  const { disconnect } = useDisconnect()

  const { data: usdcRaw } = useReadContract({
    address: USDC_ADDRESS,
    abi: BALANCE_ABI,
    functionName: 'balanceOf',
    args: [address ?? '0x0000000000000000000000000000000000000000'],
    chainId: CHAIN_ID,
    query: { enabled: isConnected && !!address, refetchInterval: 15_000 },
  })

  const short = address ? `${address.slice(0, 6)}…${address.slice(-4)}` : ''
  const balance = usdcRaw !== undefined ? formatUsdc(usdcRaw) : null
  const net = IS_MAINNET
    ? { bg: 'rgba(52,224,196,0.10)', fg: '#5eead4', bd: 'rgba(52,224,196,0.30)', dot: '#34e0c4' }
    : { bg: 'rgba(245,185,66,0.10)', fg: '#fcd34d', bd: 'rgba(245,185,66,0.30)', dot: '#f5b942' }

  return (
    <div
      style={{
        position: 'sticky', top: 0, zIndex: 40,
        background: 'linear-gradient(180deg, rgba(7,11,28,0.92), rgba(7,11,28,0.72))',
        borderBottom: '1px solid rgba(120,160,255,0.12)',
        backdropFilter: 'blur(18px)', WebkitBackdropFilter: 'blur(18px)',
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        padding: '10px 20px', gap: 12, minHeight: 56,
      }}
    >
      <span
        style={{
          display: 'inline-flex', alignItems: 'center', gap: 8,
          fontSize: 11, fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase',
          padding: '5px 11px', borderRadius: 999,
          background: net.bg, color: net.fg, border: `1px solid ${net.bd}`,
        }}
      >
        <span style={{ width: 6, height: 6, borderRadius: '50%', background: net.dot, boxShadow: `0 0 8px ${net.dot}` }} />
        {NETWORK_LABEL}
      </span>

      <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
        {isConnected && balance !== null && (
          <span
            className="tabular-nums"
            style={{
              fontSize: 12.5, fontWeight: 600, padding: '6px 12px', borderRadius: 10,
              background: 'rgba(59,130,246,0.10)', color: '#9cc3ff',
              border: '1px solid rgba(59,130,246,0.26)',
            }}
          >
            {balance} USDC
          </span>
        )}
        {isConnected && (
          <span
            className="mono"
            style={{
              fontSize: 11.5, color: '#8fa6c4', padding: '6px 10px', borderRadius: 10,
              background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)',
            }}
          >
            {short}
          </span>
        )}
        {isConnected ? (
          <button
            onClick={() => disconnect()}
            aria-label="Disconnect wallet"
            style={{
              display: 'inline-flex', alignItems: 'center', gap: 6,
              background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.12)',
              borderRadius: 10, padding: '7px 12px', minHeight: 36,
              fontSize: 12.5, fontWeight: 500, color: '#c3d6ee', cursor: 'pointer', fontFamily: 'inherit',
            }}
          >
            <LogOut size={13} /> Disconnect
          </button>
        ) : (
          <button
            onClick={() => connect({ connector: injected() })}
            disabled={isPending}
            className="btn-primary"
            style={{ minHeight: 40, padding: '0 18px', fontSize: 13.5, borderRadius: 12, gap: 8 }}
          >
            <Wallet size={15} />
            {isPending ? 'Connecting…' : 'Connect Wallet'}
          </button>
        )}
      </div>
    </div>
  )
}
