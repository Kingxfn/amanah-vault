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

  return { getAdapter, address, isConnected }
}
