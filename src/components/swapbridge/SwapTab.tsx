import { useMemo, useState } from 'react'
import { Loader2, ArrowUpDown } from 'lucide-react'
import {
  kit, listChains, txUrl, friendlyKitError, asChain, asToken, rememberSwap, recallSwap, forgetSwap,
  ARC_CHAIN, IS_MAINNET, buildBridgeParams, BRIDGE_ALIAS, type SwapRequest, type SwapQuote, type BridgeQuote, type BridgeOutcome, type SwapOutcome, type SwapFinal,
} from '@/kit/kit'
import { useKitAdapter } from '@/kit/useKitAdapter'
import { useBalances } from '@/kit/useBalances'
import { useUsdPrice, formatUsd } from '@/kit/useUsdPrice'
import { useAutoQuote } from '@/kit/useAutoQuote'
import { WalletPicker } from '../WalletPicker'
import {
  ChainSelect, PayBox, ReceiveBox, labelFees, describeRoute, floorDecimals, Notice, ExplorerLink, Row, SWAP_TOKENS, isValidAmount, tokenLabel,
  pillStyle, fmt,
} from './shared'

type Reviewed =
  | { mode: 'swap'; key: string; account: string; fromId: string; request: SwapRequest; quote: SwapQuote }
  | { mode: 'bridge'; key: string; account: string; fromId: string; amount: string; quote: BridgeQuote }

type Outcome =
  | { mode: 'swap'; fromId: string; toId: string; outSymbol: string; settled: boolean; result: SwapOutcome; final: SwapFinal | null }
  | { mode: 'bridge'; fromId: string; toId: string; result: BridgeOutcome }

/** On Arc the swap service accepts only these three tokens. */
const ARC_TOKENS = ['USDC', 'EURC', 'CIRBTC'] as const
const QUOTE_LIFETIME_MS = 90_000
const SLIPPAGE_OPTIONS = [50, 100, 300]

