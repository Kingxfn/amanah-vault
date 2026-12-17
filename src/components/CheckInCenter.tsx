import { useEffect, useMemo, useState } from 'react'
import { useAccount, useReadContract, useReadContracts, useWriteContract, useWaitForTransactionReceipt } from 'wagmi'
import { CalendarCheck, CalendarPlus, Check, Copy, HeartPulse, Loader2 } from 'lucide-react'
import { AMANA_VAULT_ABI, AMANA_VAULT_ADDRESS } from '@/contract'
import { CHAIN_ID, chainName, formatCountdown, parseOnchainError } from '@/utils'
import { canRemind, downloadReminder } from '@/ics'
import { copyText, vaultCheckinUrl } from '@/share'
import { TxResult } from './TxResult'
import { WalletPicker } from './WalletPicker'

type VaultTuple = readonly [string, bigint, bigint, bigint, bigint, boolean, boolean]

const MAX_SCAN = 60

/** Every vault you own on one screen, with a large Check in button and the time left on each. */
export function CheckInCenter({ focusId }: { focusId: bigint | null }) {
  const { address, isConnected } = useAccount()
  const { data: count } = useReadContract({ address: AMANA_VAULT_ADDRESS, abi: AMANA_VAULT_ABI, functionName: 'vaultCount', chainId: CHAIN_ID })
  const total = Math.min(Number(count ?? 0n), MAX_SCAN)

  // The vault from a check-in link comes first, even if it is far down the list.
  const ids = useMemo(() => {
    const all = Array.from({ length: total }, (_, i) => BigInt(i + 1))
    if (focusId !== null && Number(focusId) <= Number(count ?? 0n) && !all.includes(focusId)) all.unshift(focusId)
    return all
  }, [total, focusId, count])

  const { data, isLoading, isError, refetch } = useReadContracts({
    contracts: ids.map(id => ({ address: AMANA_VAULT_ADDRESS, abi: AMANA_VAULT_ABI, functionName: 'vaults' as const, args: [id] as const, chainId: CHAIN_ID })),
    query: { enabled: isConnected && ids.length > 0 },
  })

  const owned = useMemo(() => {
    if (!data || !address) return []
    const rows: { id: bigint; vault: VaultTuple }[] = []
    ids.forEach((id, i) => {
      const r = data[i]
      if (r?.status === 'success' && (r.result as VaultTuple)[0].toLowerCase() === address.toLowerCase()) rows.push({ id, vault: r.result })
    })
    // The linked vault goes to the top.
    return rows.sort((a, b) => (a.id === focusId ? -1 : b.id === focusId ? 1 : 0))
  }, [data, ids, address, focusId])

  const focusNotMine = focusId !== null && data && address && ids.includes(focusId) && !owned.some(o => o.id === focusId)

  return (
    <div className="space-y-5" style={{ maxWidth: 640 }}>
      <div>
        <div className="flex items-center gap-2">
          <CalendarCheck size={20} className="text-[#2dd4bf]" />
          <h2 className="display text-2xl font-bold text-[var(--ink)] tracking-tight">Check-in Center</h2>
        </div>
        <p className="text-sm text-[var(--muted)] mt-1.5 leading-relaxed">
          Tap Check in on a vault to restart its whole period. You can also save a calendar reminder with a link that opens this screen.
        </p>
      </div>

      {!isConnected ? (
        <div className="card card-blue text-center space-y-3 py-8">
          <HeartPulse size={34} className="mx-auto text-[var(--muted)]" strokeWidth={1.5} />
          <p className="text-sm text-[var(--muted)]">Connect your wallet to see your vaults.</p>
          <div className="flex justify-center"><WalletPicker /></div>
        </div>
      ) : (
        <>
          {focusNotMine && (
            <div className="card card-blue text-sm text-[var(--muted)]">
              Vault #{focusId?.toString()} belongs to a different wallet. Connect the wallet that created it to check in.
            </div>
          )}
          {isLoading && <p className="text-sm text-[var(--muted)] flex items-center gap-2"><Loader2 size={14} className="animate-spin" />Looking for your vaults…</p>}
          {isError && <div className="card card-blue text-sm text-[var(--muted)]">Could not read your vaults. <button type="button" className="underline" onClick={() => void refetch()}>Try again</button></div>}
          {!isLoading && !isError && owned.length === 0 && !focusNotMine && (
            <div className="card card-teal text-center text-sm text-[var(--muted)] py-8">No vaults for this wallet yet. Create one from Create Vault.</div>
          )}
          {owned.map(o => (
            <CheckInRow key={o.id.toString()} vaultId={o.id} vault={o.vault} focused={o.id === focusId} onDone={() => void refetch()} />
          ))}
        </>
      )}
    </div>
  )
}

