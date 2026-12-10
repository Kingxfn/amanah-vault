import { useState, useMemo, useEffect } from 'react'
import { useAccount, useWriteContract, useWaitForTransactionReceipt } from 'wagmi'
import { decodeEventLog } from 'viem'
import { Plus, Trash2, ExternalLink, Calendar } from 'lucide-react'
import { AMANA_VAULT_ADDRESS, AMANA_VAULT_ABI } from '@/contract'
import { INTERVAL_OPTIONS, PENDING_WINDOW_OPTIONS, parseOnchainError, txExplorerUrl, EXPLORER_BASE } from '@/utils'
import { TxResult } from './TxResult'
import { ChainGuard } from './ChainGuard'

const EXPLORER_HOST = EXPLORER_BASE.replace('https://', '')

interface BeneficiaryRow {
  wallet: string
  pct: string
}

const PRESET_IDX_CUSTOM = -1
const IS_MAINNET = import.meta.env.VITE_ARC_MAINNET === 'true'

type Unit = 'days' | 'minutes'
/**
 * Minutes are for testing. They are always available on testnet. On mainnet they
 * appear only while VITE_ENABLE_TEST_MINUTES=true (remove that variable to hide them again).
 */
const ENABLE_MINUTES = !IS_MAINNET || import.meta.env.VITE_ENABLE_TEST_MINUTES === 'true'
const effectiveUnit = (u: Unit): Unit => (ENABLE_MINUTES ? u : 'days')
const unitSeconds = (u: Unit): number => (effectiveUnit(u) === 'minutes' ? 60 : 86400)

function UnitToggle({ value, onChange }: { value: Unit; onChange: (u: Unit) => void }) {
  if (!ENABLE_MINUTES) return null
  return (
    <div role="group" aria-label="Unit" className="inline-flex rounded-lg overflow-hidden shrink-0" style={{ border: '1px solid rgba(255,255,255,0.12)' }}>
      {(['days', 'minutes'] as const).map(u => (
        <button
          key={u}
          type="button"
          onClick={() => onChange(u)}
          aria-pressed={value === u}
          className="px-3 py-2 text-xs font-medium"
          style={{
            background: value === u ? 'linear-gradient(135deg,#3b82f6,#8b5cf6)' : 'rgba(255,255,255,0.04)',
            color: value === u ? '#fff' : '#b8cfeb',
            minHeight: 40,
          }}
        >
          {u}
        </button>
      ))}
    </div>
  )
}

