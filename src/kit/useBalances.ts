import { useEffect, useState } from 'react'
import { createPublicClient, erc20Abi, fallback, formatUnits, http } from 'viem'
import type { KitChain } from './kit'

export interface Holding {
  raw: bigint
  decimals: number
  text: string
}

interface Loaded {
  key: string
  holdings: Record<string, Holding>
}

export function formatBalance(raw: bigint, decimals: number): string {
  const n = Number(formatUnits(raw, decimals))
  if (n === 0) return '0'
  if (n < 0.0001) return '<0.0001'
  return n.toLocaleString('en-US', { maximumFractionDigits: n >= 1000 ? 2 : 6 })
}

/**
 * What the connected wallet holds on one chain: the chain's native coin plus the tokens we know
 * the contract for. On Arc the native coin is the same money as USDC, so only the USDC token
 * balance is read there (never both, or the same funds would be counted twice).
 */
export function useBalances(chain: KitChain | undefined, address: string | undefined, refresh = 0) {
  const key = chain && address ? `${chain.id}|${address.toLowerCase()}|${refresh}` : ''
  const [loaded, setLoaded] = useState<Loaded | null>(null)

  useEffect(() => {
    if (!chain || !address || chain.rpcUrls.length === 0) return
    let cancelled = false
    const client = createPublicClient({ transport: fallback(chain.rpcUrls.map(url => http(url))) })
    const holder = address as `0x${string}`
    const onArc = chain.id === 'Arc' || chain.id === 'Arc_Testnet'

    void (async () => {
      const holdings: Record<string, Holding> = {}
      const jobs: Promise<void>[] = []
      if (!onArc) {
        jobs.push(client.getBalance({ address: holder })
          .then(raw => { holdings.NATIVE = { raw, decimals: chain.nativeDecimals, text: formatBalance(raw, chain.nativeDecimals) } })
          .catch(() => undefined))
      }
      for (const [symbol, token] of Object.entries(chain.tokens)) {
        jobs.push(client.readContract({ address: token.address as `0x${string}`, abi: erc20Abi, functionName: 'balanceOf', args: [holder] })
          .then(raw => { holdings[symbol] = { raw, decimals: token.decimals, text: formatBalance(raw, token.decimals) } })
          .catch(() => undefined))
      }
      await Promise.all(jobs)
      if (!cancelled) setLoaded({ key, holdings })
    })()

    return () => { cancelled = true }
  }, [key, chain, address])

  const ready = loaded !== null && loaded.key === key
  return { holdings: ready ? loaded.holdings : null, loading: key !== '' && !ready }
}
