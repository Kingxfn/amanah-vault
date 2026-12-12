import { useMemo, useState } from 'react'
import { Loader2, ArrowRight } from 'lucide-react'
import { kit, listChains, txUrl, friendlyKitError, buildBridgeParams, BRIDGE_TOKENS, ARC_CHAIN, IS_MAINNET, type BridgeQuote, type BridgeOutcome } from '@/kit/kit'
import { useKitAdapter } from '@/kit/useKitAdapter'
import { useBalances } from '@/kit/useBalances'
import { useAutoQuote } from '@/kit/useAutoQuote'
import { WalletPicker } from '../WalletPicker'
import { ChainSelect, PayBox, ReceiveBox, Notice, ExplorerLink, Row, isValidAmount, fmt } from './shared'

const QUOTE_LIFETIME_MS = 90_000
type Speed = 'FAST' | 'SLOW'

interface Reviewed { key: string; account: string; amount: string; speed: Speed; token: string; quote: BridgeQuote }

/** Names people know: the bridge calls Circle's wrapped ETH "wETH". */
const bridgeName = (token: string): string => (token === 'WETH' ? 'wETH' : token === 'CIRBTC' ? 'cirBTC' : token)

export function BridgeTab({ onSwapInstead }: { onSwapInstead: (fromId: string, amount: string) => void }) {
  const chains = useMemo(() => listChains('bridge'), [])
  const { getAdapter, getQuoteAdapter, address, isConnected } = useKitAdapter(chains)
  const [pickedToken, setToken] = useState<string>('USDC')
  const [fromId, setFromId] = useState(() => chains.find(c => c.id !== ARC_CHAIN)?.id ?? chains[0]?.id ?? '')
  const [toId, setToId] = useState<string>(ARC_CHAIN)
  const [amount, setAmount] = useState('')
  const [speed, setSpeed] = useState<Speed>('FAST')
  const [busy, setBusy] = useState<'send' | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState<{ result: BridgeOutcome; toId: string } | null>(null)
  const [refresh, setRefresh] = useState(0)

  // USDC runs over CCTP on every chain. EURC, cirBTC and wETH run over CCTPx, which only some chains carry,
  // and the SDK checks the exact route against Circle's registry when it quotes.
  const options = useMemo(() => (pickedToken === 'USDC' || pickedToken === 'NATIVE' ? chains : chains.filter(c => c.cctpx)), [pickedToken, chains])
  const safeFrom = options.some(c => c.id === fromId) ? fromId : (options.find(c => c.id !== ARC_CHAIN)?.id ?? options[0]?.id ?? '')
  const safeTo = toId !== safeFrom && options.some(c => c.id === toId) ? toId : (options.find(c => c.id !== safeFrom)?.id ?? '')
  const from = options.find(c => c.id === safeFrom)
  // The chain's own coin (ETH on Base or Ethereum) can be picked here, but it cannot cross as itself, so it hands over to Swap.
  const tokens: readonly string[] = safeFrom === ARC_CHAIN ? BRIDGE_TOKENS : ['NATIVE', ...BRIDGE_TOKENS]
  const token = tokens.includes(pickedToken) ? pickedToken : 'USDC'
  const nativeLabel = `${from?.nativeSymbol ?? 'Native'} (native)`
  const labelFor = (t: string): string => (t === 'NATIVE' ? nativeLabel : bridgeName(t))
  const to = options.find(c => c.id === safeTo)
  const { holdings, loading: loadingBalances } = useBalances(from, address, refresh)
  const key = `${token}|${safeFrom}|${safeTo}|${amount}|${speed}|${address ?? ''}`
  const canQuote = isConnected && !!from && !!to && token !== 'NATIVE' && isValidAmount(amount) && busy === null

  const { quote: reviewed, isStale, quoting, error: quoteError } = useAutoQuote<Reviewed>({
    enabled: canQuote,
    key,
    run: async () => {
      if (!from || !to || !address) throw new Error('Connect your wallet first.')
      const adapter = await getQuoteAdapter(from)
      const quote = await kit.estimateBridge(buildBridgeParams({ token, from, to, amount: amount.trim(), speed, adapter, recipient: address }))
      return { key, account: address, amount: amount.trim(), speed, token, quote }
    },
  })
  const fresh = reviewed !== null

  async function confirm() {
    if (!reviewed || !from || !to) return
    if (isStale(QUOTE_LIFETIME_MS)) { setError('This quote is more than a minute and a half old. Wait a moment for a new one.'); return }
    if (address !== reviewed.account) { setError('Your wallet account changed. Wait for a new quote.'); return }
    setError(null); setBusy('send')
    try {
      const adapter = await getAdapter(from)
      const result = await kit.bridge(buildBridgeParams({ token: reviewed.token, from, to, amount: reviewed.amount, speed: reviewed.speed, adapter, recipient: reviewed.account }))
      setDone({ result, toId: to.id })
      setAmount('')
      setRefresh(r => r + 1)
    } catch (e) {
      setError(friendlyKitError(e))
    } finally {
      setBusy(null)
    }
  }

  const doneTo = done ? chains.find(c => c.id === done.toId) : undefined

  return (
    <div className="space-y-4">
      <Notice tone="info">Bridge moves your own tokens between chains with Circle's CCTP. The same token arrives in your wallet on the other chain, not a wrapped copy.</Notice>
      <div className="grid sm:grid-cols-[1fr_auto_1fr] items-end gap-3">
        <ChainSelect label="From" value={safeFrom} onChange={setFromId} chains={options} />
        <ArrowRight size={18} className="hidden sm:block mb-3 text-[var(--muted)]" />
        <ChainSelect label="To" value={safeTo} onChange={setToId} chains={options.filter(c => c.id !== safeFrom)} />
      </div>
      <PayBox
        label="You send" chain={from} tokens={tokens} token={token} onToken={setToken}
        amount={amount} onAmount={setAmount} holdings={holdings} loading={loadingBalances} labelFor={labelFor}
      />
      {token === 'NATIVE' && (
        <div className="card card-teal space-y-2">
          <Notice tone="info">
            {from?.nativeSymbol ?? 'This coin'} cannot cross as itself, because Arc does not have it. Swap turns your {from?.nativeSymbol ?? 'coin'} into USDC or EURC on Arc in one step.
          </Notice>
          <button type="button" className="btn-primary w-full" onClick={() => onSwapInstead(safeFrom, amount)}>
            Swap {from?.nativeSymbol ?? 'coin'} to USDC on Arc instead
          </button>
        </div>
      )}
      <ReceiveBox
        amountText={fresh && reviewed ? `≈ ${fmt(reviewed.amount)}` : quoting ? 'Getting quote…' : '—'}
        footer={<>{labelFor(token === 'NATIVE' ? 'USDC' : token)} on {to?.label}, sent to your own wallet. The address cannot be changed here.</>}
      >
        <span className="rounded-full px-3 py-1 text-sm font-semibold text-[var(--ink)]" style={{ background: 'rgba(20,184,166,0.14)', border: '1px solid rgba(20,184,166,0.35)' }}>{token === 'NATIVE' ? 'USDC' : bridgeName(token)}</span>
      </ReceiveBox>
      {token !== 'USDC' && (
        <p className="text-[11px] text-[var(--muted)]">
          {bridgeName(token)} is carried by Circle's CCTPx. Circle's relayer finishes the transfer on {to?.label ?? 'the other chain'}, and the fee is paid in {from?.nativeSymbol ?? 'the source coin'} on {from?.label}. Not every pair of chains is open for every token.
        </p>
      )}
      <p className="text-xs text-[var(--ink-2)]">
        {speed === 'FAST' ? 'Fast transfer. Most take about 8 to 20 seconds.' : 'Standard transfer. It can take about 15 to 20 minutes.'}
      </p>
      <details className="text-xs text-[var(--muted)]">
        <summary className="cursor-pointer select-none">Advanced</summary>
        <label className="mt-2 flex items-start gap-2">
          <input type="checkbox" checked={speed === 'SLOW'} onChange={e => setSpeed(e.target.checked ? 'SLOW' : 'FAST')} className="mt-0.5" />
          <span>Use the standard (slower) transfer. It skips the extra fast-transfer fee but waits for the source chain to finalize.</span>
        </label>
      </details>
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
          <div className="space-y-1.5">
            <Row label="You send" value={`${reviewed.amount} ${bridgeName(reviewed.token)} on ${from?.label}`} />
            <Row label="You receive" value={`about ${reviewed.amount} ${bridgeName(reviewed.token)} on ${to?.label}`} />
            <Row label="Speed" value={reviewed.speed === 'FAST' ? 'Fast, about 8 to 20 seconds' : 'Standard, about 15 to 20 minutes'} />
            {reviewed.quote.gasFees.filter(g => g.fees).map((g, i) => <Row key={i} label={`Network fee (${g.name})`} value={`${fmt(g.fees?.fee)} ${g.token}`} />)}
            {reviewed.quote.fees.filter(f => f.amount !== null).map((f, i) => <Row key={i} label={`Fee (${f.type})`} value={`${fmt(f.amount)} ${f.token}`} />)}
          </div>
          {IS_MAINNET && <Notice tone="warn">This uses real money on mainnet and cannot be undone. Start with a small amount.</Notice>}
          {reviewed.token === 'USDC' && Number(reviewed.amount) > 100 && <Notice tone="warn">This is more than 100 USDC. Double check the chains and the amount.</Notice>}
          <button type="button" className="btn-primary w-full flex items-center justify-center gap-2" disabled={busy !== null} onClick={() => void confirm()}>
            {busy === 'send' ? <><Loader2 size={15} className="animate-spin" />Confirm each step in your wallet…</> : `Bridge ${reviewed.amount} ${bridgeName(reviewed.token)} to ${to?.label}`}
          </button>
        </div>
      )}
      {done && (
        <div className="card card-blue space-y-2">
          {done.result.state === 'success'
            ? <Notice tone="ok">Done. About {done.result.amount} {bridgeName(token)} arrived on {doneTo?.label}.</Notice>
            : <Notice tone="warn">The transfer did not finish. Do not send it again. The links below show where it stopped.</Notice>}
          <div className="flex flex-wrap gap-4">
            {done.result.steps.filter(s => s.txHash).map((s, i) => <ExplorerLink key={i} href={s.explorerUrl ?? txUrl(chains.find(c => c.id === from?.id), s.txHash ?? '')} label={s.name} />)}
          </div>
        </div>
      )}
    </div>
  )
}