function CheckInRow({ vaultId, vault, focused, onDone }: { vaultId: bigint; vault: VaultTuple; focused: boolean; onDone: () => void }) {
  const [, lastCheckIn, interval, , pendingSince, released, active] = vault
  const [now, setNow] = useState(() => Math.floor(Date.now() / 1000))
  const [copied, setCopied] = useState(false)
  const [txError, setTxError] = useState<string | null>(null)
  const { writeContract, data: hash, isPending, reset } = useWriteContract()
  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({ hash })

  useEffect(() => {
    const t = setInterval(() => setNow(Math.floor(Date.now() / 1000)), 1000)
    return () => clearInterval(t)
  }, [])
  useEffect(() => { if (isSuccess) onDone() }, [isSuccess, onDone])

  const period = Number(interval)
  const deadline = Number(lastCheckIn) + period
  const left = deadline - now
  const elapsed = Math.min(1, Math.max(0, (now - Number(lastCheckIn)) / period))
  const pending = pendingSince > 0n && !released
  const soon = left > 0 && left < Math.max(3600, period * 0.25)
  const [label, color] = released ? ['Released', '#94a3b8']
    : pending ? ['Release pending', '#fb923c']
    : left <= 0 ? ['Overdue', '#f87171']
    : soon ? ['Check in soon', '#facc15']
    : ['Active', '#34d399']
  const link = vaultCheckinUrl(vaultId)
  const busy = isPending || isConfirming

  function checkIn() {
    setTxError(null)
    reset()
    writeContract({ address: AMANA_VAULT_ADDRESS, abi: AMANA_VAULT_ABI, functionName: 'checkIn', args: [vaultId] }, { onError: e => setTxError(parseOnchainError(e)) })
  }

  return (
    <div className={`card ${focused ? 'card-teal' : 'card-blue'} space-y-3`} style={focused ? { boxShadow: '0 0 0 1px rgba(45,212,191,0.45), 0 18px 50px rgba(20,184,166,0.12)' } : undefined}>
      {focused && <p className="text-[11px] font-semibold uppercase tracking-wider text-[#2dd4bf]">From your check-in link</p>}
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="display font-extrabold tabular-nums text-[var(--ink)]" style={{ fontSize: 24, lineHeight: 1.1 }}>Vault #{vaultId.toString()}</div>
          <div className="text-xs text-[var(--muted)] mt-1">Period {formatCountdown(period)} · last check-in {new Date(Number(lastCheckIn) * 1000).toLocaleString()}</div>
        </div>
        <span style={{ fontSize: 11, fontWeight: 700, color, border: `1px solid ${color}55`, background: `${color}14`, borderRadius: 999, padding: '3px 10px', whiteSpace: 'nowrap' }}>{label}</span>
      </div>

      {!released && (
        <div className="space-y-1.5">
          <div style={{ height: 8, borderRadius: 999, background: 'rgba(255,255,255,0.08)', overflow: 'hidden' }}>
            <div style={{ width: `${(elapsed * 100).toFixed(1)}%`, height: '100%', background: color, transition: 'width 1s linear' }} />
          </div>
          <div className="text-xs text-[var(--muted)] tabular-nums">
            {left > 0 ? `Next check-in due in ${formatCountdown(left)}` : 'The check-in time has passed.'} · {new Date(deadline * 1000).toLocaleString()}
          </div>
        </div>
      )}

      {pending && <p className="text-xs text-orange-300">A release has started. Checking in now cancels it while the release window is open.</p>}

      {!released && active && (
        <button type="button" className="btn-primary w-full flex items-center justify-center gap-2" style={{ fontSize: 16, padding: '12px 16px' }} disabled={busy} onClick={checkIn}>
          {busy ? <Loader2 size={16} className="animate-spin" /> : <HeartPulse size={16} />}
          {busy ? 'Working…' : 'Check in now'}
        </button>
      )}

      <div className="flex flex-wrap gap-2">
        {!released && canRemind(period) && (
          <button type="button" className="btn-ghost text-xs px-3 py-1.5 flex items-center gap-1.5" onClick={() => downloadReminder(vaultId, deadline, period, link, chainName())}>
            <CalendarPlus size={13} /> Add reminder to calendar
          </button>
        )}
        {!released && !canRemind(period) && <span className="text-[11px] text-[var(--muted)]">Calendar reminders need a period of at least 1 day.</span>}
        {link && (
          <button type="button" className="btn-ghost text-xs px-3 py-1.5 flex items-center gap-1.5"
            onClick={() => { void copyText(link).then(ok => { if (ok) { setCopied(true); setTimeout(() => setCopied(false), 1800) } }) }}>
            {copied ? <Check size={13} /> : <Copy size={13} />} {copied ? 'Copied' : 'Copy check-in link'}
          </button>
        )}
      </div>

      <TxResult hash={hash} isPending={isPending} isConfirming={isConfirming} isSuccess={isSuccess} error={txError} successMsg="Checked in. Your period has restarted." />
    </div>
  )
}
