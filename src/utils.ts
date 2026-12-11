import { buildTxExplorerUrl, buildAddressExplorerUrl, requireChain } from '@/onchain-facts'
import { arc } from 'viem/chains'

/**
 * Active chain — driven by env var.
 * VITE_ARC_MAINNET=true  → Arc Mainnet  (chain ID 5042)
 * (unset / anything else) → Arc Testnet  (chain ID 5042002)
 */
export const CHAIN_ID: number =
  import.meta.env.VITE_ARC_MAINNET === 'true' ? arc.id : 5042002

export const EXPLORER_BASE =
  import.meta.env.VITE_ARC_MAINNET === 'true'
    ? 'https://explorer.arc.io'
    : 'https://explorer.testnet.arc.io'

export function formatAddress(addr: string): string {
  return `${addr.slice(0, 6)}…${addr.slice(-4)}`
}

export function formatUsdc(raw: bigint): string {
  const n = Number(raw) / 1_000_000
  return new Intl.NumberFormat('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 6,
    useGrouping: true,
  }).format(n)
}

export function parseUsdcInput(s: string): bigint {
  const n = parseFloat(s)
  if (isNaN(n) || n < 0) return 0n
  return BigInt(Math.round(n * 1_000_000))
}

export function txExplorerUrl(hash: string): string {
  try {
    return buildTxExplorerUrl(CHAIN_ID, hash)
  } catch {
    return `${EXPLORER_BASE}/tx/${hash}`
  }
}

export function addressExplorerUrl(addr: string): string {
  try {
    return buildAddressExplorerUrl(CHAIN_ID, addr)
  } catch {
    return `${EXPLORER_BASE}/address/${addr}`
  }
}

export function chainName(): string {
  try {
    return requireChain(CHAIN_ID).name
  } catch {
    return 'Arc Testnet'
  }
}

export function formatCountdown(secondsLeft: number): string {
  if (secondsLeft <= 0) return 'Overdue'
  const d = Math.floor(secondsLeft / 86400)
  const h = Math.floor((secondsLeft % 86400) / 3600)
  const m = Math.floor((secondsLeft % 3600) / 60)
  const s = secondsLeft % 60
  if (d > 0) return `${d}d ${h}h ${m}m`
  if (h > 0) return `${h}h ${m}m ${s}s`
  if (m > 0) return `${m}m ${s}s`
  return `${s}s`
}

export function parseOnchainError(err: unknown): string {
  const msg = (err as { message?: string })?.message?.toLowerCase() ?? ''
  if (msg.includes('address') && (msg.includes('invalid') || msg.includes('checksum'))) return 'One of the beneficiary addresses is not valid. Check it for typos.'
  if (msg.includes('user rejected') || msg.includes('user denied')) return 'Transaction cancelled.'
  if (msg.includes('insufficient funds') || msg.includes('exceeds balance')) return 'Insufficient USDC balance.'
  if (msg.includes('notoverdue')) return 'The check-in period has not elapsed yet.'
  if (msg.includes('alreadypending')) return 'A release is already pending for this vault.'
  if (msg.includes('notpending')) return 'No pending release — call Start Release first.'
  if (msg.includes('pendingwindownotelapsed')) return 'The pending-release window has not elapsed yet.'
  if (msg.includes('pendingwindowtooShort') || msg.includes('pendingwindootooshort')) return 'Release delay must be at least 1 minute.'
  if (msg.includes('pendingwindowtoolong')) return 'Release delay exceeds the 30-day maximum.'
  if (msg.includes('alreadyreleased')) return 'Vault has already been released.'
  if (msg.includes('notowner')) return 'Only the vault owner can do this.'
  if (msg.includes('notactive')) return 'Vault is no longer active.'
  if (msg.includes('invalidshares')) return 'Shares must total exactly 100%.'
  if (msg.includes('vaultnotfound')) return 'Vault not found.'
  if (msg.includes('nothingtoclaim')) return 'Nothing to claim.'
  if (msg.includes('reverted')) return 'Transaction failed. Check your inputs and balance.'
  if (msg.includes('network') || msg.includes('timeout')) return 'Network error — please retry.'
  return 'Something went wrong. Please try again.'
}

export const INTERVAL_OPTIONS = [
  { label: '2 min (test)', seconds: 120,        testOnly: true },
  { label: '7 days',       seconds: 7   * 86400, testOnly: false },
  { label: '14 days',      seconds: 14  * 86400, testOnly: false },
  { label: '30 days',      seconds: 30  * 86400, testOnly: false },
  { label: '90 days',      seconds: 90  * 86400, testOnly: false },
  { label: '180 days',     seconds: 180 * 86400, testOnly: false },
  { label: '365 days',     seconds: 365 * 86400, testOnly: false },
] as const

/** Release-delay (pendingWindow) presets: min 60s, max 30 days. */
export const PENDING_WINDOW_OPTIONS = [
  { label: '1 min (test)', seconds: 60,          testOnly: true },
  { label: '3 days',       seconds: 3   * 86400, testOnly: false },
  { label: '7 days',       seconds: 7   * 86400, testOnly: false },
  { label: '14 days',      seconds: 14  * 86400, testOnly: false },
] as const

/** Generate an .ics calendar event string for a vault deadline. */
export function generateIcs(vaultId: bigint, deadlineUnix: number): string {
  const d = new Date(deadlineUnix * 1000)
  const pad = (n: number) => String(n).padStart(2, '0')
  const fmt = (dt: Date) =>
    `${dt.getUTCFullYear()}${pad(dt.getUTCMonth() + 1)}${pad(dt.getUTCDate())}` +
    `T${pad(dt.getUTCHours())}${pad(dt.getUTCMinutes())}${pad(dt.getUTCSeconds())}Z`
  const uid = `amanahvault-${vaultId}-${deadlineUnix}@amanahvault`
  const stamp = fmt(new Date())
  const start = fmt(d)
  // Alarm 1 day before
  const alarmLines = [
    'BEGIN:VALARM',
    'TRIGGER:-P1D',
    'ACTION:DISPLAY',
    `DESCRIPTION:AmanahVault #${vaultId} check-in deadline tomorrow`,
    'END:VALARM',
  ].join('\r\n')
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//AmanahVault//EN',
    'BEGIN:VEVENT',
    `UID:${uid}`,
    `DTSTAMP:${stamp}`,
    `DTSTART:${start}`,
    `DTEND:${start}`,
    `SUMMARY:AmanahVault #${vaultId} — check-in deadline`,
    `DESCRIPTION:Check in to vault #${vaultId} before this time or the vault can be released.`,
    alarmLines,
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n')
}

/** Trigger an .ics download in the browser. */
export function downloadIcs(vaultId: bigint, deadlineUnix: number): void {
  const content = generateIcs(vaultId, deadlineUnix)
  const blob = new Blob([content], { type: 'text/calendar;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `amanah-vault-${vaultId}-deadline.ics`
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}