export function CreateVaultForm({ onCreated }: { onCreated?: () => void }) {
  const { isConnected } = useAccount()

  // Beneficiaries
  const [rows, setRows] = useState<BeneficiaryRow[]>([{ wallet: '', pct: '100' }])

  // Check-in interval
  const [intervalIdx, setIntervalIdx] = useState(IS_MAINNET ? 1 : 1) // default 7 days (idx 1 on mainnet, idx 1 on testnet after filtering)
  const [customDays, setCustomDays] = useState('')
  const [customUnit, setCustomUnit] = useState<Unit>('days')
  const isCustomInterval = intervalIdx === PRESET_IDX_CUSTOM

  // Release delay (pendingWindow)
  const visiblePendingOptions = IS_MAINNET
    ? PENDING_WINDOW_OPTIONS.filter(o => !o.testOnly)
    : PENDING_WINDOW_OPTIONS
  const [pendingIdx, setPendingIdx] = useState(IS_MAINNET ? 0 : 0) // default 1 min test / 3 days mainnet
  const [customPendingDays, setCustomPendingDays] = useState('')
  const [customPendingUnit, setCustomPendingUnit] = useState<Unit>('days')
  const isCustomPending = pendingIdx === PRESET_IDX_CUSTOM

  // Filter check-in options by environment
  const visibleIntervalOptions = IS_MAINNET
    ? INTERVAL_OPTIONS.filter(o => !o.testOnly)
    : INTERVAL_OPTIONS

  const [acknowledged, setAcknowledged] = useState(false)
  const [testAck, setTestAck] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [newVaultId, setNewVaultId] = useState<bigint | null>(null)

  const { writeContract, data: hash, isPending, reset } = useWriteContract()
  const { isLoading: isConfirming, isSuccess, data: receipt } = useWaitForTransactionReceipt({ hash })

  // Extract vault ID from VaultCreated event in the receipt
  useEffect(() => {
    if (!isSuccess || !receipt) return
    for (const log of receipt.logs) {
      try {
        const decoded = decodeEventLog({ abi: AMANA_VAULT_ABI, data: log.data, topics: log.topics })
        if (decoded.eventName === 'VaultCreated') {
          setNewVaultId((decoded.args as { vaultId: bigint }).vaultId)
          break
        }
      } catch { /* not this event */ }
    }
  }, [isSuccess, receipt])

  // Seconds from interval selection
  const intervalSeconds = useMemo(() => {
    if (isCustomInterval) return Math.max(1, Math.floor(parseFloat(customDays) || 0)) * unitSeconds(customUnit)
    return visibleIntervalOptions[intervalIdx]?.seconds ?? 0
  }, [isCustomInterval, intervalIdx, customDays, customUnit, visibleIntervalOptions])

  // Seconds from pending window selection
  const pendingWindowSeconds = useMemo(() => {
    if (isCustomPending) {
      const d = Math.floor(parseFloat(customPendingDays) || 0)
      return Math.max(1, d) * unitSeconds(customPendingUnit)
    }
    return visiblePendingOptions[pendingIdx]?.seconds ?? 60
  }, [isCustomPending, pendingIdx, customPendingDays, customPendingUnit, visiblePendingOptions])

  // Minutes chosen on mainnet: extra confirmation, because release is final.
  const usingMinutes =
    (isCustomInterval && effectiveUnit(customUnit) === 'minutes') ||
    (isCustomPending && effectiveUnit(customPendingUnit) === 'minutes')
  const needsTestAck = IS_MAINNET && usingMinutes

  // Deadline preview
  const deadlineDate = useMemo(
    () => intervalSeconds > 0 ? new Date(Date.now() + intervalSeconds * 1000) : null,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [intervalSeconds],
  )

  const totalPct = rows.reduce((s, r) => s + (parseFloat(r.pct) || 0), 0)
  const sharesOk = Math.abs(totalPct - 100) < 0.001

  function addRow() {
    if (rows.length >= 10) return
    setRows(r => [...r, { wallet: '', pct: '0' }])
  }
  function removeRow(i: number) {
    if (rows.length === 1) return
    setRows(r => r.filter((_, idx) => idx !== i))
  }
  function updateRow(i: number, field: keyof BeneficiaryRow, val: string) {
    setRows(r => r.map((row, idx) => (idx === i ? { ...row, [field]: val } : row)))
  }

  function validate(): string | null {
    if (!isConnected) return 'Connect your wallet first.'
    if (rows.length === 0) return 'Add at least one beneficiary.'
    for (const r of rows) {
      if (!/^0x[0-9a-fA-F]{40}$/.test(r.wallet)) return 'All beneficiary addresses must be valid 0x addresses.'
      const p = parseFloat(r.pct)
      if (isNaN(p) || p <= 0) return 'All shares must be greater than 0%.'
    }
    if (!sharesOk) return `Shares total ${totalPct.toFixed(2)}% — must equal exactly 100%.`
    if (isCustomInterval) {
      const d = parseFloat(customDays)
      if (isNaN(d) || d < 1) return `Custom check-in interval must be at least 1 ${effectiveUnit(customUnit) === 'minutes' ? 'minute' : 'day'}.`
    }
    if (isCustomPending) {
      const d = parseFloat(customPendingDays)
      const max = effectiveUnit(customPendingUnit) === 'minutes' ? 30 * 24 * 60 : 30
      if (isNaN(d) || d < 1 || d > max) return `Custom release delay must be between 1 ${effectiveUnit(customPendingUnit) === 'minutes' ? 'minute and 43,200 minutes (30 days)' : 'and 30 days'}.`
    }
    if (needsTestAck && !testAck) return 'Please confirm the test-mode notice before creating a vault.'
    if (!acknowledged) return 'Please confirm the acknowledgement before creating a vault.'
    return null
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    reset()
    const err = validate()
    if (err) { setError(err); return }

    const rawBps = rows.map(r => Math.floor((parseFloat(r.pct) / 100) * 10000))
    const diff = 10000 - rawBps.reduce((a, b) => a + b, 0)
    rawBps[rawBps.length - 1] += diff

    writeContract({
      address: AMANA_VAULT_ADDRESS,
      abi: AMANA_VAULT_ABI,
      functionName: 'createVault',
      args: [
        rows.map(r => r.wallet as `0x${string}`),
        rawBps.map(b => b) as unknown as readonly number[],
        BigInt(intervalSeconds),
        BigInt(pendingWindowSeconds),
      ],
    }, {
      onSuccess: () => { onCreated?.() },
      onError: (e) => setError(parseOnchainError(e)),
    })
  }

  return (
    <ChainGuard>
      <form onSubmit={handleSubmit} className="space-y-5">

        {/* Beneficiaries */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label className="label-sm">Beneficiaries</label>
            <span className={`text-xs tabular-nums font-medium ${sharesOk ? 'text-[var(--success)]' : 'text-[var(--danger)]'}`}>
              {totalPct.toFixed(1)}% / 100%
            </span>
          </div>
          <div className="space-y-2">
            {rows.map((row, i) => (
              <div key={i} className="flex gap-2 items-start">
                <input
                  type="text"
                  placeholder="0x address"
                  value={row.wallet}
                  onChange={e => updateRow(i, 'wallet', e.target.value)}
                  className="input flex-1 font-mono text-xs"
                  autoComplete="off"
                  spellCheck={false}
                />
                <div className="relative w-20 shrink-0">
                  <input
                    type="number"
                    min="0"
                    max="100"
                    step="0.01"
                    placeholder="0"
                    value={row.pct}
                    onChange={e => updateRow(i, 'pct', e.target.value)}
                    className="input w-full pr-5 tabular-nums"
                  />
                  <span className="absolute right-2 top-1/2 -translate-y-1/2 text-xs text-[var(--muted)] pointer-events-none">%</span>
                </div>
                {rows.length > 1 && (
                  <button
                    type="button"
                    onClick={() => removeRow(i)}
                    className="mt-2 text-[var(--muted)] hover:text-[var(--danger)] transition-colors"
                    aria-label="Remove beneficiary"
                  >
                    <Trash2 size={15} />
                  </button>
                )}
              </div>
            ))}
          </div>
          {rows.length < 10 && (
            <button
              type="button"
              onClick={addRow}
              className="btn-ghost text-sm flex items-center gap-1 mt-1"
            >
              <Plus size={14} /> Add beneficiary
            </button>
          )}
        </div>

        {/* Check-in interval */}
        <div className="space-y-2">
          <label className="label-sm">Check-in interval</label>
          <div className="grid grid-cols-2 xs:grid-cols-4 gap-2">
            {visibleIntervalOptions.map((opt, i) => (
              <button
                key={i}
                type="button"
                onClick={() => setIntervalIdx(i)}
                style={intervalIdx === i ? {
                  background: 'linear-gradient(135deg,#3b82f6,#8b5cf6)',
                  border: '1px solid rgba(139,92,246,0.5)',
                  color: '#fff',
                  boxShadow: '0 2px 12px rgba(59,130,246,0.25)',
                } : {
                  background: 'rgba(255,255,255,0.04)',
                  border: '1px solid rgba(255,255,255,0.09)',
                  color: '#b8cfeb',
                }}
                className="rounded-lg px-3 py-2 text-sm font-medium text-center transition-colors hover:border-[var(--border-strong)]"
              >
                {opt.label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setIntervalIdx(PRESET_IDX_CUSTOM)}
              style={isCustomInterval ? {
                background: 'linear-gradient(135deg,#3b82f6,#8b5cf6)',
                border: '1px solid rgba(139,92,246,0.5)',
                color: '#fff',
                boxShadow: '0 2px 12px rgba(59,130,246,0.25)',
              } : {
                background: 'rgba(255,255,255,0.04)',
                border: '1px solid rgba(255,255,255,0.09)',
                color: '#b8cfeb',
              }}
              className="rounded-lg px-3 py-2 text-sm font-medium text-center transition-colors hover:border-[var(--border-strong)]"
            >
              Custom…
            </button>
          </div>

          {isCustomInterval && (
            <div className="flex items-center gap-2 mt-1">
              <div className="relative flex-1 max-w-[160px]">
                <input
                  type="number"
                  min="1"
                  step="1"
                  placeholder={effectiveUnit(customUnit) === 'minutes' ? 'e.g. 1' : 'e.g. 60'}
                  value={customDays}
                  onChange={e => setCustomDays(e.target.value)}
                  className="input w-full tabular-nums"
                />
              </div>
              <UnitToggle value={customUnit} onChange={setCustomUnit} />
              <span className="text-xs text-[var(--muted)]">
                {!ENABLE_MINUTES ? 'whole days, min 1' : 'whole number, min 1 (minutes are for testing)'}
              </span>
            </div>
          )}

          {deadlineDate && intervalSeconds > 0 && (
            <div className="flex items-center gap-2 text-xs" style={{ color: '#6a849f' }}>
              <Calendar size={12} style={{ flexShrink: 0 }} />
              First deadline: <span style={{ color: '#93b8e8', fontWeight: 500 }}>
                {intervalSeconds < 86400
                  ? deadlineDate.toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', second: '2-digit' })
                  : deadlineDate.toLocaleDateString(undefined, { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric' })}
              </span>
              <span style={{ color: '#3d5268' }}>(if created now)</span>
            </div>
          )}

          <p className="text-xs text-[var(--muted)]">
            If the entire period passes with no check-in, anyone can start a release — but only your listed beneficiaries can claim the funds. A single check-in at any point during the window resets the full timer.
          </p>
        </div>

        {/* Release delay */}
        <div className="space-y-2">
          <label className="label-sm">Release delay</label>
          <p className="text-xs text-[var(--muted)]">
            After a release is started, this is how long the owner has to cancel it by checking in. Once this window passes, anyone can finalize the release and distribute funds to beneficiaries.
          </p>
          <div className="grid grid-cols-2 xs:grid-cols-4 gap-2">
            {visiblePendingOptions.map((opt, i) => (
              <button
                key={i}
                type="button"
                onClick={() => setPendingIdx(i)}
                style={pendingIdx === i ? {
                  background: 'linear-gradient(135deg,#8b5cf6,#6366f1)',
                  border: '1px solid rgba(139,92,246,0.5)',
                  color: '#fff',
                  boxShadow: '0 2px 12px rgba(139,92,246,0.25)',
                } : {
                  background: 'rgba(255,255,255,0.04)',
                  border: '1px solid rgba(255,255,255,0.09)',
                  color: '#b8cfeb',
                }}
                className="rounded-lg px-3 py-2 text-sm font-medium text-center transition-colors hover:border-[var(--border-strong)]"
              >
                {opt.label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setPendingIdx(PRESET_IDX_CUSTOM)}
              style={isCustomPending ? {
                background: 'linear-gradient(135deg,#8b5cf6,#6366f1)',
                border: '1px solid rgba(139,92,246,0.5)',
                color: '#fff',
                boxShadow: '0 2px 12px rgba(139,92,246,0.25)',
              } : {
                background: 'rgba(255,255,255,0.04)',
                border: '1px solid rgba(255,255,255,0.09)',
                color: '#b8cfeb',
              }}
              className="rounded-lg px-3 py-2 text-sm font-medium text-center transition-colors hover:border-[var(--border-strong)]"
            >
              Custom…
            </button>
          </div>

          {isCustomPending && (
            <div className="flex items-center gap-2 mt-1">
              <div className="relative flex-1 max-w-[160px]">
                <input
                  type="number"
                  min="1"
                  max={effectiveUnit(customPendingUnit) === 'minutes' ? 43200 : 30}
                  step="1"
                  placeholder={effectiveUnit(customPendingUnit) === 'minutes' ? 'e.g. 1' : '1–30'}
                  value={customPendingDays}
                  onChange={e => setCustomPendingDays(e.target.value)}
                  className="input w-full tabular-nums"
                />
              </div>
              <UnitToggle value={customPendingUnit} onChange={setCustomPendingUnit} />
              <span className="text-xs text-[var(--muted)]">
                {!ENABLE_MINUTES ? '1–30 days' : effectiveUnit(customPendingUnit) === 'minutes' ? '1 to 43,200 minutes' : '1–30 days'}
              </span>
            </div>
          )}
        </div>

        {needsTestAck && (
          <label style={{
            display: 'flex', alignItems: 'flex-start', gap: 10, cursor: 'pointer',
            padding: '10px 14px', borderRadius: 10,
            border: `1px solid ${testAck ? 'rgba(251,191,36,0.55)' : 'rgba(251,191,36,0.35)'}`,
            background: 'rgba(251,191,36,0.08)',
          }}>
            <input
              type="checkbox"
              checked={testAck}
              onChange={e => setTestAck(e.target.checked)}
              style={{ marginTop: 2, accentColor: '#fbbf24', width: 15, height: 15, flexShrink: 0, cursor: 'pointer' }}
            />
            <span className="text-xs" style={{ color: '#fde68a', lineHeight: 1.6 }}>
              <strong>Test mode on mainnet.</strong> A period measured in minutes lets anyone start and finalize a release within minutes, and a finalized release cannot be undone.
              I am using a very small amount only.
            </span>
          </label>
        )}

        {/* Acknowledgement */}
        <label style={{
          display: 'flex', alignItems: 'flex-start', gap: 10, cursor: 'pointer',
          padding: '10px 14px', borderRadius: 10,
          border: `1px solid ${acknowledged ? 'rgba(139,92,246,0.40)' : 'rgba(255,255,255,0.10)'}`,
          background: acknowledged ? 'rgba(139,92,246,0.08)' : 'rgba(255,255,255,0.03)',
          transition: 'border-color 0.2s, background 0.2s',
        }}>
          <input
            type="checkbox"
            checked={acknowledged}
            onChange={e => setAcknowledged(e.target.checked)}
            style={{ marginTop: 2, accentColor: '#8b5cf6', width: 15, height: 15, flexShrink: 0, cursor: 'pointer' }}
          />
          <span className="text-xs" style={{ color: '#b8cfeb', lineHeight: 1.6 }}>
            I understand that once a vault is released, the release is <strong style={{ color: '#eef4ff' }}>final and irreversible</strong>.
            This app is unaudited. This is <strong style={{ color: '#eef4ff' }}>not a legal will</strong> and creates no enforceable rights.
          </span>
        </label>

        {error && !isPending && !isConfirming && (
          <p className="text-sm text-[var(--danger)]">{error}</p>
        )}

        {!isConnected ? (
          <p className="text-sm text-[var(--muted)]">Connect your wallet to create a vault.</p>
        ) : (
          <button
            type="submit"
            disabled={isPending || isConfirming}
            className="btn-primary w-full"
          >
            {isPending ? 'Confirm in wallet…' : isConfirming ? 'Confirming…' : 'Create vault'}
          </button>
        )}

        <TxResult
          hash={hash}
          isPending={isPending}
          isConfirming={isConfirming}
          isSuccess={isSuccess}
          successMsg={newVaultId !== null ? `Vault #${newVaultId} created!` : 'Vault created!'}
        />

        {isSuccess && hash && (
          <a
            href={txExplorerUrl(hash)}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1 text-xs text-[var(--accent-hover)] hover:underline"
          >
            <ExternalLink size={11} />
            View on {EXPLORER_HOST}
          </a>
        )}
      </form>
    </ChainGuard>
  )
}
