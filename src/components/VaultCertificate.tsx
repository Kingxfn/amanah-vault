import { useEffect, useMemo, useState } from 'react'
import { useReadContract, useReadContracts } from 'wagmi'
import QRCode from 'qrcode'
import { Check, Copy, Download, ExternalLink, ShieldCheck, X } from 'lucide-react'
import { AMANA_VAULT_ABI, AMANA_VAULT_ADDRESS } from '@/contract'
import { CHAIN_ID, addressExplorerUrl, chainName, formatAddress, formatCountdown, formatUsdc } from '@/utils'
import { copyText, vaultShareUrl } from '@/share'
import { useNames } from '@/names'
import { renderCertificatePng, type CertificateData } from '@/certificateImage'
import { BrandMark } from './brand/Logo'

const ZERO = '0x0000000000000000000000000000000000000000'

/** A page that shows what the vault contract says about one vault, with a QR code and a picture to save. */
export function VaultCertificate({ vaultId, onClose }: { vaultId: bigint; onClose: () => void }) {
  const names = useNames()
  const [readAt] = useState(() => new Date().toLocaleString())
  const [nowSec] = useState(() => Math.floor(Date.now() / 1000))
  const [qr, setQr] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)
  const [saving, setSaving] = useState(false)
  const link = vaultShareUrl(vaultId)

  const { data: vault } = useReadContract({ address: AMANA_VAULT_ADDRESS, abi: AMANA_VAULT_ABI, functionName: 'vaults', args: [vaultId], chainId: CHAIN_ID })
  const { data: balance } = useReadContract({ address: AMANA_VAULT_ADDRESS, abi: AMANA_VAULT_ABI, functionName: 'vaultBalance', args: [vaultId], chainId: CHAIN_ID })
  const { data: benData } = useReadContracts({
    contracts: Array.from({ length: 10 }, (_, i) => ({ address: AMANA_VAULT_ADDRESS, abi: AMANA_VAULT_ABI, functionName: 'beneficiaries' as const, args: [vaultId, BigInt(i)] as const, chainId: CHAIN_ID })),
  })

  useEffect(() => {
    if (!link) return
    let cancelled = false
    void QRCode.toDataURL(link, { margin: 1, width: 360, color: { dark: '#0a0f2a', light: '#ffffff' } }).then(url => { if (!cancelled) setQr(url) }).catch(() => undefined)
    return () => { cancelled = true }
  }, [link])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const beneficiaries = useMemo(() => {
    const out: { address: string; bps: number }[] = []
    for (const r of benData ?? []) {
      if (r.status === 'success') {
        const [a, bps] = r.result as readonly [string, number]
        if (a !== ZERO) out.push({ address: a, bps: Number(bps) })
      }
    }
    return out
  }, [benData])

  if (!vault) {
    return <Overlay onClose={onClose}><p className="text-sm text-[var(--muted)] p-8 text-center">Reading the vault from the chain…</p></Overlay>
  }
  const [owner, lastCheckIn, interval, releaseWindow, pendingSince, released, active] = vault
  const status = released ? 'Released' : pendingSince > 0n ? 'Release pending' : !active ? 'Closed' : nowSec > Number(lastCheckIn) + Number(interval) ? 'Overdue' : 'Active'
  const nameOf = (a: string) => names[a.toLowerCase()] ?? formatAddress(a)
  const data: CertificateData = {
    vaultId: vaultId.toString(), network: chainName(), status,
    balance: formatUsdc(balance ?? 0n), period: formatCountdown(Number(interval)), releaseDelay: formatCountdown(Number(releaseWindow)),
    lastCheckIn: new Date(Number(lastCheckIn) * 1000).toLocaleString(), owner: nameOf(owner),
    beneficiaries: beneficiaries.map(b => ({ label: nameOf(b.address), share: `${(b.bps / 100).toFixed(2)}%` })),
    contract: formatAddress(AMANA_VAULT_ADDRESS), link, qrDataUrl: qr, readAt,
  }

  async function save() {
    setSaving(true)
    try {
      const blob = await renderCertificatePng(data)
      if (!blob) return
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `amanah-vault-${vaultId.toString()}-certificate.png`
      document.body.appendChild(a); a.click(); document.body.removeChild(a)
      setTimeout(() => URL.revokeObjectURL(url), 1000)
    } finally {
      setSaving(false)
    }
  }

  const row = (k: string, v: string) => (
    <div className="flex items-center justify-between gap-3 py-2 text-sm" style={{ borderBottom: '1px solid rgba(255,255,255,0.07)' }}>
      <span className="text-[var(--muted)]">{k}</span><span className="text-[var(--ink)] font-semibold text-right">{v}</span>
    </div>
  )

  return (
    <Overlay onClose={onClose}>
      <div className="p-6 space-y-4">
        <div className="flex items-center gap-3">
          <BrandMark size={44} />
          <div>
            <div className="display font-bold text-[var(--ink)] text-lg leading-tight">AmanahVault</div>
            <div className="text-xs text-[var(--muted)]">Vault certificate</div>
          </div>
        </div>
        <div className="flex items-end justify-between gap-3 flex-wrap">
          <div className="display font-extrabold text-[var(--ink)]" style={{ fontSize: 40, lineHeight: 1 }}>Vault #{vaultId.toString()}</div>
          <span className="flex items-center gap-1 text-xs font-bold uppercase tracking-wider text-[#33B9C2]"><ShieldCheck size={14} /> {status}</span>
        </div>
        <div>
          {row('Network', data.network)}
          {row('Balance', `${data.balance} USDC`)}
          {row('Check-in every', data.period)}
          {row('Release delay', data.releaseDelay)}
          {row('Last check-in', data.lastCheckIn)}
          {row('Owner', data.owner)}
        </div>
        <div>
          <div className="label-sm mb-1">Beneficiaries</div>
          {data.beneficiaries.length === 0 ? <p className="text-sm text-[var(--muted)]">Reading…</p> : data.beneficiaries.map((b, i) => <div key={i}>{row(b.label, b.share)}</div>)}
        </div>
        <div className="flex items-center gap-4 flex-wrap">
          {qr && <img src={qr} alt="QR code that opens this vault" width={120} height={120} style={{ borderRadius: 10, background: '#fff', padding: 4 }} />}
          <div className="text-xs text-[var(--muted)] leading-relaxed min-w-0">
            {link ? <>Scan, or open <span className="text-[var(--ink-2)] break-all">{link.replace('https://', '')}</span></> : <>Open Amanah Vault, then Vault Lookup, and enter {vaultId.toString()}.</>}
            <br />Read from the chain on {readAt}. It shows what the vault contract says, and it is not a legal document.
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn-primary flex items-center gap-1.5 text-sm px-4 py-2" disabled={saving} onClick={() => void save()}>
            <Download size={14} /> {saving ? 'Preparing…' : 'Save as picture'}
          </button>
          {link && (
            <button type="button" className="btn-ghost flex items-center gap-1.5 text-sm px-4 py-2"
              onClick={() => { void copyText(link).then(ok => { if (ok) { setCopied(true); setTimeout(() => setCopied(false), 1800) } }) }}>
              {copied ? <Check size={14} /> : <Copy size={14} />} {copied ? 'Copied' : 'Copy link'}
            </button>
          )}
          <a className="btn-ghost flex items-center gap-1.5 text-sm px-4 py-2" href={addressExplorerUrl(AMANA_VAULT_ADDRESS)} target="_blank" rel="noopener noreferrer">
            <ExternalLink size={14} /> Contract on explorer
          </a>
        </div>
      </div>
    </Overlay>
  )
}

function Overlay({ children, onClose }: { children: React.ReactNode; onClose: () => void }) {
  return (
    <div
      role="dialog" aria-modal="true" aria-label="Vault certificate" onClick={onClose}
      style={{ position: 'fixed', inset: 0, zIndex: 60, background: 'rgba(3,6,16,0.78)', backdropFilter: 'blur(6px)', display: 'flex', alignItems: 'flex-start', justifyContent: 'center', overflowY: 'auto', padding: '24px 12px' }}
    >
      <div onClick={e => e.stopPropagation()} className="card card-blue" style={{ width: '100%', maxWidth: 520, padding: 0, position: 'relative' }}>
        <button type="button" onClick={onClose} aria-label="Close" className="text-[var(--muted)] hover:text-[var(--ink)]" style={{ position: 'absolute', top: 12, right: 12 }}><X size={18} /></button>
        {children}
      </div>
    </div>
  )
}
