# 🌱 Hoodland — Onchain Survival Game on Robinhood Chain

Hoodland is a fully on-chain farming & survival game built for **[Robinhood Chain](https://docs.robinhood.com/chain/)** — the permissionless, EVM-compatible Arbitrum Orbit L2 that settles on Ethereum (mainnet chain id **4663**, testnet **46630**, gas paid in ETH).

Every character, item, animal, plot of land, and gold coin is an on-chain token. Players create a character, farm crops, raise livestock, forage the forest, trade at the marketplace, and survive the changing seasons — all driven by smart contracts.

```
contracts/   Solidity (Hardhat) — 7 contracts, 28 passing tests
frontend/    React + Vite + wagmi/viem dApp — character, map, weather, marketplace, dashboard
docs/        Architecture & gameplay notes
```

---

## ✨ Features (mapped to the game design)

| Design requirement | Implementation |
| --- | --- |
| **Create character** + free customization | `HoodlandCharacter` (soulbound ERC‑721), one per wallet. Appearance (body, skin, hair, eyes, face) is free to change any time. |
| Customize by **buying clothing** in the marketplace | Clothing is ERC‑1155. You can only *equip* a garment you actually own. Warm clothing reduces energy loss in cold weather. |
| **Map:** Rumah (house), Kebun (garden), Peternakan (ranch), Hutan (forest) | The `Peta` tab: **House** (rest & eat), **Garden** (plant/harvest), **Ranch** (feed/collect), **Forest** (forage). |
| **Weather:** Musim Panas, Musim Dingin, Musim Panen, Badai | `Weather` contract — deterministic on-chain clock cycling Summer → Harvest → Winter → Storm, each with distinct growth/yield/energy effects. Owner can force events. |
| **Marketplace:** benih, pakan ternak, hewan ternak, alat berkebun, pakaian, **land** | `Marketplace` sells all six categories for GOLD and buys back produce for GOLD. |
| **User dashboard** — resources, tools, animals | The `Dashboard` tab shows GOLD, capacities, survival stats and the full ERC‑1155 inventory grouped by category. |

Survival loop: characters have **health / satiety / energy** that decay over time and with weather. Eat produce to stay fed, rest at home to recover energy, and keep animals fed — neglect and your health erodes.

---

## 🏗️ Contracts

| Contract | Standard | Role |
| --- | --- | --- |
| `HoodGold` | ERC‑20 | In-game currency **GOLD**. |
| `HoodlandItems` | ERC‑1155 | Unified inventory: seeds, feed, produce, tools, clothing, animals. |
| `HoodlandCharacter` | ERC‑721 (soulbound) | Player avatar: appearance, equipment, survival stats. |
| `HoodlandLand` | ERC‑721 (enumerable) | Zoned parcels (garden / pasture / forest) that expand capacity. |
| `Weather` | — | Deterministic season clock + gameplay multipliers. |
| `Marketplace` | — | Buy items & land, sell produce. |
| `HoodlandGame` | — | The engine: onboarding, garden, ranch, forest, survival. |

**Trust model:** the engine and marketplace hold `GAME_ROLE` on GOLD / Items / Character / Land so they can mint & burn player balances atomically — this removes per-transaction ERC‑20/1155 approvals for a smoother UX. Admin (deployer) holds `DEFAULT_ADMIN_ROLE` to register content and tune the shop. See [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md).

---

## 🚀 Quick start

### 1. Contracts

```bash
cd contracts
npm install
npm run build        # compile
npm test             # 28 tests
```

> This environment blocks `binaries.soliditylang.org`, so Hardhat compiles with the `solc` npm package (wired up in `hardhat.config.js`). No action needed — it just works from the npm registry.

Run a local chain and deploy the whole game (deploys, wires roles, seeds all content, and exports ABIs + addresses to the frontend):

```bash
npx hardhat node                                  # terminal 1
npm run deploy:local                              # terminal 2
```

Deploy to Robinhood Chain (put a funded key in `contracts/.env`, see `.env.example`):

```bash
npm run deploy:testnet     # chain 46630 — faucet: https://faucet.testnet.chain.robinhood.com
npm run deploy:mainnet     # chain 4663
```

### 2. Frontend

```bash
cd frontend
npm install
npm run dev          # http://localhost:5173
```

The dApp reads deployed addresses from `frontend/src/contracts/addresses.json` (written by the deploy script, keyed by chain id) and ABIs from `frontend/src/contracts/abis/`. Connect an injected wallet (e.g. MetaMask) and use the header to switch to Robinhood Chain / Localhost.

For local play, add the Localhost network (chain id `31337`, RPC `http://127.0.0.1:8545`) to your wallet and import a Hardhat test account.

---

## 🌐 Robinhood Chain network details

| | Mainnet | Testnet |
| --- | --- | --- |
| Chain ID | `4663` | `46630` |
| RPC | `https://rpc.mainnet.chain.robinhood.com` | `https://rpc.testnet.chain.robinhood.com` |
| Currency | ETH | ETH |
| Explorer | https://robinhoodchain.blockscout.com | https://explorer.testnet.chain.robinhood.com |
| Faucet | — | https://faucet.testnet.chain.robinhood.com |

Robinhood Chain is an Arbitrum Orbit (Nitro) L2 and fully EVM-compatible, so standard Hardhat/Foundry tooling works unmodified. Contracts target `evmVersion: paris` for maximum portability.

---

## 📁 Project layout

```
contracts/
  contracts/            Solidity sources (+ libraries/GameTypes.sol)
  scripts/              content.js (item registry & shop), deploy.js, export-abis.js
  test/hoodland.test.js Full gameplay + security test suite
  hardhat.config.js     Networks + local-solc wiring
frontend/
  src/
    wagmi.ts            Robinhood Chain + localhost config, injected connector
    contracts/          Generated ABIs + addresses + typed helpers
    game/               content.ts (display metadata), hooks.ts (reads/writes)
    components/         Header, WeatherBar, Character, Map, Marketplace, Dashboard
docs/                   ARCHITECTURE.md, GAMEPLAY.md
```

## License

MIT
