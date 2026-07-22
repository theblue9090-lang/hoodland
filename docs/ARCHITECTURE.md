# Architecture

Hoodland is split into **token contracts** (state), a **weather oracle**, a **marketplace**, and a **game engine** that orchestrates gameplay. All value lives on-chain.

```
                         ┌───────────────┐
                         │   Weather     │  deterministic season clock
                         │  (Ownable)    │  + gameplay multipliers
                         └──────┬────────┘
                                │ reads
   ┌────────────┐        ┌──────▼────────┐        ┌──────────────┐
   │ Marketplace│───────▶│ HoodlandGame  │───────▶│ HoodlandChar │ survival + equip
   │ (Ownable)  │ GAME   │   (engine)    │ GAME   │  (ERC-721)   │
   └─────┬──────┘ ROLE   └───┬───────┬───┘ ROLE   └──────────────┘
         │ GAME_ROLE         │ GAME  │ GAME
         ▼                   ▼ ROLE  ▼ ROLE
   ┌───────────┐       ┌──────────┐ ┌──────────┐
   │HoodlandLand│      │ HoodGold │ │  Items   │
   │ (ERC-721)  │      │ (ERC-20) │ │(ERC-1155)│
   └───────────┘       └──────────┘ └──────────┘
```

## Access-control / trust model

Two roles govern the system:

- **`DEFAULT_ADMIN_ROLE`** (deployer): registers items (`HoodlandItems.registerItem`), configures the shop (`Marketplace` owner), sets the starter kit and forage items on the engine, and tunes the weather clock. This is the content/operator role.
- **`GAME_ROLE`**: held by the **engine** and **marketplace** only. It lets those trusted contracts mint/burn player balances directly:
  - `HoodGold.gameMint/gameBurn`
  - `HoodlandItems.gameMint/gameMintBatch/gameBurn`
  - `HoodlandCharacter.mintFor/setSurvival`
  - `HoodlandLand.gameMint`

This "trusted game contract" pattern is deliberate: it removes the need for players to pre-approve an operator before every purchase/harvest, which is the norm for fully on-chain games. Players can **never** call the privileged mint/burn functions directly — every economic action is mediated by engine/marketplace logic (price checks, cooldowns, capacity, ownership).

Wiring is done once at deploy time (`scripts/deploy.js`):

```
gold.grantRole(GAME_ROLE, marketplace); gold.grantRole(GAME_ROLE, engine);
items.grantRole(GAME_ROLE, marketplace); items.grantRole(GAME_ROLE, engine);
character.grantRole(GAME_ROLE, engine);
land.grantRole(GAME_ROLE, marketplace);
```

## Key design decisions

- **Soulbound character** — `HoodlandCharacter._update` blocks transfers (mint/burn only), guaranteeing the one-character-per-address invariant and keeping survival state personal.
- **Data-driven content** — the engine hard-codes no items. Seeds/animals/clothing are registered on `HoodlandItems` with an `ItemInfo` (grow time, yield, nutrition, cooldown, warmth, slot). The engine reads these at runtime, so new content needs no redeploy.
- **Lazy survival** — survival stats decay as a pure function of elapsed time + weather (`_previewSurvival`). Reads compute the current value without a transaction; writes persist it. No keeper/cron required.
- **O(1) land capacity** — `HoodlandLand` caches per-owner capacity per zone in `_zoneUnits`, updated in `_update` on every mint/transfer/burn, so the engine reads a player's garden/pasture/forest capacity in constant gas.
- **Deterministic weather** — `Weather.currentWeather()` is `((now - epoch) / seasonDuration) % cycle.length`, identical for everyone and trustless. The owner can `forceWeather(kind, duration)` to inject an event (e.g. a surprise storm) that overrides the schedule until it expires.
- **Reentrancy** — engine and marketplace state-changers are `nonReentrant`; token mints trigger ERC-721/1155 receiver callbacks, so the guard plus check-effects ordering (and the `hasCharacter`/plot-clear state set before external mints) prevent reentrant abuse.

## Weather effects (basis points, 10000 = 100%)

| Weather | growth | yield | energy drain | satiety drain | forage |
| --- | --- | --- | --- | --- | --- |
| Summer ☀️ | 130% | 110% | 120% | 120% | open |
| Winter ❄️ | 60% | 80% | 150% | 100% | open |
| Harvest 🍂 | 120% | 150% | 100% | 100% | open |
| Storm ⛈️ | 40% | 50% | 200% | 130% | **closed** |

Worn clothing warmth reduces energy drain during Winter/Storm.
