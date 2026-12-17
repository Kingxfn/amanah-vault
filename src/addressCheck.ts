import { useEffect, useState } from 'react'
import { usePublicClient } from 'wagmi'
import { isAddress } from 'viem'
import { CHAIN_ID } from '@/utils'

export interface AddressCheck {
  tone: 'ok' | 'note' | 'self'
  text: string
}

/**
 * Looks at an address before it is made a beneficiary: is it your own wallet, a smart contract, a wallet
 * that has never done anything on this chain, or a normal wallet. It only reads the chain.
 */
export function useAddressCheck(address: string, owner?: string): AddressCheck | null {
  const client = usePublicClient({ chainId: CHAIN_ID })
  const [state, setState] = useState<{ key: string; result: AddressCheck | null } | null>(null)
  const key = isAddress(address, { strict: false }) ? address.toLowerCase() : ''

  useEffect(() => {
    if (!key || !client) return
    let cancelled = false
    const run = async () => {
      try {
        const target = key as `0x${string}`
        const [code, nonce] = await Promise.all([client.getCode({ address: target }), client.getTransactionCount({ address: target })])
        let result: AddressCheck
        if (code && code !== '0x') {
          result = { tone: 'note', text: 'This is a smart contract address, for example a shared wallet. Make sure it can send a transaction to claim.' }
        } else if (nonce === 0) {
          result = { tone: 'note', text: 'This wallet has not been used on Arc yet. Double check it is the right one, and that its owner can claim.' }
        } else {
          result = { tone: 'ok', text: 'This looks like a normal wallet that has been used on Arc.' }
        }
        if (!cancelled) setState({ key, result })
      } catch {
        if (!cancelled) setState({ key, result: null })
      }
    }
    const timer = setTimeout(() => { void run() }, 600)
    return () => { cancelled = true; clearTimeout(timer) }
  }, [key, client])

  if (!key) return null
  if (owner && owner.toLowerCase() === key) return { tone: 'self', text: 'This is your own wallet.' }
  return state && state.key === key ? state.result : null
}
