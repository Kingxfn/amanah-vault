import { useEffect, useState } from 'react'
import { kit } from './kit'
import type { KitChain } from './kit'

type RateSource = { getTokenRates(args: { chain: string; tokens: string[] }): Promise<{ rates: Record<string, Record<string, { priceUSD: string }>> }> }

// Prices barely move within a session, so each token is asked for once and shared by everything on the page.
const cache = new Map<string, number>()
const inflight = new Map<string, Promise<number | null>>()

async function fetchPrice(chain: string, token: string): Promise<number | null> {
  const key = `${chain}|${token}`
  const hit = cache.get(key)
  if (hit !== undefined) return hit
  let pending = inflight.get(key)
  if (!pending) {
    pending = (async () => {
      for (let attempt = 0; attempt < 3; attempt++) {
        try {
          const res = await (kit as unknown as RateSource).getTokenRates({ chain, tokens: [token] })
          const entry = Object.values(res.rates[chain] ?? {})[0]
          const price = entry ? Number(entry.priceUSD) : NaN
          if (Number.isFinite(price) && price > 0) {
            cache.set(key, price)
            return price
          }
          return null
        } catch {
          await new Promise(r => setTimeout(r, 700 * (attempt + 1)))
        }
      }
      return null
    })().finally(() => inflight.delete(key))
    inflight.set(key, pending)
  }
  return pending
}

/** Dollar price of one token on a chain, or null while it loads or when no price is available. */
export function useUsdPrice(chain: KitChain | undefined, token: string): number | null {
  const key = chain ? `${chain.id}|${token}` : ''
  const [state, setState] = useState<{ key: string; price: number | null } | null>(null)
  useEffect(() => {
    if (!chain) return
    let cancelled = false
    void fetchPrice(chain.id, token).then(price => { if (!cancelled) setState({ key, price }) })
    return () => { cancelled = true }
  }, [key, chain, token])
  return state && state.key === key ? state.price : (cache.get(key) ?? null)
}

export function formatUsd(value: number): string {
  if (value > 0 && value < 0.01) return '<$0.01'
  return `$${value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}
