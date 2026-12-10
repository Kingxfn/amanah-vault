/**
 * Deposit history without an indexer.
 *
 * Public Arc RPC endpoints refuse event queries that span more than roughly 10,000 blocks,
 * and a contract can be millions of blocks old. Instead of scanning every block we look at the
 * vault's balance at a few past blocks, narrow in on the blocks where it changed, and only
 * read events from those small windows.
 *
 * Limitation: a deposit and a withdrawal of the exact same amount inside one narrow window
 * would cancel out and be skipped. That is rare, and the balance shown on the card stays exact.
 */

export interface DepositRecord {
  sender: string
  amount: bigint
  txHash: string
  blockNumber: bigint
  logIndex: number
}

export interface HistorySource {
  latestBlock(): Promise<bigint>
  /** Vault balance at the end of `block`. Must return 0n when the contract did not exist yet. */
  balanceAt(block: bigint): Promise<bigint>
  /** Deposit events for the vault between the two blocks (inclusive); never more than LEAF_BLOCKS apart. */
  depositsIn(from: bigint, to: bigint | 'latest'): Promise<DepositRecord[]>
}

export interface ScanResult {
  deposits: DepositRecord[]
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

export async function scanDeposits(
  src: HistorySource,
  alreadyScannedTo: bigint,
  onProgress?: (requests: number) => void,
): Promise<ScanResult> {
  let requests = 0
  let complete = true
  const found = new Map<string, DepositRecord>()

  const tick = () => {
    requests += 1
    onProgress?.(requests)
  }
  const balance = async (block: bigint): Promise<bigint> => {
    tick()
    return src.balanceAt(block)
  }

  const latest = await src.latestBlock()
  // The public endpoint is load balanced, so the very newest blocks may not exist on every backend.
  const hi = latest > BLOCK_LAG ? latest - BLOCK_LAG : latest

  async function dive(lo: bigint, high: bigint, balLo: bigint, balHigh: bigint): Promise<void> {
    if (balLo === balHigh) return
    if (requests >= REQUEST_BUDGET) {
      complete = false
      return
    }
    if (high - lo <= LEAF_BLOCKS) {
      tick()
      for (const d of await src.depositsIn(lo + 1n, high)) found.set(`${d.txHash}:${d.logIndex}`, d)
      return
    }
    const mid = (lo + high) / 2n
    const balMid = await balance(mid)
    await Promise.all([dive(lo, mid, balLo, balMid), dive(mid, high, balMid, balHigh)])
  }

  if (hi > alreadyScannedTo) {
    // Look at the balance at evenly spaced blocks first. Comparing only the two ends would miss a
    // vault that was funded and later emptied again, because both ends would read zero.
    const span = hi - alreadyScannedTo
    const pieces = Number(span / SAMPLE_SPACING) + 1
    const count = Math.max(1, Math.min(MAX_SAMPLES, pieces))
    const points: bigint[] = [alreadyScannedTo]
    for (let i = 1; i < count; i++) points.push(alreadyScannedTo + (span * BigInt(i)) / BigInt(count))
    points.push(hi)

    const balances: bigint[] = points.map(() => 0n)
    balances[0] = alreadyScannedTo === 0n ? 0n : await balance(alreadyScannedTo)
    let next = 1
    const worker = async () => {
      while (next < points.length) {
        const i = next++
        balances[i] = await balance(points[i])
      }
    }
    await Promise.all(Array.from({ length: Math.min(SAMPLE_CONCURRENCY, points.length - 1) }, worker))

    for (let i = 0; i + 1 < points.length; i++) {
      await dive(points[i], points[i + 1], balances[i], balances[i + 1])
    }
  }

  // The few newest blocks that were left out above.
  if (latest > hi) {
    tick()
    for (const d of await src.depositsIn(hi + 1n, 'latest')) found.set(`${d.txHash}:${d.logIndex}`, d)
  }

  const deposits = [...found.values()].sort((a, b) =>
    a.blockNumber === b.blockNumber ? b.logIndex - a.logIndex : a.blockNumber > b.blockNumber ? -1 : 1,
  )
  return { deposits, scannedTo: hi, requests, complete }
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

interface StoredDeposit { sender: string; amount: string; txHash: string; blockNumber: string; logIndex: number }
interface StoredHistory { scannedTo: string; deposits: StoredDeposit[] }

/** Deposits already found for this vault, so reopening the history only looks at new blocks. */
export function loadCachedHistory(key: string): { scannedTo: bigint; deposits: DepositRecord[] } | null {
  try {
    const raw = localStorage.getItem(key)
    if (!raw) return null
    const stored = JSON.parse(raw) as StoredHistory
    return {
      scannedTo: BigInt(stored.scannedTo),
      deposits: stored.deposits.map(d => ({ ...d, amount: BigInt(d.amount), blockNumber: BigInt(d.blockNumber) })),
    }
  } catch {
    return null
  }
}

export function saveCachedHistory(key: string, scannedTo: bigint, deposits: DepositRecord[]): void {
  try {
    const stored: StoredHistory = {
      scannedTo: scannedTo.toString(),
      deposits: deposits.map(d => ({ ...d, amount: d.amount.toString(), blockNumber: d.blockNumber.toString() })),
    }
    localStorage.setItem(key, JSON.stringify(stored))
  } catch {
    /* storage may be unavailable; the list still shows for this visit */
  }
}

export function mergeDeposits(a: DepositRecord[], b: DepositRecord[]): DepositRecord[] {
  const map = new Map<string, DepositRecord>()
  for (const d of [...a, ...b]) map.set(`${d.txHash}:${d.logIndex}`, d)
  return [...map.values()].sort((x, y) =>
    x.blockNumber === y.blockNumber ? y.logIndex - x.logIndex : x.blockNumber > y.blockNumber ? -1 : 1,
  )
}

/** Block before which the vault contract did not exist, so we skip scanning empty history. */
export function firstBlockHint(chainId: number, contract: string): bigint {
  if (chainId === 5042 && contract.toLowerCase() === '0x8681a05ba579704f3d165fb874c3b61bbc68ead7') return 28_000_000n
  return 0n
}
