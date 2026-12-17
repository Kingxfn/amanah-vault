import { useCallback, useEffect, useState } from 'react'
import { usePublicClient } from 'wagmi'
import { decodeEventLog, pad, toEventSelector, toHex, type Hex } from 'viem'
import {
  ArrowDownToLine, ArrowUpFromLine, CheckCircle2, Users, Flag, Undo2, Unlock, HandCoins, Sparkles, ExternalLink, type LucideIcon,
} from 'lucide-react'
import { AMANA_VAULT_ADDRESS, AMANA_VAULT_ABI } from '@/contract'
import { useNames } from '@/names'
import { CHAIN_ID, formatAddress, formatUsdc, txExplorerUrl } from '@/utils'
import {
  scanChanges, retrying, loadCachedHistory, saveCachedHistory, mergeEvents, firstBlockHint,
  type ChangeSource, type HistoryEvent, type HistoryKind,
} from '@/vaultHistory'

const LOOK: Record<HistoryKind, { label: string; color: string; Icon: LucideIcon }> = {
  created:          { label: 'Vault created',        color: '#a78bfa', Icon: Sparkles },
  deposit:          { label: 'Deposit',              color: '#4ade80', Icon: ArrowDownToLine },
  withdraw:         { label: 'Withdrawal',           color: '#fbbf24', Icon: ArrowUpFromLine },
  checkin:          { label: 'Check-in',             color: '#2dd4bf', Icon: CheckCircle2 },
  beneficiaries:    { label: 'Beneficiaries updated', color: '#a78bfa', Icon: Users },
  releaseStarted:   { label: 'Release started',      color: '#fb923c', Icon: Flag },
  releaseCancelled: { label: 'Release cancelled',    color: '#2dd4bf', Icon: Undo2 },
  released:         { label: 'Release finalized',    color: '#60a5fa', Icon: Unlock },
  claimed:          { label: 'Claimed',              color: '#4ade80', Icon: HandCoins },
}

function span(seconds: bigint | undefined): string {
  if (seconds === undefined) return ''
  const s = Number(seconds)
  if (s % 86400 === 0) return `${s / 86400} day${s / 86400 === 1 ? '' : 's'}`
  if (s % 3600 === 0) return `${s / 3600} hour${s / 3600 === 1 ? '' : 's'}`
  if (s % 60 === 0) return `${s / 60} minute${s / 60 === 1 ? '' : 's'}`
  return `${s} seconds`
}

function detail(e: HistoryEvent, names: Record<string, string>): string {
  const who = e.actor ? (names[e.actor.toLowerCase()] ?? formatAddress(e.actor)) : ''
  const n = e.count !== undefined ? `${e.count} beneficiar${e.count === 1n ? 'y' : 'ies'}` : ''
  switch (e.kind) {
    case 'created':          return `Check-in every ${span(e.interval)}, ${span(e.window)} release delay, ${n}`
    case 'deposit':          return `+${formatUsdc(e.amount ?? 0n)} USDC from ${who}`
    case 'withdraw':         return `-${formatUsdc(e.amount ?? 0n)} USDC`
    case 'checkin':          return 'Timer restarted'
    case 'beneficiaries':    return `Now ${n}`
    case 'releaseStarted':   return `Started by ${who}. The owner has ${span(e.window)} to cancel`
    case 'releaseCancelled': return 'The owner checked in'
    case 'released':         return `${formatUsdc(e.amount ?? 0n)} USDC split between ${n}`
    case 'claimed':          return `${formatUsdc(e.amount ?? 0n)} USDC claimed by ${who}`
  }
}

function when(ts: number): string {
  if (!ts) return 'Date unavailable'
  return new Date(ts * 1000).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })
}

/** Multicall3 lives at this address on every Arc network; naming it here also covers chain definitions that omit it. */
const MULTICALL3 = '0xcA11bde05977b3631167028862bE2a173976CA11' as const

const EVENT_TOPICS = AMANA_VAULT_ABI.filter(item => item.type === 'event').map(item => toEventSelector(item))

