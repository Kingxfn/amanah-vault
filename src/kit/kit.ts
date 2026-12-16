/**
 * Circle App Kit setup for Swap & Bridge.
 *
 * The chain list comes from the SDK itself (never hardcoded), filtered to the network this
 * app runs on: mainnet chains when VITE_ARC_MAINNET=true, testnets otherwise. Wallet keys and
 * API keys never live here; the browser wallet signs everything and swaps run keyless.
 */
import { AppKit, isKitError } from '@circle-fin/app-kit'

export const IS_MAINNET = import.meta.env.VITE_ARC_MAINNET === 'true'
export const ARC_CHAIN = IS_MAINNET ? 'Arc' : 'Arc_Testnet'

export const kit = new AppKit()

export interface KitChain {
  /** Identifier the SDK expects, for example "Base" or "Arc". */
  id: string
  /** Name to show people. */
  label: string
  chainId: number
  nativeSymbol: string
  nativeName: string
  nativeDecimals: number
  explorerUrl: string
  rpcUrls: string[]
  /** True when Circle can submit the final mint, so the wallet never has to switch back. */
  forwarderDestination: boolean
  /** True when this chain can carry Circle's CCTPx tokens (EURC, cirBTC, wETH). The SDK still checks each route. */
  cctpx: boolean
  /** Token contracts we can read a balance from on this chain. */
  tokens: Record<string, { address: string; decimals: number }>
}

interface RawChain {
  type: string
  chain: string
  name: string
  title?: string
  chainId?: number
  isTestnet: boolean
  explorerUrl: string
  rpcEndpoints: readonly string[]
  nativeCurrency: { name: string; symbol: string; decimals: number }
  cctp?: { forwarderSupported?: { destination?: boolean } } | null
  cctpx?: unknown
  usdcAddress?: string | null
  usdtAddress?: string | null
  eurcAddress?: string | null
}

/**
 * Well known token contracts, so balances can be shown for more than the three the SDK lists per
 * chain. Each address was checked on its chain (the contract reports the expected symbol).
 */
const KNOWN_TOKENS: Record<string, Record<string, { address: string; decimals: number }>> = {
  Arc: {
    CIRBTC: { address: '0x171a4217b86a807a64eb94757db6849fb4bdbaa0', decimals: 8 },
  },
  Ethereum: {
    CIRBTC: { address: '0x72dfb2e44f59c5ad2bafe84314e5b99a7cd5075e', decimals: 8 },
    DAI: { address: '0x6B175474E89094C44Da98b954EedeAC495271d0F', decimals: 18 },
    WETH: { address: '0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2', decimals: 18 },
    WBTC: { address: '0x2260FAC5E5542a773Aa44fBCfeDf7C193bc2C599', decimals: 8 },
    PYUSD: { address: '0x6c3ea9036406852006290770BEdFcAbA0e23A0e8', decimals: 6 },
  },
  Base: {
    WETH: { address: '0x4200000000000000000000000000000000000006', decimals: 18 },
    DAI: { address: '0x50c5725949A6F0c72E6C4a641F24049A917DB0Cb', decimals: 18 },
  },
  Arbitrum: {
    WETH: { address: '0x82aF49447D8a07e3bd95BD0d56f35241523fBab1', decimals: 18 },
    DAI: { address: '0xDA10009cBd5D07dd0CeCc66161FC93D7c9000da1', decimals: 18 },
    WBTC: { address: '0x2f2a2543B76A4166549F7aaB2e75Bef0aefC5B0f', decimals: 8 },
  },
  Optimism: {
    WETH: { address: '0x4200000000000000000000000000000000000006', decimals: 18 },
    DAI: { address: '0xDA10009cBd5D07dd0CeCc66161FC93D7c9000da1', decimals: 18 },
    WBTC: { address: '0x68f180fcCe6836688e9084f035309E29Bf0A2095', decimals: 8 },
  },
  Polygon: {
    WETH: { address: '0x7ceB23fD6bC0adD59E62ac25578270cFf1b9f619', decimals: 18 },
    DAI: { address: '0x8f3Cf7ad23Cd3CaDbD9735AFf958023239c6A063', decimals: 18 },
    WBTC: { address: '0x1BFD67037B42Cf73acF2047067bd4F2C47D9BfD6', decimals: 8 },
  },
}

function tokensFor(c: RawChain): KitChain['tokens'] {
  const tokens: KitChain['tokens'] = { ...(KNOWN_TOKENS[c.chain] ?? {}) }
  if (c.usdcAddress) tokens.USDC = { address: c.usdcAddress, decimals: 6 }
  if (c.usdtAddress) tokens.USDT = { address: c.usdtAddress, decimals: 6 }
  if (c.eurcAddress) tokens.EURC = { address: c.eurcAddress, decimals: 6 }
  return tokens
}

type Operation = 'swap' | 'bridge'

const PREFERRED = ['Ethereum', 'Base', 'Arbitrum', 'Optimism', 'Polygon', 'Avalanche']

/** EVM chains the kit supports for this operation on the current network. */
export function listChains(op: Operation): KitChain[] {
  const source = kit as unknown as { getSupportedChains(op: Operation): RawChain[] }
  const chains = source
    .getSupportedChains(op)
    .filter(c => c.type === 'evm' && c.isTestnet === !IS_MAINNET && typeof c.chainId === 'number')
    .map<KitChain>(c => ({
      id: c.chain,
      label: c.title?.replace(/ Mainnet$/, '') ?? c.name,
      chainId: c.chainId as number,
      nativeSymbol: c.nativeCurrency.symbol,
      nativeName: c.nativeCurrency.name,
      nativeDecimals: c.nativeCurrency.decimals,
      explorerUrl: c.explorerUrl,
      rpcUrls: [...c.rpcEndpoints],
      forwarderDestination: c.cctp?.forwarderSupported?.destination === true,
      cctpx: Boolean(c.cctpx),
      tokens: tokensFor(c),
    }))
  const rank = (id: string) => {
    const i = PREFERRED.indexOf(id)
    return i === -1 ? PREFERRED.length : i
  }
  return chains.sort((a, b) => rank(a.id) - rank(b.id) || a.label.localeCompare(b.label))
}

