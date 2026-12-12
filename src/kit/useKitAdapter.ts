import { useCallback } from 'react'
import { useAccount } from 'wagmi'
import { createViemAdapterFromProvider } from '@circle-fin/adapter-viem-v2'
import { numberToHex, type EIP1193Provider } from 'viem'
import type { KitChain } from './kit'

type Send = (args: { method: string; params?: unknown }) => Promise<unknown>

const isUnknownChain = (error: unknown): boolean => {
  const e = error as { code?: number; data?: { originalError?: { code?: number } } }
  return e?.code === 4902 || e?.data?.originalError?.code === 4902
}

/**
 * Wraps a wallet so that asking it to switch to a chain it does not know first adds that chain
 * (taken from the SDK's own chain list) and then switches. Wallets reject unknown chains with 4902.
 */
function withAddChainFallback(provider: EIP1193Provider, chains: readonly KitChain[]): EIP1193Provider {
  const send = provider.request.bind(provider) as Send
  const request = (async (args: { method: string; params?: unknown }) => {
    try {
      return await send(args)
    } catch (error) {
      if (args.method !== 'wallet_switchEthereumChain' || !isUnknownChain(error)) throw error
      const [{ chainId }] = args.params as [{ chainId: string }]
      const chain = chains.find(c => c.chainId === Number(chainId))
      if (!chain) throw error
      await send({
        method: 'wallet_addEthereumChain',
        params: [{
          chainId: numberToHex(chain.chainId),
          chainName: chain.label,
          nativeCurrency: { name: chain.nativeName, symbol: chain.nativeSymbol, decimals: chain.nativeDecimals },
          rpcUrls: chain.rpcUrls,
          blockExplorerUrls: [chain.explorerUrl.split('/tx/')[0]],
        }],
      })
      return send(args)
    }
  }) as EIP1193Provider['request']

  // A Proxy, not a spread: wallet providers are class instances.
  return new Proxy(provider, {
    get(target, prop) {
      if (prop === 'request') return request
      const value: unknown = Reflect.get(target, prop, target)
      return typeof value === 'function' ? (value as (...a: unknown[]) => unknown).bind(target) : value
    },
  })
}

/**
 * A wallet stand-in that can only read. It reports the person's address, answers read calls from
 * the chain's public RPC, and refuses to sign or send anything. Quotes use it, so asking for a
 * price never makes the real wallet pop up or switch network.
 */
function readOnlyProvider(address: string, start: KitChain, chains: readonly KitChain[]): EIP1193Provider {
  let current = start
  const request = (async ({ method, params }: { method: string; params?: unknown }) => {
    if (method === 'eth_accounts' || method === 'eth_requestAccounts') return [address]
    if (method === 'eth_chainId') return numberToHex(current.chainId)
    if (method === 'wallet_switchEthereumChain' || method === 'wallet_addEthereumChain') {
      const [{ chainId }] = params as [{ chainId: string }]
      current = chains.find(c => c.chainId === Number(chainId)) ?? current
      return null
    }
    if (/send|sign/i.test(method)) throw new Error('This quote view cannot send or sign anything.')
    let lastError: unknown = new Error('No RPC available for this chain.')
    for (const url of current.rpcUrls) {
      try {
        const res = await fetch(url, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params: params ?? [] }),
        })
        const json = (await res.json()) as { result?: unknown; error?: { message: string; code?: number } }
        if (json.error) throw Object.assign(new Error(json.error.message), json.error)
        return json.result
      } catch (e) {
        lastError = e
      }
    }
    throw lastError
  }) as EIP1193Provider['request']
  return { request, on: () => undefined, removeListener: () => undefined }
}

/**
 * Gives the page a way to build a kit adapter for the connected wallet, after moving that wallet
 * to the chain the action starts on. Nothing is signed here; the wallet asks the person each time.
 */
export function useKitAdapter(allChains: readonly KitChain[]) {
  const { connector, address, isConnected } = useAccount()

  const getAdapter = useCallback(async (chain: KitChain) => {
    if (!connector || !address) throw new Error('Connect your wallet first.')
    const raw = (await connector.getProvider()) as EIP1193Provider
    const provider = withAddChainFallback(raw, allChains)
    await provider.request({ method: 'wallet_switchEthereumChain', params: [{ chainId: numberToHex(chain.chainId) }] })
    return createViemAdapterFromProvider({ provider })
  }, [connector, address, allChains])

  /** An adapter for getting prices only: no wallet prompt, no network switch, cannot sign. */
  const getQuoteAdapter = useCallback(async (chain: KitChain) => {
    if (!address) throw new Error('Connect your wallet first.')
    return createViemAdapterFromProvider({ provider: readOnlyProvider(address, chain, allChains) })
  }, [address, allChains])

  return { getAdapter, getQuoteAdapter, address, isConnected }
}
