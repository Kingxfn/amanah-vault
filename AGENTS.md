# AmanahVault

> Built with Arc Studio - money-powered apps in minutes

This is the **project memory** - what Arc Studio remembers about building this app. It helps future agents (or humans) understand and extend the project.

---

## What This App Does

AmanahVault is a dead-man's-switch USDC inheritance vault on Arc. The owner deposits USDC, checks in periodically, and if they miss their check-in window anyone can call `startRelease()` to begin a cancellable pending window. Once the pending window elapses, anyone can call `finalizeRelease()` to distribute the balance to beneficiaries by share (basis points). The owner can cancel by calling `checkIn()` during the pending window. Beneficiaries then pull their individual share via `claim()`.

## Deployed Contracts

| Contract | Chain | Address | Explorer |
|---|---|---|---|
| AmanahVault (single-tenant v1, deprecated) | Arc Testnet | 0xa774c2c2af6ca4f0cc5a08fe8b47b98d1e1f92a7 | https://explorer.testnet.arc.io/address/0xa774c2c2af6ca4f0cc5a08fe8b47b98d1e1f92a7 |
| AmanahVault (multi-tenant v1, retired) | Arc Testnet | 0x45046EA5600dB33bAC486439A3A30C82B101016F | https://explorer.testnet.arc.io/address/0x45046EA5600dB33bAC486439A3A30C82B101016F |
| AmanahVault (multi-tenant v2, **active**) | Arc Testnet | 0x6103ac5a11f639a66b3d25bc9da918c4c714e54d | https://explorer.testnet.arc.io/address/0x6103ac5a11f639a66b3d25bc9da918c4c714e54d |

Constructor args (v2 deploy):
- `_usdc`: `0x3600000000000000000000000000000000000000` (USDC on Arc Testnet/Mainnet)

Vault struct (7 fields): `owner`, `lastCheckIn`, `checkInInterval`, `pendingWindow`, `pendingSince`, `released`, `active`
Constants: `MIN_PENDING_WINDOW = 60s`, `MAX_PENDING_WINDOW = 2592000s (30 days)`

## Tech Stack

- Frontend: React 18, Vite, TypeScript, Tailwind CSS
- Web3: wagmi v2, viem v2, ConnectKit
- Contracts: Solidity 0.8.28 + Foundry. Sources in `contracts/`, unit tests in `contracts/test/*.t.sol`. Build with `bun run contracts:build` (`forge build`), test with `bun run contracts:test` (`forge test`).
- Wallet: injected (MetaMask, etc.)
- Chain: Arc Testnet (Chain ID: 5042002, imported from `viem/chains`)
- Token: USDC (6 decimals) (Address: 0x3600000000000000000000000000000000000000, Chain: Arc Testnet)
- Toasts: Sonner

## Key Files

- `src/App.tsx` - Main application logic
- `src/components/` - UI components
- `src/config.ts` - wagmi config (chains, connectors, transports)

## Recent Changes (main branch)

| Commit | Description |
|---|---|
| `08f3517` | Beneficiary viewer, copy buttons, release delay meta, vault ID on success, countdown fix |
| `6cf4a71` | Fix hooks-in-loop in BeneficiaryViewer; overdue warning copy; README v2 address/tests/roadmap |
| `latest` | Dynamic explorer hostname (no hardcoded testnet text), amountInput reset on success, "onchain" copy fix |

## Beneficiary view

- `src/components/InheritancePage.tsx` (sidebar: Inheritance) scans the newest 60 vaults in one batched read (Arc has multicall3) and lists vaults that name the connected wallet, with share, estimate, status and a Claim button. Shows a retry state instead of an empty list when reads fail, and warns when the wallet has 0 USDC because Arc pays gas in USDC.

## Test minutes switch

- `VITE_ENABLE_TEST_MINUTES=true` shows a days/minutes toggle on the Custom check-in and release delay fields on mainnet. Unset or any other value hides minutes on mainnet again. Minutes are always available on testnet. Remove the variable when public testing ends; no code change needed.

## UI Notes

- Explorer links in `TxResult`, `VaultCard`, `CreateVaultForm`, `ReleasePage` all use `EXPLORER_HOST` derived from `EXPLORER_BASE` (utils.ts) — switches automatically with `VITE_ARC_MAINNET=true`
- `VaultCard` resets the deposit/withdraw amount input after a successful transaction
- `BeneficiaryRow` is a separate component (not hooks-in-a-loop) for the beneficiary viewer
- Dashboard overdue warnings only render when a wallet is connected

## To Run

```bash
bun install
bun run dev
```

## Vault history (mainnet-dev)
`VaultHistoryPanel` lists everything that happened to a vault (created, deposits, withdrawals, check-ins, beneficiary updates, release started/cancelled/finalized, claims) with dates. Public Arc RPC refuses event queries over about 10,000 blocks, so `src/vaultHistory.ts` takes a fingerprint of the vault (state, balance, beneficiaries, claimable) at past blocks, narrows to the blocks where it changed, and reads events only there. Results are cached per vault in localStorage (`amanah:history:v2:...`). Known gap: two changes that undo each other within a few hours (for example a deposit and the same withdrawal) can be missed. The balance on the card is always exact.

## Swap & Bridge (branch swap-bridge, not merged to main)
`src/components/swapbridge/*` plus `src/kit/*`. Built on Circle App Kit (`@circle-fin/app-kit` 1.24.1, `@circle-fin/adapter-viem-v2` 1.20.6, upgraded on this branch only). Tabs: Swap (pay chain and token to receive chain and token, same chain or cross-chain in one swap, with USDC on Arc preselected; USDC to USDC across chains goes over CCTP) and Bridge (USDC between chains). Quotes are fetched automatically as you type with a read-only adapter, so the wallet is only asked when you confirm. Chains come from `kit.getSupportedChains()`, filtered to the network the app runs on. Everything is quote first, then a click; the recipient is always the connected wallet. The page is lazy loaded and deliberately not inside ChainGuard because the wallet moves across chains. No swap or bridge transaction is ever sent by code or tests, only quotes were checked.

## Family Pack (branch family-pack)
- Check-in Center (`src/components/CheckInCenter.tsx`): all of your vaults, a large Check in button, and a recurring calendar reminder (`src/ics.ts`). `?checkin=ID` opens it with that vault first.
- Names and address checks: names for addresses live only in this browser (`src/names.ts`, `AddrLabel`). The create form checks each beneficiary address (`src/addressCheck.ts`).
- Vault certificate (`VaultCertificate.tsx`, `certificateImage.ts`): QR code, saved as a PNG. `?vault=ID&view=certificate` opens it.
- No contract, config or env changes. Adds the `qrcode` package.