export function txUrl(chain: KitChain | undefined, hash: string): string | null {
  if (!chain || !hash) return null
  return chain.explorerUrl.includes('{hash}') ? chain.explorerUrl.replace('{hash}', hash) : `${chain.explorerUrl}/tx/${hash}`
}

/** Plain-language text for the errors people actually run into. */
export function friendlyKitError(err: unknown): string {
  // Keep the original in the console so a problem can be traced from the browser.
  console.warn('[swap-bridge]', isKitError(err) ? `${err.name}: ${err.message}` : err)
  const text = err instanceof Error ? `${err.message}` : String(err)
  const lower = text.toLowerCase()
  if (lower.includes('user rejected') || lower.includes('user denied') || lower.includes('rejected the request')) {
    return 'You cancelled in your wallet. Nothing was sent.'
  }
  if (isKitError(err)) {
    if (err.name === 'INPUT_UNSUPPORTED_TOKEN') return 'That token is not available on this chain. Pick another token or chain.'
    if (err.name === 'INPUT_UNSUPPORTED_ROUTE') return 'No route was found for this exact amount and pair. Very small amounts often have none, so try a little more. Otherwise try a different token, or try again in a minute.'
    if (err.name === 'INPUT_INVALID_AMOUNT') return 'That amount is too small or not valid for this route.'
    if (err.name === 'BALANCE_INSUFFICIENT_TOKEN') return 'Your wallet does not have enough of that token on this chain.'
    if (err.name === 'BALANCE_INSUFFICIENT_GAS') return 'Your wallet needs a little of the chain\'s gas token to pay the network fee.'
  }
  if (lower.includes('insufficient funds') || lower.includes('exceeds balance')) return 'Not enough balance to cover the amount and the network fee.'
  return text.length > 220 ? `${text.slice(0, 220)}…` : text || 'Something went wrong. Please try again.'
}

/** The SDK takes chain names as typed identifiers; ours come from its own list, so this is safe. */
export const asChain = (id: string): never => id as never
export const asToken = (symbol: string): never => symbol as never

export type SwapRequest = Omit<Parameters<typeof kit.estimateSwap>[0], 'from'>
export type SwapQuote = Awaited<ReturnType<typeof kit.estimateSwap>>
export type BridgeQuote = Awaited<ReturnType<typeof kit.estimateBridge>>
export type BridgeOutcome = Awaited<ReturnType<typeof kit.bridge>>
export type SwapOutcome = Awaited<ReturnType<typeof kit.swap>>
export type SwapFinal = Awaited<ReturnType<typeof kit.waitForSwap>>

const LAST_SWAP_KEY = 'amanah:lastSwap'

/** Remember a submitted swap so its status can be checked again after a refresh. Never resubmit. */
export function rememberSwap(result: SwapOutcome): void {
  try {
    localStorage.setItem(LAST_SWAP_KEY, JSON.stringify({ txHash: result.txHash, chainIn: result.chainIn, chainOut: result.chainOut, at: Date.now() }))
  } catch { /* storage may be unavailable */ }
}

export function recallSwap(): { txHash: string; chainIn: string; chainOut: string; at: number } | null {
  try {
    const raw = localStorage.getItem(LAST_SWAP_KEY)
    if (!raw) return null
    const saved = JSON.parse(raw) as { txHash: string; chainIn: string; chainOut: string; at: number }
    return Date.now() - saved.at < 24 * 3600 * 1000 ? saved : null
  } catch { return null }
}

export function forgetSwap(): void {
  try { localStorage.removeItem(LAST_SWAP_KEY) } catch { /* ignore */ }
}

/** Names the bridge uses for each token (case matters: "cirBTC" and "wETH", not "CIRBTC" or "WETH"). */
export const BRIDGE_ALIAS: Record<string, string> = { USDC: 'USDC', EURC: 'EURC', CIRBTC: 'cirBTC', WETH: 'wETH' }
export const BRIDGE_TOKENS = ['USDC', 'EURC', 'CIRBTC', 'WETH'] as const

export type BridgeRequest = Parameters<typeof kit.bridge>[0]
export type KitAdapter = Parameters<typeof kit.swap>[0]['from']['adapter']

/**
 * The bridge call for one token. USDC goes over CCTP, and Circle submits the final mint when it can
 * so the wallet never has to switch back. EURC, cirBTC and wETH go over CCTPx, where Circle's relayer
 * finishes the transfer and the fee is paid in the source chain's native coin.
 */
export function buildBridgeParams(a: {
  token: string; from: KitChain; to: KitChain; amount: string; speed: 'FAST' | 'SLOW'; adapter: KitAdapter; recipient: string
}): BridgeRequest {
  const alias = BRIDGE_ALIAS[a.token] ?? 'USDC'
  const base = { from: { adapter: a.adapter, chain: a.from.id }, amount: a.amount, config: { transferSpeed: a.speed } }
  if (alias === 'USDC') {
    return (a.to.forwarderDestination
      ? { ...base, to: { chain: a.to.id, recipientAddress: a.recipient, useForwarder: true } }
      : { ...base, to: { adapter: a.adapter, chain: a.to.id } }) as unknown as BridgeRequest
  }
  return { ...base, token: alias, to: { adapter: a.adapter, chain: a.to.id } } as unknown as BridgeRequest
}
