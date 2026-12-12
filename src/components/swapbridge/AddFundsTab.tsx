import { useMemo, useState } from 'react'
import { Loader2 } from 'lucide-react'
import {
  kit, listChains, txUrl, friendlyKitError, asChain, asToken, rememberSwap, recallSwap, forgetSwap,
  ARC_CHAIN, IS_MAINNET, type SwapRequest, type SwapQuote, type BridgeQuote, type BridgeOutcome, type SwapOutcome, type SwapFinal,
} from '@/kit/kit'
import { useKitAdapter } from '@/kit/useKitAdapter'
import { useBalances } from '@/kit/useBalances'
import { WalletPicker } from '../WalletPicker'
import {
  ChainSelect, PayBox, ReceiveBox, Notice, ExplorerLink, Row, SWAP_TOKENS, isValidAmount, tokenLabel,
  pillStyle, fmt,
} from './shared'

type Reviewed =
  | { mode: 'swap'; key: string; at: number; account: string; fromId: string; request: SwapRequest; quote: SwapQuote }
  | { mode: 'bridge'; key: string; at: number; account: string; fromId: string; amount: string; quote: BridgeQuote }

type Outcome =
  | { mode: 'swap'; fromId: string; result: SwapOutcome; final: SwapFinal | null }
  | { mode: 'bridge'; fromId: string; result: BridgeOutcome }

const QUOTE_LIFETIME_MS = 90_000
const SLIPPAGE_OPTIONS = [50, 100, 300]

