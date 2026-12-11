import { useState } from 'react'
import { Check, Copy, ExternalLink, Link2, MessageSquare, Search } from 'lucide-react'
import { copyText, vaultShareMessage, vaultShareUrl } from '@/share'
import { txExplorerUrl, EXPLORER_BASE } from '@/utils'

const EXPLORER_HOST = EXPLORER_BASE.replace('https://', '')

type Copied = 'id' | 'link' | 'message' | null

interface Props {
  vaultId: bigint
  txHash?: string
  onOpenLookup: (id: bigint) => void
  onGoVaults: () => void
  onCreateAnother: () => void
}

/** Shown right after a vault is created, so the owner can see and share the vault ID. */
export function VaultCreatedCard({ vaultId, txHash, onOpenLookup, onGoVaults, onCreateAnother }: Props) {
  const [copied, setCopied] = useState<Copied>(null)
  const link = vaultShareUrl(vaultId)

  async function copy(kind: Exclude<Copied, null>, text: string) {
    if (await copyText(text)) {
      setCopied(kind)
      setTimeout(() => setCopied(c => (c === kind ? null : c)), 1800)
    }
  }

  const chip = (kind: Exclude<Copied, null>, label: string, text: string, icon: React.ReactNode) => (
    <button
      type="button"
      onClick={() => void copy(kind, text)}
      className="btn-ghost text-xs flex items-center justify-center gap-1.5 py-2 px-3"
    >
      {copied === kind ? <Check size={13} /> : icon}
      {copied === kind ? 'Copied' : label}
    </button>
  )

  return (
    <div className="space-y-4" role="status">
      <div
        style={{
          borderRadius: 14, padding: '18px 16px', textAlign: 'center',
          border: '1px solid rgba(52,211,153,0.35)',
          background: 'linear-gradient(160deg, rgba(16,185,129,0.12), rgba(10,16,36,0.85))',
        }}
      >
        <p className="text-xs font-semibold uppercase tracking-widest" style={{ color: '#6ee7b7' }}>Vault created</p>
        <p className="text-xs text-[var(--muted)] mt-1">Your vault ID</p>
        <p
          className="display tabular-nums font-extrabold"
          style={{ fontSize: 56, lineHeight: 1.1, margin: '4px 0 2px', color: '#eef4ff' }}
        >
          #{vaultId.toString()}
        </p>
        <p className="text-xs text-[var(--muted)]">
          Write this number down. Anyone you share it with can look the vault up, but only the beneficiaries you listed can claim.
        </p>
      </div>

      <div className="grid gap-2" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))' }}>
        {chip('id', 'Copy vault ID', vaultId.toString(), <Copy size={13} />)}
        {link && chip('link', 'Copy share link', link, <Link2 size={13} />)}
        {chip('message', 'Copy message for family', vaultShareMessage(vaultId), <MessageSquare size={13} />)}
      </div>
      {!link && (
        <p className="text-xs text-[var(--muted)]">Test network vaults have no public link. Share the ID and tell people which network to use.</p>
      )}

      <div className="grid gap-2" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))' }}>
        <button type="button" onClick={() => onOpenLookup(vaultId)} className="btn-primary flex items-center justify-center gap-1.5">
          <Search size={14} /> Open in Vault Lookup
        </button>
        <button type="button" onClick={onGoVaults} className="btn-ghost py-2">Go to My Vaults</button>
      </div>

      <div className="flex items-center justify-between gap-3 text-xs">
        {txHash ? (
          <a
            href={txExplorerUrl(txHash)}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1 text-[var(--accent-hover)] hover:underline"
          >
            <ExternalLink size={11} />
            View on {EXPLORER_HOST}
          </a>
        ) : <span />}
        <button type="button" onClick={onCreateAnother} className="text-[var(--muted)] hover:text-[var(--ink)] underline underline-offset-2">
          Create another vault
        </button>
      </div>
    </div>
  )
}
