/** Builds a calendar file (.ics) with a reminder to check in, and lets the browser save it. */

const stamp = (ms: number) => new Date(ms).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')

// Calendar files want lines of at most 75 characters; longer ones continue on the next line after a space.
function fold(line: string): string {
  const parts: string[] = []
  let rest = line
  while (rest.length > 74) { parts.push(rest.slice(0, 74)); rest = ' ' + rest.slice(74) }
  parts.push(rest)
  return parts.join('\r\n')
}

const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n')

export interface ReminderInput {
  vaultId: bigint
  /** When the next check-in is due, in unix seconds. */
  deadline: number
  /** The check-in period, in seconds. */
  interval: number
  /** Link that opens the check-in screen for this vault. */
  link: string | null
  network: string
}

/** The reminder fires a little before the deadline: a fifth of the period, between 1 hour and 3 days. */
export function reminderLeadSeconds(interval: number): number {
  return Math.min(3 * 86400, Math.max(3600, Math.round(interval * 0.2)))
}

/** Reminders repeat once a day or slower; a shorter period cannot be a calendar reminder. */
export const canRemind = (interval: number) => interval >= 86400

export function buildReminderIcs(r: ReminderInput): string {
  const lead = reminderLeadSeconds(r.interval)
  const start = (r.deadline - lead) * 1000
  const days = Math.max(1, Math.round(r.interval / 86400))
  const when = new Date(r.deadline * 1000).toLocaleString()
  const desc = [
    `Check in to Amanah Vault #${r.vaultId.toString()} on ${r.network} before ${when}.`,
    'One check-in restarts the whole period. If you do not check in, your beneficiaries can start the release.',
    r.link ? `Open ${r.link} and tap Check in.` : 'Open Amanah Vault and tap Check in.',
  ].join('\n')
  const lines = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//AmanahVault//Check-in reminder//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:amanah-vault-${r.vaultId.toString()}-${r.deadline}@amanah-vaultapp`,
    `DTSTAMP:${stamp(Date.now())}`,
    `DTSTART:${stamp(start)}`,
    `DTEND:${stamp(start + 30 * 60 * 1000)}`,
    // Repeats every period, which is when the next check-in falls due if you check in each time.
    `RRULE:FREQ=DAILY;INTERVAL=${days}`,
    `SUMMARY:${esc(`Check in: Amanah Vault #${r.vaultId.toString()}`)}`,
    `DESCRIPTION:${esc(desc)}`,
    ...(r.link ? [`URL:${r.link}`] : []),
    'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${esc(`Check in to Amanah Vault #${r.vaultId.toString()}`)}`, 'TRIGGER:PT0M', 'END:VALARM',
    'END:VEVENT', 'END:VCALENDAR',
  ]
  return lines.map(fold).join('\r\n') + '\r\n'
}

export function downloadFile(filename: string, content: string, mime: string) {
  const url = URL.createObjectURL(new Blob([content], { type: mime }))
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/** Saves a recurring check-in reminder for a vault, with a link that opens the check-in screen. */
export function downloadReminder(vaultId: bigint, deadline: number, interval: number, link: string | null, network: string) {
  downloadFile(
    `amanah-vault-${vaultId.toString()}-check-in.ics`,
    buildReminderIcs({ vaultId, deadline, interval, link, network }),
    'text/calendar;charset=utf-8',
  )
}
