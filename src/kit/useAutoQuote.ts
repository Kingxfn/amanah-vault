import { useEffect, useRef, useState } from 'react'
import { friendlyKitError } from './kit'

interface Stored<T> {
  key: string
  at: number
  value: T
}

/**
 * Fetches a quote by itself a moment after the inputs settle, and again every 45 seconds while the
 * inputs stay the same, so the receive amount is always on screen. Nothing is sent: it only asks
 * for a price. A quote is only handed back while it still matches the current inputs (`key`).
 */
export function useAutoQuote<T>({ enabled, key, run }: { enabled: boolean; key: string; run: () => Promise<T> }) {
  const [stored, setStored] = useState<Stored<T> | null>(null)
  const [failure, setFailure] = useState<{ key: string; message: string } | null>(null)
  const [quoting, setQuoting] = useState(false)
  const [tick, setTick] = useState(0)
  const latestRun = useRef(run)

  useEffect(() => { latestRun.current = run })

  useEffect(() => {
    if (!enabled) return
    let cancelled = false
    const timer = setTimeout(() => {
      setQuoting(true)
      latestRun.current()
        .then(value => { if (!cancelled) { setStored({ key, at: Date.now(), value }); setFailure(null) } })
        .catch((e: unknown) => { if (!cancelled) { setFailure({ key, message: friendlyKitError(e) }); setStored(null) } })
        .finally(() => { if (!cancelled) setQuoting(false) })
    }, 600)
    return () => { cancelled = true; clearTimeout(timer) }
  }, [enabled, key, tick])

  useEffect(() => {
    if (!enabled) return
    const id = setInterval(() => setTick(t => t + 1), 45_000)
    return () => clearInterval(id)
  }, [enabled, key])

  const match = stored !== null && stored.key === key
  return {
    quote: match ? stored.value : null,
    /** True when the quote on screen is older than the given age, so it should not be confirmed. */
    isStale: (maxAgeMs: number): boolean => !match || Date.now() - stored.at > maxAgeMs,
    quoting: enabled && quoting,
    error: enabled && failure !== null && failure.key === key ? failure.message : null,
    refresh: () => setTick(t => t + 1),
  }
}
