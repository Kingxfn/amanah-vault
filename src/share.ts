/**
 * Links and messages for sharing a vault ID with beneficiaries.
 *
 * The link always points at the public app, never at whatever address the app happens to be
 * served from (a preview address only works inside the builder). Set VITE_PUBLIC_URL to change it.
 * A vault ID is public onchain data, so it is safe to put in a link.
 */
import { chainName } from '@/utils'

const IS_MAINNET = import.meta.env.VITE_ARC_MAINNET === 'true'

const DEFAULT_PUBLIC_URL = 'https://amanah-vaultapp.vercel.app'

export function getShareBase(): string {
  const configured: unknown = import.meta.env.VITE_PUBLIC_URL
  const base = typeof configured === 'string' && configured.trim() ? configured.trim() : DEFAULT_PUBLIC_URL
  return base.replace(/\/+$/, '')
}

/** Link that opens Vault Lookup with this vault already searched. Testnet vaults have no public link. */
export function vaultShareUrl(vaultId: bigint): string | null {
  if (!IS_MAINNET) return null
  return `${getShareBase()}/?vault=${vaultId.toString()}`
}

/** What the Share button on a vault card copies: just the link. Testnet vaults have no public link, so only the ID. */
export function vaultShareLink(vaultId: bigint): string {
  return vaultShareUrl(vaultId) ?? `Vault #${vaultId.toString()}`
}

export function vaultShareMessage(vaultId: bigint): string {
  const url = vaultShareUrl(vaultId)
  const lines = [
    `Amanah Vault: I have set up vault #${vaultId.toString()} on ${chainName()} and listed you as a beneficiary.`,
    url
      ? `Open ${url} to see it. You can also open the app, go to Vault Lookup and enter ${vaultId.toString()}.`
      : `Open the app, go to Vault Lookup and enter ${vaultId.toString()}.`,
    'You will only be able to claim if I stop checking in for the full period I chose.',
  ]
  return lines.join('\n')
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    try {
      const el = document.createElement('textarea')
      el.value = text
      el.style.position = 'fixed'
      el.style.opacity = '0'
      document.body.appendChild(el)
      el.select()
      const ok = document.execCommand('copy')
      document.body.removeChild(el)
      return ok
    } catch {
      return false
    }
  }
}

/** Reads ?vault=ID from the address bar; returns null when absent or not a plain positive number. */
export function readVaultFromUrl(): bigint | null {
  const raw = new URLSearchParams(window.location.search).get('vault')
  if (!raw || !/^\d{1,9}$/.test(raw)) return null
  const id = BigInt(raw)
  return id > 0n ? id : null
}

/** Link that opens the check-in screen for one vault. Testnet vaults have no public link. */
export function vaultCheckinUrl(vaultId: bigint): string | null {
  if (!IS_MAINNET) return null
  return `${getShareBase()}/?checkin=${vaultId.toString()}`
}

/** Link that opens a vault's certificate. Testnet vaults have no public link. */
export function vaultCertificateUrl(vaultId: bigint): string | null {
  if (!IS_MAINNET) return null
  return `${getShareBase()}/?vault=${vaultId.toString()}&view=certificate`
}

/** Reads ?checkin=ID from the address bar. */
export function readCheckinFromUrl(): bigint | null {
  const raw = new URLSearchParams(window.location.search).get('checkin')
  if (!raw || !/^\d{1,9}$/.test(raw)) return null
  const id = BigInt(raw)
  return id > 0n ? id : null
}

/** True when the address bar asks for the certificate view (?view=certificate). */
export function wantsCertificateFromUrl(): boolean {
  return new URLSearchParams(window.location.search).get('view') === 'certificate'
}