function toHistoryEvent(log: { data: Hex; topics: readonly Hex[]; blockNumber: bigint | null; logIndex: number | null; transactionHash: Hex | null }): HistoryEvent | null {
  let decoded
  try {
    decoded = decodeEventLog({ abi: AMANA_VAULT_ABI, data: log.data, topics: log.topics as [Hex, ...Hex[]] })
  } catch {
    return null
  }
  const base = { blockNumber: log.blockNumber ?? 0n, logIndex: log.logIndex ?? 0, txHash: log.transactionHash ?? '', timestamp: 0 }
  const a = decoded.args as unknown as Record<string, bigint | string>
  switch (decoded.eventName) {
    case 'VaultCreated':          return { ...base, kind: 'created', actor: a.owner as string, interval: a.checkInInterval as bigint, window: a.pendingWindow as bigint, count: a.beneficiaryCount as bigint }
    case 'Deposited':             return { ...base, kind: 'deposit', actor: a.sender as string, amount: a.amount as bigint }
    case 'CheckedIn':             return { ...base, kind: 'checkin', actor: a.owner as string }
    case 'Withdrawn':             return { ...base, kind: 'withdraw', actor: a.owner as string, amount: a.amount as bigint }
    case 'BeneficiariesUpdated':  return { ...base, kind: 'beneficiaries', actor: a.owner as string, count: a.beneficiaryCount as bigint }
    case 'PendingReleaseStarted': return { ...base, kind: 'releaseStarted', actor: a.caller as string, window: a.pendingWindow as bigint }
    case 'ReleaseCancelled':      return { ...base, kind: 'releaseCancelled', actor: a.owner as string }
    case 'Released':              return { ...base, kind: 'released', actor: a.caller as string, amount: a.totalDistributed as bigint, count: a.beneficiaryCount as bigint }
    case 'Claimed':               return { ...base, kind: 'claimed', actor: a.beneficiary as string, amount: a.amount as bigint }
    default:                      return null
  }
}

const cacheKeyFor = (vaultId: bigint) => `amanah:history:v2:${CHAIN_ID}:${AMANA_VAULT_ADDRESS.toLowerCase()}:${vaultId.toString()}`

