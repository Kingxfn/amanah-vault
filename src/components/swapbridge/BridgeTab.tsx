import { useMemo, useState } from 'react'
import { Loader2, ArrowRight } from 'lucide-react'
import { kit, listChains, friendlyKitError, asChain, ARC_CHAIN, IS_MAINNET, type BridgeQuote, type BridgeOutcome } from '@/kit/kit'
import { useKitAdapter } from '@/kit/useKitAdapter'
import { AmountInput, ChainSelect, Notice, ExplorerLink, Row, isValidAmount, pillStyle, fmt } from './shared'

const QUOTE_LIFETIME_MS = 90_000
type Speed = 'FAST' | 'SLOW'

interface Reviewed { key: string; at: number; account: string; amount: string; speed: Speed; quote: BridgeQuote }

export function BridgeTab() {
  const chains = useMemo(() => listChains('bridge'), [])
  const { getAdapter, address, isConnected } = useKitAdapter(chains)
  const [fromId, setFromId] = useState(chains.find(c => c.id !== ARC_CHAIN)?.id ?? chains[0]?.id ?? '')
  const [toId, setToId] = useState(ARC_CHAIN)
  const [amount, setAmount] = useState('')
  const [speed, setSpeed] = useState<Speed>('FAST')
  const [reviewed, setReviewed] = useState<Reviewed | null>(null)
  const [busy, setBusy] = useState<'quote' | 'send' | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState<BridgeOutcome | null>(null)

  const from = chains.find(c => c.id === fromId)
  const safeTo = toId !== fromId ? toId : (chains.find(c => c.id !== fromId)?.id ?? toId)
  const to = chains.find(c => c.id === safeTo)
  const key = `${fromId}|${safeTo}|${amount}|${speed}|${address ?? ''}`
  const fresh = reviewed !== null && reviewed.key === key
  const canQuote = isConnected && !!from && !!to && fromId !== safeTo && isValidAmount(amount) && busy === null

  async function review() {
    if (!from || !address) return
    setError(null); setDone(null); setReviewed(null); setBusy('quote')
    try {
      const adapter = await getAdapter(from)
      // When Circle can submit the final mint it does, so the wallet never has to switch back.
      const base = { from: { adapter, chain: asChain(from.id) }, amount: amount.trim(), config: { transferSpeed: speed } }
      const quote = to?.forwarderDestination
        ? await kit.estimateBridge({ ...base, to: { chain: asChain(safeTo), recipientAddress: address, useForwarder: true } })
        : await kit.estimateBridge({ ...base, to: { adapter, chain: asChain(safeTo) } })
      setReviewed({ key, at: Date.now(), account: address, amount: amount.trim(), speed, quote })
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
    setError(null); setBusy('send')
    try {
      const adapter = await getAdapter(from)
      const base = { from: { adapter, chain: asChain(from.id) }, amount: reviewed.amount, config: { transferSpeed: reviewed.speed } }
      const result = to?.forwarderDestination
        ? await kit.bridge({ ...base, to: { chain: asChain(safeTo), recipientAddress: reviewed.account, useForwarder: true } })
        : await kit.bridge({ ...base, to: { adapter, chain: asChain(safeTo) } })
      setDone(result)
      setReviewed(null)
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
      <AmountInput value={amount} onChange={setAmount} label="Amount of USDC" />
      <div className="space-y-1.5">
        <label className="label-sm">Speed</label>
        <div className="flex gap-2">
          {(['FAST', 'SLOW'] as const).map(s => (
            <button key={s} type="button" onClick={() => setSpeed(s)} style={pillStyle(speed === s)} className="btn-ghost text-xs px-3 py-1.5">
              {s === 'FAST' ? 'Fast (under a minute, small fee)' : 'Standard (about 15 to 20 min, no fast fee)'}
            </button>
          ))}
        </div>
      </div>
      <p className="text-[11px] text-[var(--muted)]">The USDC goes to your own wallet on the other chain. The address cannot be changed here.</p>
      <button type="button" className="btn-primary w-full flex items-center justify-center gap-2" disabled={!canQuote} onClick={() => void review()}>
        {busy === 'quote' ? <><Loader2 size={15} className="animate-spin" />Getting your quote…</> : isConnected ? 'Get quote' : 'Connect your wallet first'}
      </button>
      {error && <Notice tone="error">{error}</Notice>}
      {fresh && reviewed && (
        <div className="card card-teal space-y-3">
          <h4 className="display text-base font-semibold text-[var(--ink)]">Review before you confirm</h4>
          <div className="space-y-1.5">
            <Row label="You send" value={`${reviewed.amount} USDC on ${from?.label}`} />
            <Row label="You receive" value={`about ${reviewed.amount} USDC on ${to?.label}, minus the fees below`} />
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