export function SwapTab({ onGoVaults, initial }: { onGoVaults: () => void; initial?: { fromId: string; amount: string } }) {
  const swapChains = useMemo(() => listChains('swap'), [])
  const bridgeChains = useMemo(() => listChains('bridge'), [])
  const everyChain = useMemo(() => [...swapChains, ...bridgeChains], [swapChains, bridgeChains])
  const { getAdapter, getQuoteAdapter, address, isConnected } = useKitAdapter(everyChain)

  // Pay from any chain the kit can swap on (on a test network that is only Arc Testnet).
  const sources = swapChains
  const [fromId, setFromId] = useState(() => sources.find(c => c.id === initial?.fromId)?.id ?? sources.find(c => c.id !== ARC_CHAIN)?.id ?? sources[0]?.id ?? '')
  const [toId, setToId] = useState(() => sources.find(c => c.id === ARC_CHAIN)?.id ?? sources[0]?.id ?? '')
  const [tokenIn, setTokenIn] = useState<string>('NATIVE')
  const [tokenOut, setTokenOut] = useState<string>('USDC')
  const [amount, setAmount] = useState(initial?.amount ?? '')
  const [slippage, setSlippage] = useState(50)
  const [busy, setBusy] = useState<'send' | null>(null)
  const [progress, setProgress] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [outcome, setOutcome] = useState<Outcome | null>(null)
  const [saved] = useState(() => recallSwap())
  const [statusText, setStatusText] = useState('')
  const [refresh, setRefresh] = useState(0)
  const [turns, setTurns] = useState(0)
  const [flipMemo, setFlipMemo] = useState<{ sides: string; amount: string } | null>(null)

  const from = sources.find(c => c.id === fromId)
  const to = sources.find(c => c.id === toId)
  const { holdings, loading: loadingBalances } = useBalances(from, address, refresh)
  const bridgeIds = useMemo(() => new Set(bridgeChains.map(c => c.id)), [bridgeChains])
  const sameChain = fromId === toId
  const tokensIn: readonly string[] = fromId === ARC_CHAIN ? ARC_TOKENS : SWAP_TOKENS
  const tokensOut: readonly string[] = toId === ARC_CHAIN ? ARC_TOKENS : SWAP_TOKENS
  const token = tokensIn.includes(tokenIn) ? tokenIn : tokensIn[0]
  const outChoices = sameChain ? tokensOut.filter(t => t !== token) : tokensOut
  const safeOut = outChoices.includes(tokenOut) ? tokenOut : outChoices[0]
  // The same coin on another chain (USDC, EURC, cirBTC) goes over Circle's own bridge, which is cheaper and keeps
  // it the real coin. Anything else is a swap. Canonical WETH is not Circle's wETH, so it always swaps.
  const sameAsset = token === safeOut && !sameChain && token !== 'WETH' && Boolean(BRIDGE_ALIAS[token])
  const routable = token === 'USDC' ? bridgeIds.has(fromId) && bridgeIds.has(toId) : Boolean(from?.cctpx && to?.cctpx)
  const mode: 'swap' | 'bridge' = sameAsset && routable ? 'bridge' : 'swap'
  const priceIn = useUsdPrice(from, token)
  const priceOut = useUsdPrice(to, safeOut)
  const key = `${mode}|${fromId}|${toId}|${token}|${safeOut}|${amount}|${slippage}|${address ?? ''}`
  const canQuote = isConnected && !!from && !!to && !!safeOut && isValidAmount(amount) && busy === null

  // The quote appears by itself as soon as the inputs are valid; nothing is sent and the wallet is not asked.
  const { quote: reviewed, isStale, quoting, error: quoteError } = useAutoQuote<Reviewed>({
    enabled: canQuote,
    key,
    run: async () => {
      if (!from || !address) throw new Error('Connect your wallet first.')
      const adapter = await getQuoteAdapter(from)
      if (mode === 'swap') {
        const request: SwapRequest = {
          tokenIn: asToken(token), tokenOut: asToken(safeOut), amountIn: amount.trim(),
          config: { slippageBps: slippage },
          ...(sameChain ? {} : { to: { chain: asChain(toId), recipientAddress: address } }),
        }
        const quote = await kit.estimateSwap({ from: { adapter, chain: asChain(from.id) }, ...request })
        return { mode: 'swap', key, account: address, fromId: from.id, request, quote }
      }
      const quote = await kit.estimateBridge(buildBridgeParams({ token, from, to: to as NonNullable<typeof to>, amount: amount.trim(), speed: 'FAST', adapter, recipient: address }))
      return { mode: 'bridge', key, account: address, fromId: from.id, amount: amount.trim(), quote }
    },
  })
  const fresh = reviewed !== null

  // Swap the two sides: what you receive becomes what you pay. If there is a quote, its amount carries over.
  function flip() {
    if (busy !== null) return
    const nextIn = safeOut
    const nextOut = token
    const carried = reviewed ? floorDecimals(reviewed.mode === 'swap' ? reviewed.quote.estimatedOutput.amount : reviewed.amount) : amount
    setFromId(toId)
    setToId(fromId)
    setTokenIn(nextIn)
    setTokenOut(nextOut)
    // Flipping straight back puts the amount you had typed back, instead of the amount of the reverse quote.
    const sidesNow = `${fromId}|${toId}|${token}|${safeOut}`
    const sidesAfter = `${toId}|${fromId}|${safeOut}|${token}`
    setAmount(flipMemo && flipMemo.sides === sidesAfter ? flipMemo.amount : carried)
    setFlipMemo({ sides: sidesNow, amount })
    setError(null)
    setTurns(t => t + 1)
  }


  async function confirm() {
    if (!reviewed || !from) return
    if (!fresh) { setError('Your inputs changed. Review the quote again.'); return }
    if (isStale(QUOTE_LIFETIME_MS)) { setError('This quote is more than a minute and a half old. Review it again.'); return }
    if (address !== reviewed.account) { setError('Your wallet account changed. Review the quote again.'); return }
    setError(null); setBusy('send'); setProgress('Confirm in your wallet…')
    try {
      const adapter = await getAdapter(from)
      if (reviewed.mode === 'swap') {
        const result = await kit.swap({ from: { adapter, chain: asChain(from.id) }, ...reviewed.request })
        rememberSwap(result)
        const settled = result.progress.status === 'DONE'
        if (!settled) setProgress(`Swap sent. Waiting for the funds to arrive on ${to?.label ?? 'the other chain'}…`)
        const final = settled ? null : await kit.waitForSwap({
          result,
          onProgress: s => setProgress(s.progress.substatusMessage ?? s.progress.substatus ?? s.progress.status),
        }).catch(() => null)
        if (settled || final?.progress.status === 'DONE') forgetSwap()
        setOutcome({ mode: 'swap', fromId: from.id, toId, outSymbol: safeOut, settled, result, final })
      } else {
        setProgress('Confirm each step in your wallet. A transfer usually takes under a minute.')
        const result = await kit.bridge(buildBridgeParams({ token, from, to: to as NonNullable<typeof to>, amount: reviewed.amount, speed: 'FAST', adapter, recipient: reviewed.account }))
        setOutcome({ mode: 'bridge', fromId: from.id, toId, result })
      }
      setAmount('')
      setRefresh(r => r + 1)
    } catch (e) {
      setError(friendlyKitError(e))
    } finally {
      setBusy(null); setProgress('')
    }
  }

  async function checkSaved() {
    if (!saved) return
    setStatusText('Checking…')
    try {
      const s = await kit.waitForSwap({ txHash: saved.txHash, chainIn: asChain(saved.chainIn), chainOut: asChain(saved.chainOut) })
      if (s.progress.status === 'DONE') { forgetSwap(); setStatusText('Done. The funds arrived.') }
      else setStatusText(`Status: ${s.progress.substatusMessage ?? s.progress.status}`)
    } catch (e) {
      setStatusText(friendlyKitError(e))
    }
  }

  const sourceChain = outcome ? sources.find(c => c.id === outcome.fromId) : undefined
  const destChain = outcome ? sources.find(c => c.id === outcome.toId) : undefined

  return (
    <div className="space-y-4">
      {!IS_MAINNET && (
        <Notice tone="info">This is a test network. Swaps only work on mainnet, so here you can only swap on Arc Testnet. Use the Bridge tab to move test USDC between test networks.</Notice>
      )}
      {saved && !outcome && (
        <Notice tone="info">
          A swap you sent earlier may still be arriving.{' '}
          <button type="button" onClick={() => void checkSaved()} className="underline">Check its status</button>
          {statusText && <span> {statusText}</span>}
        </Notice>
      )}

      <ChainSelect label="From chain" value={fromId} onChange={setFromId} chains={sources} />
      <PayBox
        label="You pay" chain={from} tokens={tokensIn} token={token} onToken={setTokenIn}
        amount={amount} onAmount={setAmount} holdings={holdings} loading={loadingBalances} price={priceIn}
      />
      <div className="flex justify-center" style={{ margin: '-6px 0' }}>
        <button
          type="button" onClick={flip} disabled={busy !== null} aria-label="Swap the two sides" title="Swap the two sides"
          className="flex items-center justify-center rounded-full transition-colors hover:border-[#4a86e0]"
          style={{ width: 40, height: 40, background: 'rgba(14,22,48,0.95)', border: '1px solid rgba(255,255,255,0.16)', color: '#9db6d6', cursor: busy !== null ? 'not-allowed' : 'pointer' }}
        >
          <ArrowUpDown size={17} style={{ transition: 'transform 0.35s ease', transform: `rotate(${turns * 180}deg)` }} />
        </button>
      </div>
      <ChainSelect label="To chain" value={toId} onChange={setToId} chains={sources} />
      <ReceiveBox
        usdText={(() => { const out = fresh && reviewed ? Number(reviewed.mode === 'swap' ? reviewed.quote.estimatedOutput.amount : reviewed.amount) : NaN; return priceOut && Number.isFinite(out) ? formatUsd(out * priceOut) : undefined })()}
        amountText={fresh && reviewed ? fmt(reviewed.mode === 'swap' ? reviewed.quote.estimatedOutput.amount : reviewed.amount) : quoting ? 'Getting quote…' : '—'}
        footer={<>Sent to your own wallet{address ? <span className="font-mono"> {address.slice(0, 6)}…{address.slice(-4)}</span> : null} on {to?.label ?? 'the other chain'}. The address cannot be changed here.</>}
      >
        <select className="input" style={{ width: 'auto' }} value={safeOut} onChange={e => setTokenOut(e.target.value)} aria-label="Token to receive">
          {outChoices.map(t => <option key={t} value={t}>{tokenLabel(t, to)}</option>)}
        </select>
      </ReceiveBox>
      {(fromId === ARC_CHAIN || toId === ARC_CHAIN) && <p className="text-[11px] text-[var(--muted)] -mt-2">On Arc you can swap between USDC, EURC and cirBTC.</p>}

      {mode === 'swap' && (
        <div className="space-y-1.5">
          <label className="label-sm">Slippage tolerance</label>
          <div className="flex gap-2">
            {SLIPPAGE_OPTIONS.map(bps => (
              <button key={bps} type="button" onClick={() => setSlippage(bps)}
                style={pillStyle(slippage === bps)} className="btn-ghost text-xs px-3 py-1.5">
                {bps / 100}%
              </button>
            ))}
          </div>
          <p className="text-[11px] text-[var(--muted)]">If the price moves more than this before it settles, the swap stops and your tokens stay in your wallet.</p>
        </div>
      )}

      {isConnected ? (
        !fresh && (
          <button type="button" className="btn-primary w-full flex items-center justify-center gap-2" disabled>
            {quoting ? <><Loader2 size={15} className="animate-spin" />Getting your quote…</> : isValidAmount(amount) ? (quoteError ? 'No quote available' : 'Getting your quote…') : 'Enter an amount'}
          </button>
        )
      ) : (
        <div className="space-y-2">
          <p className="text-xs text-[var(--muted)]">Connect a wallet such as MetaMask or OKX Wallet to see your balance and the price.</p>
          <WalletPicker />
        </div>
      )}

      {(error ?? quoteError) && <Notice tone="error">{error ?? quoteError}</Notice>}

      {fresh && reviewed && (
        <div className="card card-teal space-y-3">
          <h4 className="display text-base font-semibold text-[var(--ink)]">Review before you confirm</h4>
          {reviewed.mode === 'swap' ? (
            <div className="space-y-1.5">
              <Row label="You send" value={`${reviewed.request.amountIn} ${tokenLabel(String(reviewed.request.tokenIn), from)} on ${from?.label}`} />
              <Row label="You receive (estimate)" value={`${reviewed.quote.estimatedOutput.amount} ${reviewed.quote.estimatedOutput.token} on ${to?.label}`} />
              {Number(reviewed.request.amountIn) > 0 && Number(reviewed.quote.estimatedOutput.amount) > 0 && (
                <Row label="Rate" value={`1 ${tokenLabel(String(reviewed.request.tokenIn), from)} ≈ ${fmt(String(Number(reviewed.quote.estimatedOutput.amount) / Number(reviewed.request.amountIn)))} ${reviewed.quote.estimatedOutput.token}`} />
              )}
              <Row label="Minimum received" value={`${reviewed.quote.stopLimit.amount} ${reviewed.quote.stopLimit.token}`} />
              {labelFees((reviewed.quote.fees ?? []).filter(f => f.amount !== null), (reviewed.quote.route?.steps ?? []) as never).map((f, i) => (
                <Row key={i} label={f.label} value={`${fmt(f.amount)} ${f.token}`} />
              ))}
              {reviewed.quote.route?.provider && (
                <Row label="Routed by" value={`${reviewed.quote.route.provider}${describeRoute((reviewed.quote.route.steps ?? []) as never) ? `: ${describeRoute((reviewed.quote.route.steps ?? []) as never)}` : ''}`} />
              )}
            </div>
          ) : (
            <div className="space-y-1.5">
              <Row label="You send" value={`${reviewed.amount} ${tokenLabel(token, from)} on ${from?.label}`} />
              <Row label="You receive" value={`about ${reviewed.amount} ${tokenLabel(token, to)} on ${to?.label}, minus the fees below`} />
              {reviewed.quote.gasFees.filter(g => g.fees).map((g, i) => (
                <Row key={i} label={`Network fee (${g.name})`} value={`${fmt(g.fees?.fee)} ${g.token}`} />
              ))}
              {reviewed.quote.fees.filter(f => f.amount !== null).map((f, i) => (
                <Row key={i} label={`Fee (${f.type})`} value={`${fmt(f.amount)} ${f.token}`} />
              ))}
              <Row label="Speed" value="Fast transfer" />
            </div>
          )}
          {IS_MAINNET && <Notice tone="warn">This uses real money on mainnet and cannot be undone. Start with a small amount.</Notice>}
          {reviewed.mode === 'swap' && Number(reviewed.quote.estimatedOutput.amount) > 100 && (
            <Notice tone="warn">This is more than about 100 USD. Double check the chain, token and amount.</Notice>
          )}
          {reviewed.mode === 'swap' && (
            <Notice tone="info">Swaps are routed through a swap service provider (a third-party aggregator such as LiFi, or Circle). The provider can change by route, and you are subject to its terms.</Notice>
          )}
          <button type="button" className="btn-primary w-full flex items-center justify-center gap-2" disabled={busy !== null} onClick={() => void confirm()}>
            {busy === 'send'
              ? <><Loader2 size={15} className="animate-spin" />{progress || 'Working…'}</>
              : reviewed.mode === 'swap'
                ? `Swap ${reviewed.request.amountIn} ${tokenLabel(String(reviewed.request.tokenIn), from)} to ${safeOut}${sameChain ? '' : ` on ${to?.label}`}`
                : `Bridge ${reviewed.amount} ${tokenLabel(token, from)} to ${to?.label}`}
          </button>
        </div>
      )}

      {outcome && (
        <div className="card card-blue space-y-3">
          {outcome.mode === 'swap' ? (
            outcome.settled || outcome.final?.progress.status === 'DONE' ? (
              <>
                <Notice tone="ok">
                  Done. {outcome.final?.destination?.amount ?? outcome.result.amountOut ?? ''} {outcome.outSymbol} arrived on {destChain?.label} in your wallet.
                </Notice>
                <div className="flex flex-wrap gap-4">
                  <ExplorerLink href={txUrl(sourceChain, outcome.result.txHash)} label={`Your transaction on ${sourceChain?.label}`} />
                  {outcome.final?.destination?.txHash && (
                    <ExplorerLink href={txUrl(destChain, outcome.final.destination.txHash)} label={`Arrival on ${destChain?.label}`} />
                  )}
                </div>
              </>
            ) : (
              <>
                <Notice tone="info">Your swap was sent. The funds can take a few minutes to arrive on {destChain?.label}. Do not send it again. Use "Check its status" above after a refresh if you leave.</Notice>
                <ExplorerLink href={txUrl(sourceChain, outcome.result.txHash)} label={`Your transaction on ${sourceChain?.label}`} />
              </>
            )
          ) : outcome.result.state === 'success' ? (
            <>
              <Notice tone="ok">Done. About {outcome.result.amount} {tokenLabel(token, destChain)} arrived on {destChain?.label} in your wallet.</Notice>
              <div className="flex flex-wrap gap-4">
                {outcome.result.steps.filter(st => st.txHash).map((st, i) => <ExplorerLink key={i} href={st.explorerUrl ?? null} label={st.name} />)}
              </div>
            </>
          ) : (
            <>
              <Notice tone="warn">The transfer did not finish. Do not send it again. Your transaction links below show where it stopped.</Notice>
              <div className="flex flex-wrap gap-4">
                {outcome.result.steps.filter(st => st.txHash).map((st, i) => <ExplorerLink key={i} href={st.explorerUrl ?? null} label={st.name} />)}
              </div>
            </>
          )}
          <button type="button" className="btn-ghost w-full text-sm" onClick={onGoVaults}>Go to my vaults to deposit</button>
          <p className="text-[11px] text-[var(--muted)]">Your wallet may still be on another network. The app will ask you to switch back to Arc before you deposit.</p>
        </div>
      )}
    </div>
  )
}
