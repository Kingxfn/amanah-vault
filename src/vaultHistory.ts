/**
 * Vault history without an indexer.
 *
 * Public Arc RPC endpoints refuse event queries that span more than roughly 10,000 blocks,
 * and a contract can be millions of blocks old. Instead of scanning every block we take a
 * "fingerprint" of the vault (its state, balance, beneficiaries and what they can claim) at a
 * few past blocks, narrow in on the blocks where the fingerprint changed, and only read events
 * from those small windows.
 *
 * Limitation: two changes that undo each other inside one narrow window (for example a deposit
 * and a withdrawal of the same amount a few hours apart) can be skipped. Check-ins never cancel
 * out because each one moves the last check-in time. The balance on the card stays exact.
 */

export type HistoryKind =
  | 'created'
  | 'deposit'
  | 'withdraw'
  | 'checkin'
  | 'beneficiaries'
  | 'releaseStarted'
  | 'releaseCancelled'
  | 'released'
  | 'claimed'

export interface HistoryEvent {
  kind: HistoryKind
  blockNumber: bigint
  logIndex: number
  txHash: string
  /** Unix seconds; 0 until the block time has been looked up. */
  timestamp: number
  actor?: string
  amount?: bigint
  count?: bigint
  interval?: bigint
  window?: bigint
}

export interface ChangeSource {
  latestBlock(): Promise<bigint>
  /** Any string that changes whenever the vault's state, balance, beneficiaries or claims change. */
  fingerprintAt(block: bigint): Promise<string>
  /** Vault events between the two blocks (inclusive); never more than LEAF_BLOCKS apart. */
  eventsIn(from: bigint, to: bigint | 'latest'): Promise<HistoryEvent[]>
}

export interface ScanResult {
  events: HistoryEvent[]
  /** Everything up to and including this block has been scanned. */
  scannedTo: bigint
  requests: number
  /** False when the lookup budget ran out before every change was found. */
  complete: boolean
}

/** Widest event window we ask for. The public endpoint accepts up to about 10,000 blocks. */
export const LEAF_BLOCKS = 8000n
const BLOCK_LAG = 3n
const REQUEST_BUDGET = 700
/** Roughly one sample every 50,000 blocks (about seven hours on Arc), capped to keep lookups low. */
const SAMPLE_SPACING = 50_000n
const MAX_SAMPLES = 96
const SAMPLE_CONCURRENCY = 3

export async function scanChanges(
  src: ChangeSource,
  alreadyScannedTo: bigint,
  onProgress?: (requests: number) => void,
): Promise<ScanResult> {
  let requests = 0
  let complete = true
  const found = new Map<string, HistoryEvent>()

  const tick = () => {
    requests += 1
    onProgress?.(requests)
  }
  const fingerprint = async (block: bigint): Promise<string> => {
    tick()
    return src.fingerprintAt(block)
  }
  const collect = (list: HistoryEvent[]) => {
    for (const e of list) found.set(`${e.txHash}:${e.logIndex}`, e)
  }

  const latest = await src.latestBlock()
  // The public endpoint is load balanced, so the very newest blocks may not exist on every backend.
  const hi = latest > BLOCK_LAG ? latest - BLOCK_LAG : latest

  async function dive(lo: bigint, high: bigint, fpLo: string, fpHigh: string): Promise<void> {
    if (fpLo === fpHigh) return
    if (requests >= REQUEST_BUDGET) {
      complete = false
      return
    }
    if (high - lo <= LEAF_BLOCKS) {
      tick()
      collect(await src.eventsIn(lo + 1n, high))
      return
    }
    const mid = (lo + high) / 2n
    const fpMid = await fingerprint(mid)
    await Promise.all([dive(lo, mid, fpLo, fpMid), dive(mid, high, fpMid, fpHigh)])
  }

  if (hi > alreadyScannedTo) {
    // Look at evenly spaced blocks first. Comparing only the two ends would miss a vault that was
    // funded and later emptied again, because both ends would look the same.
    const span = hi - alreadyScannedTo
    const pieces = Number(span / SAMPLE_SPACING) + 1
    const count = Math.max(1, Math.min(MAX_SAMPLES, pieces))
    const points: bigint[] = [alreadyScannedTo]
    for (let i = 1; i < count; i++) points.push(alreadyScannedTo + (span * BigInt(i)) / BigInt(count))
    points.push(hi)

    const prints: string[] = points.map(() => '')
    prints[0] = await fingerprint(alreadyScannedTo)
    let next = 1
    const worker = async () => {
      while (next < points.length) {
        const i = next++
        prints[i] = await fingerprint(points[i])
      }
    }
    await Promise.all(Array.from({ length: Math.min(SAMPLE_CONCURRENCY, points.length - 1) }, worker))

    for (let i = 0; i + 1 < points.length; i++) {
      await dive(points[i], points[i + 1], prints[i], prints[i + 1])
    }
  }

  // The few newest blocks that were left out above.
  if (latest > hi) {
    tick()
    collect(await src.eventsIn(hi + 1n, 'latest'))
  }

  return { events: sortEvents([...found.values()]), scannedTo: hi, requests, complete }
}

