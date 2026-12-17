import { useState } from 'react'
import { Pencil, Check, X } from 'lucide-react'
import { formatAddress } from '@/utils'
import { setName, useNames } from '@/names'

/** An address with the name you gave it (if any). With `editable`, a pencil lets you name or rename it. */
export function AddrLabel({ address, editable = false }: { address: string; editable?: boolean }) {
  const names = useNames()
  const name = names[address.toLowerCase()]
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState('')

  if (editing) {
    const save = () => { setName(address, draft); setEditing(false) }
    return (
      <span className="inline-flex items-center gap-1">
        <input
          autoFocus value={draft} maxLength={40} placeholder="Name, for example Ammi"
          onChange={e => setDraft(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter') save(); if (e.key === 'Escape') setEditing(false) }}
          className="input" style={{ padding: '2px 8px', fontSize: 12, width: 150 }} aria-label="Name for this address"
        />
        <button type="button" onClick={save} aria-label="Save name" className="text-[var(--success)]"><Check size={13} /></button>
        <button type="button" onClick={() => setEditing(false)} aria-label="Cancel" className="text-[var(--muted)]"><X size={13} /></button>
      </span>
    )
  }

  return (
    <span className="inline-flex items-center gap-1.5 min-w-0">
      {name && <strong className="text-[var(--ink)] truncate">{name}</strong>}
      <span className={`font-mono ${name ? 'text-[var(--muted)] text-[11px]' : ''}`}>{formatAddress(address)}</span>
      {editable && (
        <button
          type="button" onClick={() => { setDraft(name ?? ''); setEditing(true) }}
          aria-label={name ? 'Rename' : 'Give this address a name'} title={name ? 'Rename' : 'Give this address a name'}
          className="text-[var(--muted)] hover:text-[var(--ink)] transition-colors"
        >
          <Pencil size={11} />
        </button>
      )}
    </span>
  )
}
