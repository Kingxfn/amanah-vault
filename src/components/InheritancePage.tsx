import { useEffect, useMemo, useState } from 'react'
import {
  useAccount, useReadContract, useReadContracts, useWriteContract, useWaitForTransactionReceipt,
} from 'wagmi'
import { erc20Abi } from 'viem'
import { Gift, AlertTriangle, RefreshCw } from 'lucide-react'
import { AMANA_VAULT_ADDRESS, AMANA_VAULT_ABI } from '@/contract'
import { AddrLabel } from './AddrLabel'
import { CHAIN_ID, formatUsdc, formatAddress, formatCountdown, parseOnchainError } from '@/utils'
import { getUsdc } from '@/onchain-facts'
import { TxResult } from './TxResult'

const USDC_ADDRESS = (getUsdc(CHAIN_ID)?.address ?? '0x3600000000000000000000000000000000000000') as `0x${string}`
/** Newest vaults scanned for the connected wallet (same cap the rest of the app uses). */
const MAX_SCAN = 60
/** The contract allows at most 10 beneficiaries per vault. */
const MAX_BENEFICIARIES = 10

interface Mine {
  id: bigint
  bps: number
}

export function InheritancePage() {
  const { address, isConnected } = useAccount()

  const { data: vaultCount, isError: countError, refetch: refetchCount } = useReadContract({
    address: AMANA_VAULT_ADDRESS,
    abi: AMANA_VAULT_ABI,
    functionName: 'vaultCount',
    chainId: CHAIN_ID,
    query: { retry: 1 },
  })
  const total = Math.min(Number(vaultCount ?? 0n), MAX_SCAN)

  // One batched read: every beneficiary slot of every scanned vault.
  const calls = useMemo(
    () =>
      Array.from({ length: total }, (_, v) => BigInt(v + 1)).flatMap(id =>
        Array.from({ length: MAX_BENEFICIARIES }, (_, i) => ({
          address: AMANA_VAULT_ADDRESS,
          abi: AMANA_VAULT_ABI,
          functionName: 'beneficiaries' as const,
          args: [id, BigInt(i)] as const,
          chainId: CHAIN_ID,
        })),
      ),
    [total],
  )
  const { data, isLoading, isError, refetch, isFetching } = useReadContracts({
    contracts: calls,
    allowFailure: true,
    query: { enabled: isConnected && total > 0, retry: 1 },
  })
  // Either read failing means we cannot tell the user they have no vaults.
  const failed = countError || isError
  const retry = (): void => { void refetchCount(); void refetch() }

  const mine = useMemo<Mine[]>(() => {
    if (!data || !address) return []
    const out: Mine[] = []
    for (let v = 0; v < total; v++) {
      for (let i = 0; i < MAX_BENEFICIARIES; i++) {
        const r = data[v * MAX_BENEFICIARIES + i]
        if (r?.status !== 'success') continue
        const [wallet, bps] = r.result as readonly [string, number]
        if (wallet.toLowerCase() === address.toLowerCase()) out.push({ id: BigInt(v + 1), bps: Number(bps) })
      }
    }
    return out
  }, [data, address, total])

  return (
    <div className="space-y-6">
      <div>
        <h2 className="display text-2xl font-bold text-[var(--ink)] tracking-tight flex items-center gap-2">
          <Gift size={22} className="text-[var(--accent-teal)]" /> Inheritance for you
        </h2>
        <p className="text-sm text-[var(--muted)] mt-1 text-pretty">
          Vaults where your wallet is listed as a beneficiary. You can only claim after the owner has missed a full check-in period and the release has been finalized.
        </p>
      </div>

      {!isConnected ? (
        <div className="card card-blue text-sm text-[var(--muted)]">Connect your wallet to see vaults that name you.</div>
      ) : (
        <>
          <GasNotice />
          {failed ? (
            <div className="card text-sm" style={{ borderColor: 'rgba(248,113,113,0.35)' }}>
              <div className="flex items-start gap-2 text-[var(--danger)]">
                <AlertTriangle size={15} className="shrink-0 mt-0.5" />
                <span>Could not read vaults from the network. This does not mean you have none. Please try again.</span>
              </div>
              <button onClick={retry} className="btn-ghost mt-3 text-sm gap-2">
                <RefreshCw size={14} /> Retry
              </button>
            </div>
          ) : isLoading || total === 0 && vaultCount === undefined ? (
            <div className="card text-sm text-[var(--muted)] animate-pulse">Checking {total || ''} vaults for your wallet…</div>
          ) : mine.length === 0 ? (
            <div className="card card-teal text-sm text-[var(--muted)] space-y-2">
              <p>No vault lists {formatAddress(address ?? '')} as a beneficiary (checked {total} vault{total === 1 ? '' : 's'}).</p>
              <p className="text-xs">If someone told you about a vault, open Vault Lookup and enter its number.</p>
              {isFetching ? null : (
                <button onClick={() => void refetch()} className="btn-ghost text-xs gap-2"><RefreshCw size={12} /> Check again</button>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              {mine.map(m => <InheritanceCard key={m.id.toString()} id={m.id} bps={m.bps} />)}
            </div>
          )}
        </>
      )}
    </div>
  )
}

/** Claiming is a transaction and Arc pays gas in USDC, so an empty wallet cannot claim. */
function GasNotice() {
  const { address } = useAccount()
  const { data: bal } = useReadContract({
    address: USDC_ADDRESS,
    abi: erc20Abi,
    functionName: 'balanceOf',
    args: [address!],
    chainId: CHAIN_ID,
    query: { enabled: !!address, refetchInterval: 15_000 },
  })
  if (bal === undefined) return null
  const empty = bal === 0n
  return (
    <div
      className="rounded-xl border px-4 py-3 text-xs flex items-start gap-2"
      style={empty
        ? { borderColor: 'rgba(248,113,113,0.40)', background: 'rgba(248,113,113,0.07)', color: '#fca5a5' }
        : { borderColor: 'rgba(120,160,255,0.18)', background: 'rgba(255,255,255,0.03)', color: '#8fa6c4' }}
    >
      <AlertTriangle size={14} className="shrink-0 mt-0.5" />
      <span>
        {empty
          ? 'This wallet has 0 USDC. On Arc, transaction fees are paid in USDC, so you will need a small amount in this wallet before you can claim.'
          : `Claiming pays a small network fee in USDC. Your wallet has ${formatUsdc(bal)} USDC.`}
      </span>
    </div>
  )
}

function InheritanceCard({ id, bps }: { id: bigint; bps: number }) {
  const { address } = useAccount()
  const [now, setNow] = useState(() => Math.floor(Date.now() / 1000))
  useEffect(() => {
    const t = setInterval(() => setNow(Math.floor(Date.now() / 1000)), 1000)
    return () => clearInterval(t)
  }, [])

  const base = { address: AMANA_VAULT_ADDRESS, abi: AMANA_VAULT_ABI, chainId: CHAIN_ID } as const
  const { data: vault, refetch: refetchVault } = useReadContract({ ...base, functionName: 'vaults', args: [id] })
  const { data: balance, refetch: refetchBalance } = useReadContract({ ...base, functionName: 'vaultBalance', args: [id] })
  const { data: claimable, refetch: refetchClaimable } = useReadContract({
    ...base, functionName: 'claimable', args: [id, address!], query: { enabled: !!address },
  })

  const { writeContract, data: hash, isPending, reset } = useWriteContract()
  const { isLoading: confirming, isSuccess } = useWaitForTransactionReceipt({ hash })
  const [err, setErr] = useState<string | null>(null)

  useEffect(() => {
    if (!isSuccess) return
    void refetchVault(); void refetchBalance(); void refetchClaimable()
  }, [isSuccess, refetchVault, refetchBalance, refetchClaimable])

  if (!vault) return <div className="card animate-pulse h-28" />
  const [owner, lastCheckIn, interval, pendingWindow, pendingSince, released, active] = vault
  const deadline = Number(lastCheckIn) + Number(interval)
  const overdue = now >= deadline
  const pending = Number(pendingSince) !== 0 && !released
  const pendingLeft = Number(pendingSince) + Number(pendingWindow) - now

  const status = released
    ? { label: 'Released', color: 'var(--success)' }
    : pending && pendingLeft <= 0
    ? { label: 'Ready to finalize', color: 'var(--danger)' }
    : pending
    ? { label: 'Release pending', color: '#fb923c' }
    : !active
    ? { label: 'Inactive', color: 'var(--muted)' }
    : overdue
    ? { label: 'Overdue', color: 'var(--danger)' }
    : { label: 'Active', color: 'var(--success)' }

  const share = bps / 100
  const estimate = balance !== undefined ? (balance * BigInt(bps)) / 10000n : undefined
  const canClaim = released && (claimable ?? 0n) > 0n

  function handleClaim() {
    setErr(null); reset()
    writeContract({ ...base, functionName: 'claim', args: [id] }, { onError: e => setErr(parseOnchainError(e)) })
  }

  return (
    <div className="card card-purple space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <div className="label-sm">Vault #{id.toString()}</div>
          <div className="text-xs text-[var(--muted)] mt-1">Owner <AddrLabel address={owner} /></div>
        </div>
        <span className="text-xs font-semibold" style={{ color: status.color }}>{status.label}</span>
      </div>

      <div className="grid grid-cols-2 gap-3 text-sm">
        <div>
          <div className="text-xs text-[var(--muted)] mb-0.5">Your share</div>
          <div className="display text-2xl font-bold tabular-nums text-[var(--ink)]">{share}%</div>
        </div>
        <div>
          <div className="text-xs text-[var(--muted)] mb-0.5">{released ? 'You can claim' : 'Estimated share now'}</div>
          <div className="display text-2xl font-bold tabular-nums text-[var(--accent-teal)]">
            {released
              ? formatUsdc(claimable ?? 0n)
              : estimate !== undefined ? formatUsdc(estimate) : '—'}
            <span className="text-xs font-medium text-[var(--muted)] ml-1">USDC</span>
          </div>
        </div>
      </div>

      {!released && (
        <p className="text-xs text-[var(--muted)] text-pretty">
          {pending
            ? pendingLeft > 0
              ? `A release has started. The owner has ${formatCountdown(pendingLeft)} left to cancel by checking in.`
              : 'The release window has ended. Anyone can now finalize it from Vault Lookup.'
            : overdue
            ? 'The check-in period has passed. Anyone can start a release from Vault Lookup.'
            : `The owner must check in within ${formatCountdown(deadline - now)}. Nothing is claimable yet, and the estimate can change if the owner deposits or withdraws.`}
        </p>
      )}

      {canClaim && (
        <button onClick={handleClaim} disabled={isPending || confirming} className="btn-primary w-full text-sm">
          {isPending ? 'Confirm in wallet…' : confirming ? 'Confirming…' : 'Claim my share'}
        </button>
      )}
      {released && !canClaim && (
        <p className="text-xs text-[var(--muted)]">Nothing left to claim for this wallet on this vault.</p>
      )}

      <TxResult hash={hash} isPending={isPending} isConfirming={confirming} isSuccess={isSuccess} error={err} successMsg="Claimed!" />
    </div>
  )
}
