import { useMemo, useState } from 'react'
import { Loader2, ArrowRight } from 'lucide-react'
import { kit, listChains, friendlyKitError, asChain, ARC_CHAIN, IS_MAINNET, type BridgeQuote, type BridgeOutcome } from '@/kit/kit'
import { useKitAdapter } from '@/kit/useKitAdapter'
import { useBalances } from '@/kit/useBalances'
import { useAutoQuote } from '@/kit/useAutoQuote'
import { WalletPicker } from '../WalletPicker'
import { ChainSelect, PayBox, ReceiveBox, Notice, ExplorerLink, Row, isValidAmount, fmt } from './shared'

const QUOTE_LIFETIME_MS = 90_000
type Speed = 'FAST' | 'SLOW'

interface Reviewed { key: string; at: number; account: string; amount: string; speed: Speed; quote: BridgeQuote }

export function BridgeTab() {
  const chains = useMemo(() => listChains('bridge'), [])
  const { getAdapter, getQuoteAdapter, address, isConnected } = useKitAdapter(chains)
  const [fromId, setFromId] = useState(chains.find(c => c.id !== ARC_CHAIN)?.id ?? chains[0]?.id ?? '')
  const [toId, setToId] = useState(ARC_CHAIN)
  const [amount, setAmount] = useState('')
  const [speed, setSpeed] = useState<Speed>('FAST')
  const [busy, setBusy] = useState<'send' | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState<BridgeOutcome | null>(null)
  const [refresh, setRefresh] = useState(0)

  const from = chains.find(c => c.id === fromId)
  const { holdings, loading: loadingBalances } = useBalances(from, address, refresh)
  const safeTo = toId !== fromId ? toId : (chains.find(c => c.id !== fromId)?.id ?? toId)
  const to = chains.find(c => c.id === safeTo)
  const key = `${fromId}|${safeTo}|${amount}|${speed}|${address ?? ''}`
  const canQuote = isConnected && !!from && !!to && fromId !== safeTo && isValidAmount(amount) && busy === null

  const { quote: reviewed, quotedAt, quoting, error: quoteError } = useAutoQuote<Reviewed>({
    enabled: canQuote,
    key,
    run: async () => {
      if (!from || !address) throw new Error('Connect your wallet first.')
      const adapter = await getQuoteAdapter(from)
      // When Circle can submit the final mint it does, so the wallet never has to switch back.
      const base = { from: { adapter, chain: asChain(from.id) }, amount: amount.trim(), config: { transferSpeed: speed } }
      const quote = to?.forwarderDestination
        ? await kit.estimateBridge({ ...base, to: { chain: asChain(safeTo), recipientAddress: address, useForwarder: true } })
        : await kit.estimateBridge({ ...base, to: { adapter, chain: asChain(safeTo) } })
      return { key, at: Date.now(), account: address, amount: amount.trim(), speed, quote }
    },
  })
  const fresh = reviewed !== null

  async function confirm() {
    if (!reviewed || !from) return
    if (!fresh) { setError('Your inputs changed. Review the quote again.'); return }
    if (Date.now() - quotedAt > QUOTE_LIFETIME_MS) { setError('This quote is more than a minute and a half old. Review it again.'); return }
    if (address !== reviewed.account) { setError('Your wallet account changed. Review the quote again.'); return }
    setError(null); setBusy('send')
    try {
      const adapter = await getAdapter(from)
      const base = { from: { adapter, chain: asChain(from.id) }, amount: reviewed.amount, config: { transferSpeed: reviewed.speed } }
      const result = to?.forwarderDestination
        ? await kit.bridge({ ...base, to: { chain: asChain(safeTo), recipientAddress: reviewed.account, useForwarder: true } })
        : await kit.bridge({ ...base, to: { adapter, chain: asChain(safeTo) } })
      setDone(result)
      setAmount('')
      setRefresh(r => r + 1)
    } catch (e) {
      setError(friendlyKitError(e))
    } finally {
      setBusy(null)
    }
  }

  return (
    <div className="space-y-4">
      <Notice tone="info">Bridge moves USDC between chains with Circle's CCTP. It is the fastest way to bring USDC you already hold on another chain to Arc.</Notice>
      <div className="grid sm:grid-cols-[1fr_auto_1fr] items-end gap-3">
        <ChainSelect label="From" value={fromId} onChange={setFromId} chains={chains} />
        <ArrowRight size={18} className="hidden sm:block mb-3 text-[var(--muted)]" />
        <ChainSelect label="To" value={safeTo} onChange={setToId} chains={chains.filter(c => c.id !== fromId)} />
      </div>
      <PayBox
        label="You send" chain={from} tokens={['USDC']} token="USDC" onToken={() => undefined}
        amount={amount} onAmount={setAmount} holdings={holdings} loading={loadingBalances}
      />
      <ReceiveBox
        amountText={fresh && reviewed ? `≈ ${fmt(reviewed.amount)}` : quoting ? 'Getting quote…' : '—'}
        footer={<>USDC on {to?.label}, sent to your own wallet. The address cannot be changed here.</>}
      >
        <span className="rounded-full px-3 py-1 text-sm font-semibold text-[var(--ink)]" style={{ background: 'rgba(20,184,166,0.14)', border: '1px solid rgba(20,184,166,0.35)' }}>USDC</span>
      </ReceiveBox>
      <p className="text-xs text-[var(--ink-2)]">
        {speed === 'FAST' ? 'Fast transfer. Most take about 8 to 20 seconds.' : 'Standard transfer. It can take about 15 to 20 minutes.'}
      </p>
      <details className="text-xs text-[var(--muted)]">
        <summary className="cursor-pointer select-none">Advanced</summary>
        <label className="mt-2 flex items-start gap-2">
          <input type="checkbox" checked={speed === 'SLOW'} onChange={e => setSpeed(e.target.checked ? 'SLOW' : 'FAST')} className="mt-0.5" />
          <span>Use the standard (slower) transfer. It skips the small fast-transfer fee but waits for the source chain to finalize.</span>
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
            <Row label="You send" value={`${reviewed.amount} USDC on ${from?.label}`} />
            <Row label="You receive" value={`about ${reviewed.amount} USDC on ${to?.label}, minus the fees below`} />
            <Row label="Speed" value={reviewed.speed === 'FAST' ? 'Fast, about 8 to 20 seconds' : 'Standard, about 15 to 20 minutes'} />
            {reviewed.quote.gasFees.filter(g => g.fees).map((g, i) => <Row key={i} label={`Network fee (${g.name})`} value={`${fmt(g.fees?.fee)} ${g.token}`} />)}
            {reviewed.quote.fees.filter(f => f.amount !== null).map((f, i) => <Row key={i} label={`Fee (${f.type})`} value={`${fmt(f.amount)} ${f.token}`} />)}
          </div>
          {IS_MAINNET && <Notice tone="warn">This uses real money on mainnet and cannot be undone. Start with a small amount.</Notice>}
          {Number(reviewed.amount) > 100 && <Notice tone="warn">This is more than 100 USDC. Double check the chains and the amount.</Notice>}
          <button type="button" className="btn-primary w-full flex items-center justify-center gap-2" disabled={busy !== null} onClick={() => void confirm()}>
            {busy === 'send' ? <><Loader2 size={15} className="animate-spin" />Confirm each step in your wallet…</> : `Bridge ${reviewed.amount} USDC to ${to?.label}`}
          </button>
        </div>
      )}
      {done && (
        <div className="card card-blue space-y-2">
          {done.state === 'success'
            ? <Notice tone="ok">Done. About {done.amount} USDC arrived on {to?.label}.</Notice>
            : <Notice tone="warn">The transfer did not finish. Do not send it again. The links below show where it stopped.</Notice>}
          <div className="flex flex-wrap gap-4">
            {done.steps.filter(s => s.txHash).map((s, i) => <ExplorerLink key={i} href={s.explorerUrl ?? null} label={s.name} />)}
          </div>
        </div>
      )}
    </div>
  )
}
