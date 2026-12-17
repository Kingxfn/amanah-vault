import { Trash2 } from 'lucide-react'
import { useAddressCheck } from '@/addressCheck'
import { useNames } from '@/names'

export interface BeneficiaryInput {
  wallet: string
  pct: string
  name: string
}

/** One beneficiary in the create form: an optional name, the address (with a quick check), and the share. */
export function BeneficiaryFields({ row, owner, canRemove, onChange, onRemove }: {
  row: BeneficiaryInput
  owner?: string
  canRemove: boolean
  onChange: (field: keyof BeneficiaryInput, value: string) => void
  onRemove: () => void
}) {
  const check = useAddressCheck(row.wallet.trim(), owner)
  const names = useNames()
  const saved = names[row.wallet.trim().toLowerCase()]
  const color = !check ? '' : check.tone === 'ok' ? '#34d399' : check.tone === 'self' ? '#60a5fa' : '#fcd34d'

  return (
    <div className="space-y-1.5">
      <input
        type="text" maxLength={40} value={row.name} onChange={e => onChange('name', e.target.value)}
        placeholder={saved ? `Saved name: ${saved}` : 'Name, for example Ammi (optional, saved only in this browser)'}
        className="input w-full text-xs" autoComplete="off" aria-label="Name for this beneficiary"
      />
      <div className="flex gap-2 items-start">
        <input
          type="text" placeholder="0x address" value={row.wallet} onChange={e => onChange('wallet', e.target.value)}
          className="input flex-1 font-mono text-xs" autoComplete="off" spellCheck={false}
        />
        <div className="relative w-20 shrink-0">
          <input
            type="number" min="0" max="100" step="0.01" placeholder="0" value={row.pct} onChange={e => onChange('pct', e.target.value)}
            className="input w-full pr-5 tabular-nums"
          />
          <span className="absolute right-2 top-1/2 -translate-y-1/2 text-xs text-[var(--muted)] pointer-events-none">%</span>
        </div>
        {canRemove && (
          <button type="button" onClick={onRemove} className="mt-2 text-[var(--muted)] hover:text-[var(--danger)] transition-colors" aria-label="Remove beneficiary">
            <Trash2 size={15} />
          </button>
        )}
      </div>
      {check && <p className="text-[11px] leading-snug" style={{ color }}>{check.text}</p>}
    </div>
  )
}