/** Newest first. */
export function sortEvents(list: HistoryEvent[]): HistoryEvent[] {
  return [...list].sort((a, b) =>
    a.blockNumber === b.blockNumber ? b.logIndex - a.logIndex : a.blockNumber > b.blockNumber ? -1 : 1,
  )
}

export function mergeEvents(a: HistoryEvent[], b: HistoryEvent[]): HistoryEvent[] {
  const map = new Map<string, HistoryEvent>()
  for (const e of [...a, ...b]) map.set(`${e.txHash}:${e.logIndex}`, e)
  return sortEvents([...map.values()])
}

/** Retry a lookup a few times when the public endpoint says we are going too fast. */
export async function retrying<T>(fn: () => Promise<T>): Promise<T> {
  const waits = [500, 1200, 2500, 4000]
  for (let attempt = 0; ; attempt++) {
    try {
      return await fn()
    } catch (err) {
      const msg = err instanceof Error ? `${err.message} ${(err as { details?: string }).details ?? ''}` : String(err)
      const busy = /rate limit|limit exceeded|429|too many|-32005|-32014|not imported/i.test(msg)
      if (!busy || attempt >= waits.length) throw err
      await new Promise(resolve => setTimeout(resolve, waits[attempt]))
    }
  }
}

interface StoredEvent {
  kind: HistoryKind
  blockNumber: string
  logIndex: number
  txHash: string
  timestamp: number
  actor?: string
  amount?: string
  count?: string
  interval?: string
  window?: string
}

const big = (v?: string): bigint | undefined => (v === undefined ? undefined : BigInt(v))
const str = (v?: bigint): string | undefined => (v === undefined ? undefined : v.toString())

/** Events already found for this vault, so reopening the history only looks at new blocks. */
export function loadCachedHistory(key: string): { scannedTo: bigint; events: HistoryEvent[] } | null {
  try {
    const raw = localStorage.getItem(key)
    if (!raw) return null
    const stored = JSON.parse(raw) as { scannedTo: string; events: StoredEvent[] }
    return {
      scannedTo: BigInt(stored.scannedTo),
      events: stored.events.map(e => ({
        kind: e.kind,
        blockNumber: BigInt(e.blockNumber),
        logIndex: e.logIndex,
        txHash: e.txHash,
        timestamp: e.timestamp,
        actor: e.actor,
        amount: big(e.amount),
        count: big(e.count),
        interval: big(e.interval),
        window: big(e.window),
      })),
    }
  } catch {
    return null
  }
}

export function saveCachedHistory(key: string, scannedTo: bigint, events: HistoryEvent[]): void {
  try {
    const stored = {
      scannedTo: scannedTo.toString(),
      events: events.map<StoredEvent>(e => ({
        kind: e.kind,
        blockNumber: e.blockNumber.toString(),
        logIndex: e.logIndex,
        txHash: e.txHash,
        timestamp: e.timestamp,
        actor: e.actor,
        amount: str(e.amount),
        count: str(e.count),
        interval: str(e.interval),
        window: str(e.window),
      })),
    }
    localStorage.setItem(key, JSON.stringify(stored))
  } catch {
    /* storage may be unavailable; the list still shows for this visit */
  }
}

/** Block before which the vault contract did not exist, so we skip scanning empty history. */
export function firstBlockHint(chainId: number, contract: string): bigint {
  if (chainId === 5042 && contract.toLowerCase() === '0x8681a05ba579704f3d165fb874c3b61bbc68ead7') return 28_000_000n
  return 0n
}
