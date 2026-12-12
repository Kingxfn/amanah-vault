import { useMemo, useState } from 'react'
import { Loader2 } from 'lucide-react'
import { kit, listChains, txUrl, friendlyKitError, asChain, asToken, ARC_CHAIN, IS_MAINNET, type SwapRequest, type SwapQuote, type SwapOutcome } from '@/kit/kit'
import { useKitAdapter } from '@/kit/useKitAdapter'
import { AmountInput, ChainSelect, TokenSelect, Notice, ExplorerLink, Row, SWAP_TOKENS, isValidAmount, tokenLabel, pillStyle, fmt } from './shared'

/** On Arc the swap service accepts only these three tokens. */
const ARC_TOKENS = ['USDC', 'EURC', 'CIRBTC'] as const
const QUOTE_LIFETIME_MS = 90_000

interface Reviewed { key: string; at: number; account: string; request: SwapRequest; quote: SwapQuote }

export function SwapTab() {
  const chains = useMemo(() => listChains('swap'), [])
  const { getAdapter, address, isConnected } = useKitAdapter(chains)
  const [chainId, setChainId] = useState(chains.find(c => c.id === ARC_CHAIN)?.id ?? chains[0]?.id ?? '')
  const [tokenIn, setTokenIn] = useState('USDC')
  const [tokenOut, setTokenOut] = useState('EURC')
  const [amount, setAmount] = useState('')
  const [slippage, setSlippage] = useState(100)
  const [reviewed, setReviewed] = useState<Reviewed | null>(null)
  const [busy, setBusy] = useState<'quote' | 'send' | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState<{ result: SwapOutcome; chainId: string } | null>(null)

  const chain = chains.find(c => c.id === chainId)
  const tokens: readonly string[] = chainId === ARC_CHAIN ? ARC_TOKENS : SWAP_TOKENS
  const safeIn = tokens.includes(tokenIn) ? tokenIn : tokens[0]
  const safeOut = tokens.includes(tokenOut) && tokenOut !== safeIn ? tokenOut : tokens.find(t => t !== safeIn) ?? tokens[0]
  const key = `${chainId}|${safeIn}|${safeOut}|${amount}|${slippage}|${address ?? ''}`
  const fresh = reviewed !== null && reviewed.key === key
  const canQuote = isConnected && !!chain && isValidAmount(amount) && safeIn !== safeOut && busy === null

  async function review() {
    if (!chain || !address) return
    setError(null); setDone(null); setReviewed(null); setBusy('quote')
    try {
      const adapter = await getAdapter(chain)
      const request: SwapRequest = { tokenIn: asToken(safeIn), tokenOut: asToken(safeOut), amountIn: amount.trim(), config: { slippageBps: slippage } }
      const quote = await kit.estimateSwap({ from: { adapter, chain: asChain(chain.id) }, ...request })
      setReviewed({ key, at: Date.now(), account: address, request, quote })
    } catch (e) {
      setError(friendlyKitError(e))
    } finally {
      setBusy(null)
    }
  }

  async function confirm() {
    if (!reviewed || !chain) return
    if (!fresh) { setError('Your inputs changed. Review the quote again.'); return }
    if (Date.now() - reviewed.at > QUOTE_LIFETIME_MS) { setError('This quote is more than a minute and a half old. Review it again.'); return }
    if (address !== reviewed.account) { setError('Your wallet account changed. Review the quote again.'); return }
    setError(null); setBusy('send')
    try {
      const adapter = await getAdapter(chain)
      const result = await kit.swap({ from: { adapter, chain: asChain(chain.id) }, ...reviewed.request })
      setDone({ result, chainId: chain.id })
      setReviewed(null)
    } catch (e) {
      setError(friendlyKitError(e))
    } finally {
      setBusy(null)
    }
  }

  return (
    <div className="space-y-4">
      {!IS_MAINNET && <Notice tone="info">Test network: only Arc Testnet can swap here. Real swaps across other chains work on mainnet.</Notice>}
      <ChainSelect label="Chain" value={chainId} onChange={setChainId} chains={chains} />
      {chainId === ARC_CHAIN && <p className="text-[11px] text-[var(--muted)] -mt-2">On Arc you can swap between USDC, EURC and cirBTC.</p>}
      <div className="grid sm:grid-cols-2 gap-3">
        <TokenSelect label="You pay" value={safeIn} onChange={setTokenIn} chain={chain} tokens={tokens} />
        <TokenSelect label="You get" value={safeOut} onChange={setTokenOut} chain={chain} tokens={tokens.filter(t => t !== safeIn)} />
      </div>
      <AmountInput value={amount} onChange={setAmount} label={`Amount of ${tokenLabel(safeIn, chain)}`} />
      <div className="space-y-1.5">
        <label className="label-sm">Slippage tolerance</label>
        <div className="flex gap-2">
          {[50, 100, 300].map(bps => (
            <button key={bps} type="button" onClick={() => setSlippage(bps)}
              style={pillStyle(slippage === bps)} className="btn-ghost text-xs px-3 py-1.5">{bps / 100}%</button>
          ))}
        </div>
      </div>
      <button type="button" className="btn-primary w-full flex items-center justify-center gap-2" disabled={!canQuote} onClick={() => void review()}>
        {busy === 'quote' ? <><Loader2 size={15} className="animate-spin" />Getting your quote…</> : isConnected ? 'Get quote' : 'Connect your wallet first'}
      </button>
      {error && <Notice tone="error">{error}</Notice>}
      {fresh && reviewed && (
        <div className="card card-teal space-y-3">
          <h4 className="display text-base font-semibold text-[var(--ink)]">Review before you confirm</h4>
          <div className="space-y-1.5">
            <Row label="You pay" value={`${reviewed.request.amountIn} ${tokenLabel(safeIn, chain)}`} />
            <Row label="You get (estimate)" value={`${reviewed.quote.estimatedOutput.amount} ${reviewed.quote.estimatedOutput.token}`} />
            <Row label="At least" value={`${reviewed.quote.stopLimit.amount} ${reviewed.quote.stopLimit.token}`} />
            {(reviewed.quote.fees ?? []).filter(f => f.amount !== null).map((f, i) => <Row key={i} label={`Fee (${f.type})`} value={`${fmt(f.amount)} ${f.token}`} />)}
            {reviewed.quote.route?.provider && <Row label="Routed by" value={reviewed.quote.route.provider} />}
          </div>
          {IS_MAINNET && <Notice tone="warn">This uses real money on mainnet and cannot be undone. Start with a small amount.</Notice>}
          <Notice tone="info">Swaps are routed through a swap service provider (a third-party aggregator such as LiFi, or Circle). The provider can change by route, and you are subject to its terms.</Notice>
          <button type="button" className="btn-primary w-full flex items-center justify-center gap-2" disabled={busy !== null} onClick={() => void confirm()}>
            {busy === 'send' ? <><Loader2 size={15} className="animate-spin" />Confirm in your wallet…</> : `Swap ${reviewed.request.amountIn} ${tokenLabel(safeIn, chain)} to ${safeOut}`}
          </button>
        </div>
      )}
      {done && (
        <div className="card card-blue space-y-2">
          <Notice tone="ok">Swap sent{done.result.amountOut ? `: you received ${done.result.amountOut} ${done.result.tokenOut}` : ''}.</Notice>
          <ExplorerLink href={txUrl(chains.find(c => c.id === done.chainId), done.result.txHash)} label="View your transaction" />
        </div>
      )}
    </div>
  )
}