/** Everything that has happened to one vault, newest first. Works for owners and visitors alike. */
export function VaultHistoryPanel({ vaultId }: { vaultId: bigint }) {
  const names = useNames()
  const publicClient = usePublicClient({ chainId: CHAIN_ID })
  const [events, setEvents] = useState<HistoryEvent[] | null>(() => loadCachedHistory(cacheKeyFor(vaultId))?.events ?? null)
  const [loading, setLoading] = useState(true)
  const [failed, setFailed] = useState(false)
  const [lookups, setLookups] = useState(0)

  const run = useCallback(async () => {
    if (!publicClient) return
    const cacheKey = cacheKeyFor(vaultId)
    const cached = loadCachedHistory(cacheKey)
    try {
      const idTopic = pad(toHex(vaultId), { size: 32 })
      // Who can claim now: used so a claim (which changes nothing else on the vault) is still noticed.
      const current = await retrying(() => publicClient.multicall({
        allowFailure: true,
        multicallAddress: MULTICALL3,
        contracts: Array.from({ length: 10 }, (_, i) => ({
          address: AMANA_VAULT_ADDRESS, abi: AMANA_VAULT_ABI, functionName: 'beneficiaries' as const, args: [vaultId, BigInt(i)] as const,
        })),
      }))
      const wallets = current.flatMap(r => (r.status === 'success' ? [(r.result)[0]] : []))

      const source: ChangeSource = {
        latestBlock: () => retrying(() => publicClient.getBlockNumber()),
        fingerprintAt: block => retrying(async () => {
          const calls = [
            { address: AMANA_VAULT_ADDRESS, abi: AMANA_VAULT_ABI, functionName: 'vaults', args: [vaultId] },
            { address: AMANA_VAULT_ADDRESS, abi: AMANA_VAULT_ABI, functionName: 'vaultBalance', args: [vaultId] },
            ...Array.from({ length: 10 }, (_, i) => (
              { address: AMANA_VAULT_ADDRESS, abi: AMANA_VAULT_ABI, functionName: 'beneficiaries', args: [vaultId, BigInt(i)] }
            )),
            ...wallets.map(w => (
              { address: AMANA_VAULT_ADDRESS, abi: AMANA_VAULT_ABI, functionName: 'claimable', args: [vaultId, w] }
            )),
          ]
          // The call list is built at run time, so its exact types cannot be known ahead of time.
          const res = (await publicClient.multicall({
            allowFailure: true,
            multicallAddress: MULTICALL3,
            blockNumber: block,
            contracts: calls as never,
          })) as readonly { status: string; result?: unknown }[]
          return res.map(r => (r.status === 'success' ? JSON.stringify(r.result, (_k, v: unknown) => (typeof v === 'bigint' ? v.toString() : v)) : 'x')).join('|')
        }),
        eventsIn: (from, to) => retrying(async () => {
          const logs = await publicClient.request({
            method: 'eth_getLogs',
            params: [{
              address: AMANA_VAULT_ADDRESS,
              fromBlock: toHex(from),
              toBlock: to === 'latest' ? 'latest' : toHex(to),
              topics: [EVENT_TOPICS, idTopic],
            }],
          })
          return logs.flatMap(l => {
            const e = toHistoryEvent({
              data: l.data, topics: l.topics as readonly Hex[],
              blockNumber: l.blockNumber ? BigInt(l.blockNumber) : null,
              logIndex: l.logIndex ? Number(BigInt(l.logIndex)) : null,
              transactionHash: l.transactionHash,
            })
            return e ? [e] : []
          })
        }),
      }

      const start = cached ? cached.scannedTo : firstBlockHint(CHAIN_ID, AMANA_VAULT_ADDRESS)
      const result = await scanChanges(source, start, setLookups)
      let all = mergeEvents(cached?.events ?? [], result.events)

      // Block times, only for events we have not dated yet.
      const missing = [...new Set(all.filter(e => !e.timestamp).map(e => e.blockNumber))]
      const times = new Map<bigint, number>()
      let next = 0
      const worker = async () => {
        while (next < missing.length) {
          const blockNumber = missing[next++]
          const block = await retrying(() => publicClient.getBlock({ blockNumber }))
          times.set(blockNumber, Number(block.timestamp))
        }
      }
      await Promise.all(Array.from({ length: Math.min(4, missing.length) }, worker))
      all = all.map(e => (e.timestamp ? e : { ...e, timestamp: times.get(e.blockNumber) ?? 0 }))

      setEvents(all)
      if (result.complete) saveCachedHistory(cacheKey, result.scannedTo, all)
      setFailed(false)
    } catch {
      setFailed(true)
    } finally {
      setLoading(false)
    }
  }, [publicClient, vaultId])

  useEffect(() => {
    // Started on the next tick so opening the panel never blocks the click that opened it.
    const timer = setTimeout(() => { void run() }, 0)
    return () => clearTimeout(timer)
  }, [run])

  const retry = () => { setFailed(false); setLoading(true); setLookups(0); void run() }
  const hasRows = !!events && events.length > 0

  return (
    <div style={{ marginTop: 8, borderRadius: 10, border: '1px solid rgba(59,130,246,0.18)', background: 'rgba(10,16,36,0.85)', padding: '10px 12px' }}>
      {loading && !hasRows ? (
        <p className="text-xs text-[var(--muted)] text-center py-2">
          Searching the chain for this vault's history…{lookups > 0 ? ` (${lookups} lookups)` : ''}
        </p>
      ) : failed && !hasRows ? (
        <div className="text-center py-2">
          <p className="text-xs" style={{ color: '#fca5a5' }}>Could not load the vault history. The network may be busy.</p>
          <button type="button" onClick={retry} className="btn-ghost text-xs mt-2 px-3 py-1">Try again</button>
        </div>
      ) : !hasRows ? (
        <p className="text-xs text-[var(--muted)] text-center py-2">No activity found for this vault yet.</p>
      ) : (
        <div style={{ maxHeight: 340, overflowY: 'auto' }}>
          {loading && <p className="text-xs text-[var(--muted)] pb-2">Checking for newer activity…</p>}
          <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
            {events.map(e => {
              const { label, color, Icon } = LOOK[e.kind]
              return (
                <li key={`${e.txHash}:${e.logIndex}`} style={{ display: 'flex', gap: 10, padding: '8px 0', borderTop: '1px solid rgba(148,163,184,0.10)' }}>
                  <span style={{ width: 26, height: 26, borderRadius: 8, flexShrink: 0, display: 'grid', placeItems: 'center', background: `${color}1f`, color }}>
                    <Icon size={14} />
                  </span>
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                      <span className="text-xs font-semibold" style={{ color }}>{label}</span>
                      {e.txHash && (
                        <a href={txExplorerUrl(e.txHash)} target="_blank" rel="noopener noreferrer" title="View on explorer"
                          className="text-[var(--muted)] hover:text-[var(--accent-hover)]" style={{ display: 'flex', alignItems: 'center' }}>
                          <ExternalLink size={11} />
                        </a>
                      )}
                    </div>
                    <p className="text-xs text-[var(--ink-2)]" style={{ margin: '2px 0 0', overflowWrap: 'anywhere' }}>{detail(e, names)}</p>
                    <p className="text-[11px] text-[var(--muted)]" style={{ margin: '2px 0 0' }}>{when(e.timestamp)}</p>
                  </div>
                </li>
              )
            })}
          </ul>
          {failed && <p className="text-xs pt-2" style={{ color: '#fca5a5' }}>Some recent activity could not be loaded. <button type="button" onClick={retry} style={{ textDecoration: 'underline' }}>Try again</button></p>}
        </div>
      )}
    </div>
  )
}