export function AddFundsTab({ onGoVaults }: { onGoVaults: () => void }) {
  const swapChains = useMemo(() => listChains('swap'), [])
  const bridgeChains = useMemo(() => listChains('bridge'), [])
  const everyChain = useMemo(() => [...swapChains, ...bridgeChains], [swapChains, bridgeChains])
  const { getAdapter, address, isConnected } = useKitAdapter(everyChain)

  // Mainnet can swap any supported token; testnet can only bridge test USDC.
  const sources = useMemo(
    () => (IS_MAINNET ? swapChains : bridgeChains).filter(c => c.id !== ARC_CHAIN),
    [swapChains, bridgeChains],
  )
  const tokens: readonly string[] = IS_MAINNET ? SWAP_TOKENS : ['USDC']

  const [fromId, setFromId] = useState(sources[0]?.id ?? '')
  const [token, setToken] = useState<string>(IS_MAINNET ? 'NATIVE' : 'USDC')
  const [amount, setAmount] = useState('')
  const [slippage, setSlippage] = useState(50)
  const [reviewed, setReviewed] = useState<Reviewed | null>(null)
  const [busy, setBusy] = useState<'quote' | 'send' | null>(null)
  const [progress, setProgress] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [outcome, setOutcome] = useState<Outcome | null>(null)
  const [saved] = useState(() => recallSwap())
  const [statusText, setStatusText] = useState('')
  const [refresh, setRefresh] = useState(0)

  const from = sources.find(c => c.id === fromId)
  const { holdings, loading: loadingBalances } = useBalances(from, address, refresh)
  const arc = everyChain.find(c => c.id === ARC_CHAIN)
  const bridgeIds = useMemo(() => new Set(bridgeChains.map(c => c.id)), [bridgeChains])
  const mode: 'swap' | 'bridge' = token === 'USDC' && bridgeIds.has(fromId) ? 'bridge' : 'swap'
  const key = `${mode}|${fromId}|${token}|${amount}|${slippage}|${address ?? ''}`
  const fresh = reviewed !== null && reviewed.key === key
  const canQuote = isConnected && !!from && isValidAmount(amount) && busy === null

  async function review() {
    if (!from || !address) return
    setError(null); setOutcome(null); setReviewed(null); setBusy('quote')
    try {
      const adapter = await getAdapter(from)
      if (mode === 'swap') {
        const request: SwapRequest = {
          tokenIn: asToken(token), tokenOut: asToken('USDC'), amountIn: amount.trim(),
          to: { chain: asChain(ARC_CHAIN), recipientAddress: address },
          config: { slippageBps: slippage },
        }
        const quote = await kit.estimateSwap({ from: { adapter, chain: asChain(from.id) }, ...request })
        setReviewed({ mode: 'swap', key, at: Date.now(), account: address, fromId: from.id, request, quote })
      } else {
        const quote = await kit.estimateBridge({
          from: { adapter, chain: asChain(from.id) },
          to: { chain: asChain(ARC_CHAIN), recipientAddress: address, useForwarder: true },
          amount: amount.trim(),
        })
        setReviewed({ mode: 'bridge', key, at: Date.now(), account: address, fromId: from.id, amount: amount.trim(), quote })
      }
    } catch (e) {
      setError(friendlyKitError(e))
    } finally {
      setBusy(null)
    }
  }

  async function confirm() {
    if (!reviewed || !from) return
    if (!fresh) { setError('Your inputs changed. Review the quote again.'); return }
    if (Date.now() - reviewed.at > QUOTE_LIFETIME_MS) { setError('This quote is more than a minute and a half old. Review it again.'); return }
    if (address !== reviewed.account) { setError('Your wallet account changed. Review the quote again.'); return }
    setError(null); setBusy('send'); setProgress('Confirm in your wallet…')
    try {
      const adapter = await getAdapter(from)
      if (reviewed.mode === 'swap') {
        const result = await kit.swap({ from: { adapter, chain: asChain(from.id) }, ...reviewed.request })
        rememberSwap(result)
        setProgress('Swap sent. Waiting for the funds to arrive on Arc…')
        const final = await kit.waitForSwap({
          result,
          onProgress: s => setProgress(s.progress.substatusMessage ?? s.progress.substatus ?? s.progress.status),
        }).catch(() => null)
        if (final?.progress.status === 'DONE') forgetSwap()
        setOutcome({ mode: 'swap', fromId: from.id, result, final })
      } else {
        setProgress('Confirm each step in your wallet. A transfer usually takes under a minute.')
        const result = await kit.bridge({
          from: { adapter, chain: asChain(from.id) },
          to: { chain: asChain(ARC_CHAIN), recipientAddress: reviewed.account, useForwarder: true },
          amount: reviewed.amount,
        })
        setOutcome({ mode: 'bridge', fromId: from.id, result })
      }
      setReviewed(null)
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
      if (s.progress.status === 'DONE') { forgetSwap(); setStatusText('Done. The funds arrived on Arc.') }
      else setStatusText(`Status: ${s.progress.substatusMessage ?? s.progress.status}`)
    } catch (e) {
      setStatusText(friendlyKitError(e))
    }
  }

  const sourceChain = outcome ? sources.find(c => c.id === outcome.fromId) : undefined

  return (
    <div className="space-y-4">
      {!IS_MAINNET && (
        <Notice tone="info">This is a test network. Swaps only work on mainnet, so here you can bridge test USDC to Arc Testnet.</Notice>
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
        label="You pay" chain={from} tokens={tokens} token={token} onToken={setToken}
        amount={amount} onAmount={setAmount} holdings={holdings} loading={loadingBalances}
      />
      <ReceiveBox
        amountText={fresh && reviewed ? fmt(reviewed.mode === 'swap' ? reviewed.quote.estimatedOutput.amount : reviewed.amount) : '—'}
        footer={<>USDC on {arc?.label ?? 'Arc'}, sent to your own wallet{address ? <span className="font-mono"> {address.slice(0, 6)}…{address.slice(-4)}</span> : null}. The address cannot be changed here.</>}
      >
        <span className="rounded-full px-3 py-1 text-sm font-semibold text-[var(--ink)]" style={{ background: 'rgba(20,184,166,0.14)', border: '1px solid rgba(20,184,166,0.35)' }}>USDC</span>
      </ReceiveBox>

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
        <button type="button" className="btn-primary w-full flex items-center justify-center gap-2" disabled={!canQuote} onClick={() => void review()}>
          {busy === 'quote' ? <><Loader2 size={15} className="animate-spin" />Getting your quote…</> : isValidAmount(amount) ? 'Get quote' : 'Enter an amount'}
        </button>
      ) : (
        <div className="space-y-2">
          <p className="text-xs text-[var(--muted)]">Connect a wallet such as MetaMask or OKX Wallet to see your balance and get a quote.</p>
          <WalletPicker />
        </div>
      )}
      {from && isConnected && <p className="text-[11px] text-[var(--muted)] -mt-2">Your wallet will switch to {from.label} to prepare the quote. Nothing is sent yet.</p>}

      {error && <Notice tone="error">{error}</Notice>}

      {fresh && reviewed && (
        <div className="card card-teal space-y-3">
          <h4 className="display text-base font-semibold text-[var(--ink)]">Review before you confirm</h4>
          {reviewed.mode === 'swap' ? (
            <div className="space-y-1.5">
              <Row label="You send" value={`${reviewed.request.amountIn} ${tokenLabel(String(reviewed.request.tokenIn), from)} on ${from?.label}`} />
              <Row label="You receive (estimate)" value={`${reviewed.quote.estimatedOutput.amount} ${reviewed.quote.estimatedOutput.token} on ${arc?.label}`} />
              <Row label="Minimum received" value={`${reviewed.quote.stopLimit.amount} ${reviewed.quote.stopLimit.token}`} />
              {(reviewed.quote.fees ?? []).filter(f => f.amount !== null).map((f, i) => (
                <Row key={i} label={`Fee (${f.type})`} value={`${fmt(f.amount)} ${f.token}`} />
              ))}
              {reviewed.quote.route?.provider && <Row label="Routed by" value={reviewed.quote.route.provider} />}
            </div>
          ) : (
            <div className="space-y-1.5">
              <Row label="You send" value={`${reviewed.amount} USDC on ${from?.label}`} />
              <Row label="You receive" value={`about ${reviewed.amount} USDC on ${arc?.label}, minus the fees below`} />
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
                ? `Swap ${reviewed.request.amountIn} ${tokenLabel(String(reviewed.request.tokenIn), from)} to USDC on Arc`
                : `Bridge ${reviewed.amount} USDC to Arc`}
          </button>
        </div>
      )}

      {outcome && (
        <div className="card card-blue space-y-3">
          {outcome.mode === 'swap' ? (
            outcome.final?.progress.status === 'DONE' ? (
              <>
                <Notice tone="ok">Done. {outcome.final.destination?.amount ?? outcome.result.amountOut ?? ''} USDC arrived on {arc?.label} in your wallet.</Notice>
                <div className="flex flex-wrap gap-4">
                  <ExplorerLink href={txUrl(sourceChain, outcome.result.txHash)} label={`Your transaction on ${sourceChain?.label}`} />
                  <ExplorerLink href={txUrl(arc, outcome.final.destination?.txHash ?? '')} label={`Arrival on ${arc?.label}`} />
                </div>
              </>
            ) : (
              <>
                <Notice tone="info">Your swap was sent. The funds can take a few minutes to arrive on {arc?.label}. Do not send it again. Use "Check its status" above after a refresh if you leave.</Notice>
                <ExplorerLink href={txUrl(sourceChain, outcome.result.txHash)} label={`Your transaction on ${sourceChain?.label}`} />
              </>
            )
          ) : outcome.result.state === 'success' ? (
            <>
              <Notice tone="ok">Done. About {outcome.result.amount} USDC arrived on {arc?.label} in your wallet.</Notice>
              <div className="flex flex-wrap gap-4">
                {outcome.result.steps.filter(s => s.txHash).map((s, i) => (
                  <ExplorerLink key={i} href={s.explorerUrl ?? null} label={`${s.name}`} />
                ))}
              </div>
            </>
          ) : (
            <>
              <Notice tone="warn">The transfer did not finish. Do not send it again. Your transaction links below show where it stopped.</Notice>
              <div className="flex flex-wrap gap-4">
                {outcome.result.steps.filter(s => s.txHash).map((s, i) => (
                  <ExplorerLink key={i} href={s.explorerUrl ?? null} label={`${s.name}`} />
                ))}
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
