const { expect } = require("chai");
const { ethers } = require("hardhat");
const { loadFixture, time } = require("@nomicfoundation/hardhat-network-helpers");
const C = require("../scripts/content");

const { ITEM } = C;
const goldAmt = C.gold; // avoid shadowing by the `gold` contract instance in tests
const SEASON = 3600;
const Weather = { SUMMER: 0, WINTER: 1, HARVEST: 2, STORM: 3 };
const Slot = C.Slot;
const Zone = C.Zone;

// A neutral default appearance.
const LOOK = [1, 2, 3, 4, 5, 6];

async function deployFixture() {
  const [admin, alice, bob] = await ethers.getSigners();

  const goldC = await (await ethers.getContractFactory("HoodGold")).deploy(admin.address);
  const items = await (await ethers.getContractFactory("HoodlandItems")).deploy("uri/{id}", admin.address);
  const character = await (
    await ethers.getContractFactory("HoodlandCharacter")
  ).deploy(await items.getAddress(), admin.address);
  const land = await (await ethers.getContractFactory("HoodlandLand")).deploy(admin.address);
  const weather = await (await ethers.getContractFactory("Weather")).deploy(SEASON, admin.address);
  const marketplace = await (
    await ethers.getContractFactory("Marketplace")
  ).deploy(await goldC.getAddress(), await items.getAddress(), await land.getAddress(), admin.address);
  const game = await (
    await ethers.getContractFactory("HoodlandGame")
  ).deploy(
    await goldC.getAddress(),
    await items.getAddress(),
    await character.getAddress(),
    await land.getAddress(),
    await weather.getAddress(),
    admin.address
  );

  const GAME_ROLE = await goldC.GAME_ROLE();
  const mkt = await marketplace.getAddress();
  const eng = await game.getAddress();
  await goldC.grantRole(GAME_ROLE, mkt);
  await goldC.grantRole(GAME_ROLE, eng);
  await items.grantRole(await items.GAME_ROLE(), mkt);
  await items.grantRole(await items.GAME_ROLE(), eng);
  await character.grantRole(await character.GAME_ROLE(), eng);
  await land.grantRole(await land.GAME_ROLE(), mkt);

  // Test convenience: let admin mint balances directly for setup.
  await goldC.grantRole(GAME_ROLE, admin.address);
  await items.grantRole(await items.GAME_ROLE(), admin.address);

  await C.seedGame({ items, marketplace, game });

  return { admin, alice, bob, gold: goldC, items, character, land, weather, marketplace, game };
}

async function withAlice() {
  const f = await deployFixture();
  await f.game.connect(f.alice).createCharacter("Robin", LOOK);
  return f;
}

describe("Weather", () => {
  it("follows the deterministic cycle from deployment", async () => {
    const { weather } = await loadFixture(deployFixture);
    expect(await weather.currentWeather()).to.equal(Weather.SUMMER); // cycle[0]
    await time.increase(SEASON);
    expect(await weather.currentWeather()).to.equal(Weather.HARVEST); // cycle[1]
    await time.increase(SEASON);
    expect(await weather.currentWeather()).to.equal(Weather.WINTER); // cycle[2]
    await time.increase(SEASON);
    expect(await weather.currentWeather()).to.equal(Weather.STORM); // cycle[3]
    await time.increase(SEASON);
    expect(await weather.currentWeather()).to.equal(Weather.SUMMER); // wraps
  });

  it("exposes distinct effects per weather", async () => {
    const { weather } = await loadFixture(deployFixture);
    const storm = await weather.effectsOf(Weather.STORM);
    expect(storm.forageOpen).to.equal(false);
    const harvest = await weather.effectsOf(Weather.HARVEST);
    expect(harvest.yieldBps).to.equal(15000n);
    const summer = await weather.effectsOf(Weather.SUMMER);
    expect(summer.forageOpen).to.equal(true);
  });

  it("lets the owner force and clear a weather event", async () => {
    const { weather, alice } = await loadFixture(deployFixture);
    await weather.forceWeather(Weather.STORM, 10_000);
    expect(await weather.currentWeather()).to.equal(Weather.STORM);
    await expect(weather.connect(alice).forceWeather(Weather.SUMMER, 1)).to.be.reverted; // onlyOwner
    await weather.clearForcedWeather();
    expect(await weather.currentWeather()).to.equal(Weather.SUMMER);
  });
});

describe("Character", () => {
  it("mints one soulbound character with a starter kit", async () => {
    const { game, character, items, gold, alice } = await loadFixture(deployFixture);
    await expect(game.connect(alice).createCharacter("Robin", LOOK))
      .to.emit(game, "CharacterOnboarded");

    expect(await character.hasCharacter(alice.address)).to.equal(true);
    expect(await gold.balanceOf(alice.address)).to.equal(C.STARTER_KIT.gold);
    expect(await items.balanceOf(alice.address, ITEM.WHEAT_SEED)).to.equal(3n);
    expect(await items.balanceOf(alice.address, ITEM.HOE)).to.equal(1n);

    const s = await character.survivalOf(await character.tokenOf(alice.address));
    expect(s.health).to.equal(100n);
    expect(s.energy).to.equal(100n);
  });

  it("rejects a second character for the same address", async () => {
    const { game, alice } = await loadFixture(deployFixture);
    await game.connect(alice).createCharacter("Robin", LOOK);
    await expect(game.connect(alice).createCharacter("Robin2", LOOK)).to.be.revertedWithCustomError(
      game,
      "AlreadyOnboarded"
    );
  });

  it("cannot be transferred (soulbound)", async () => {
    const { character, alice, bob } = await withAlice();
    const tokenId = await character.tokenOf(alice.address);
    await expect(
      character.connect(alice).transferFrom(alice.address, bob.address, tokenId)
    ).to.be.revertedWithCustomError(character, "Soulbound");
  });

  it("lets the owner restyle appearance for free", async () => {
    const { character, alice } = await withAlice();
    await character.connect(alice).setAppearance([9, 8, 7, 6, 5, 4]);
    const look = await character.appearanceOf(await character.tokenOf(alice.address));
    expect(look.body).to.equal(9n);
  });

  it("only equips clothing the player owns, into the matching slot", async () => {
    const { character, items, alice } = await withAlice();
    // Not owned yet.
    await expect(
      character.connect(alice).equip(Slot.BODY, ITEM.WINTER_COAT)
    ).to.be.revertedWithCustomError(character, "DoNotOwnItem");

    await items.gameMint(alice.address, ITEM.WINTER_COAT, 1); // admin mint
    // Wrong slot.
    await expect(
      character.connect(alice).equip(Slot.HEAD, ITEM.WINTER_COAT)
    ).to.be.revertedWithCustomError(character, "SlotMismatch");
    // Non-clothing.
    await items.gameMint(alice.address, ITEM.WHEAT, 1);
    await expect(
      character.connect(alice).equip(Slot.BODY, ITEM.WHEAT)
    ).to.be.revertedWithCustomError(character, "NotClothing");

    await character.connect(alice).equip(Slot.BODY, ITEM.WINTER_COAT);
    const tokenId = await character.tokenOf(alice.address);
    expect(await character.equippedItem(tokenId, Slot.BODY)).to.equal(BigInt(ITEM.WINTER_COAT));
    expect(await character.totalWarmth(tokenId)).to.equal(15n);

    await character.connect(alice).unequip(Slot.BODY);
    expect(await character.equippedItem(tokenId, Slot.BODY)).to.equal(0n);
  });
});

describe("Marketplace", () => {
  it("buys items, burning GOLD and minting the goods", async () => {
    const { marketplace, gold, items, alice } = await withAlice();
    const before = await gold.balanceOf(alice.address);
    await marketplace.connect(alice).buyItem(ITEM.CORN_SEED, 2);
    expect(await items.balanceOf(alice.address, ITEM.CORN_SEED)).to.equal(2n);
    expect(before - (await gold.balanceOf(alice.address))).to.equal(goldAmt(30) * 2n);
  });

  it("reverts on insufficient GOLD", async () => {
    const { marketplace, alice } = await withAlice();
    await expect(marketplace.connect(alice).buyItem(ITEM.COW, 3)).to.be.reverted; // 900 GOLD > 500 starter
  });

  it("buys land which increases zone capacity", async () => {
    const { marketplace, land, game, alice } = await withAlice();
    expect(await game.gardenCapacity(alice.address)).to.equal(4n); // base
    await marketplace.connect(alice).buyLand(1); // garden +2
    expect(await land.zoneUnits(alice.address, Zone.GARDEN)).to.equal(2n);
    expect(await game.gardenCapacity(alice.address)).to.equal(6n);
  });

  it("sells produce for GOLD", async () => {
    const { marketplace, items, gold, alice } = await withAlice();
    await items.gameMint(alice.address, ITEM.EGG, 10); // admin mint produce
    const before = await gold.balanceOf(alice.address);
    await marketplace.connect(alice).sellProduce(ITEM.EGG, 10);
    expect(await items.balanceOf(alice.address, ITEM.EGG)).to.equal(0n);
    expect((await gold.balanceOf(alice.address)) - before).to.equal(goldAmt(8) * 10n);
  });

  it("refuses buyback for non-produce", async () => {
    const { marketplace } = await withAlice();
    await expect(marketplace.sellProduce(ITEM.WINTER_COAT, 1)).to.be.revertedWithCustomError(
      marketplace,
      "NotSellable"
    );
  });
});

describe("Garden", () => {
  it("plants and harvests after maturity, yielding produce", async () => {
    const { game, weather, items, alice } = await withAlice();
    await weather.forceWeather(Weather.SUMMER, 1_000_000); // pin weather for determinism
    await game.connect(alice).plant(0, ITEM.WHEAT_SEED);
    expect(await items.balanceOf(alice.address, ITEM.WHEAT_SEED)).to.equal(2n);

    // Not mature yet.
    await expect(game.connect(alice).harvest(0)).to.be.revertedWithCustomError(game, "NotMature");

    await time.increase(3600); // summer growth 1.3x -> matured
    await game.connect(alice).harvest(0);
    // yield 5 * summer yieldBps 1.1 = 5 (floored)
    expect(await items.balanceOf(alice.address, ITEM.WHEAT)).to.equal(5n);
  });

  it("rejects planting past garden capacity", async () => {
    const { game, items, alice } = await withAlice();
    await items.gameMint(alice.address, ITEM.WHEAT_SEED, 10);
    await expect(game.connect(alice).plant(4, ITEM.WHEAT_SEED)).to.be.revertedWithCustomError(
      game,
      "PlotOutOfRange"
    );
  });

  it("rejects planting a non-seed", async () => {
    const { game, items, alice } = await withAlice();
    await items.gameMint(alice.address, ITEM.WHEAT, 1);
    await expect(game.connect(alice).plant(0, ITEM.WHEAT)).to.be.revertedWithCustomError(game, "NotSeed");
  });

  it("harvest bonus is higher in Harvest weather than Winter", async () => {
    const { game, weather, items, alice, bob } = await deployFixture();
    await game.connect(alice).createCharacter("A", LOOK);
    await game.connect(bob).createCharacter("B", LOOK);
    await items.gameMint(alice.address, ITEM.CORN_SEED, 1);
    await items.gameMint(bob.address, ITEM.CORN_SEED, 1);

    await weather.forceWeather(Weather.HARVEST, 1_000_000);
    await game.connect(alice).plant(0, ITEM.CORN_SEED);
    await weather.clearForcedWeather();
    await weather.forceWeather(Weather.WINTER, 1_000_000);
    await game.connect(bob).plant(0, ITEM.CORN_SEED);

    await time.increase(100_000); // plenty for both to mature

    // Rest to refill energy drained by the long time-skip, so harvest can proceed.
    await game.connect(alice).rest();
    await game.connect(bob).rest();

    await weather.clearForcedWeather();
    await weather.forceWeather(Weather.HARVEST, 1_000_000);
    await game.connect(alice).harvest(0); // corn 4 * 1.5 = 6
    await weather.clearForcedWeather();
    await weather.forceWeather(Weather.WINTER, 1_000_000);
    await game.connect(bob).harvest(0); // corn 4 * 0.8 = 3

    expect(await items.balanceOf(alice.address, ITEM.CORN)).to.equal(6n);
    expect(await items.balanceOf(bob.address, ITEM.CORN)).to.equal(3n);
  });
});

describe("Ranch", () => {
  it("feeds and collects animal products, with overcrowding penalty", async () => {
    const { game, items, alice } = await withAlice();
    await items.gameMint(alice.address, ITEM.CHICKEN, 5); // base pasture 4 -> overcrowded
    await items.gameMint(alice.address, ITEM.FEED, 5);

    await game.connect(alice).feed(ITEM.CHICKEN, ITEM.FEED, 2);
    await game.connect(alice).collect(ITEM.CHICKEN);
    // yield 2 * min(5,4) * summer 1.1 = 8
    expect(await items.balanceOf(alice.address, ITEM.EGG)).to.equal(8n);
  });

  it("cannot collect without feeding", async () => {
    const { game, items, alice } = await withAlice();
    await items.gameMint(alice.address, ITEM.CHICKEN, 1);
    await expect(game.connect(alice).collect(ITEM.CHICKEN)).to.be.revertedWithCustomError(game, "NotFed");
  });

  it("enforces the collection cooldown", async () => {
    const { game, items, alice } = await withAlice();
    await items.gameMint(alice.address, ITEM.CHICKEN, 1);
    await items.gameMint(alice.address, ITEM.FEED, 5);
    await game.connect(alice).feed(ITEM.CHICKEN, ITEM.FEED, 1);
    await game.connect(alice).collect(ITEM.CHICKEN);
    await expect(game.connect(alice).collect(ITEM.CHICKEN)).to.be.revertedWithCustomError(
      game,
      "CollectCooldown"
    );
    await time.increase(3600); // chicken cooldown
    await game.connect(alice).collect(ITEM.CHICKEN); // ok again
  });
});

describe("Forest", () => {
  it("forages wood and berries on a cooldown", async () => {
    const { game, items, alice } = await withAlice();
    await game.connect(alice).forage();
    expect(await items.balanceOf(alice.address, ITEM.WOOD)).to.be.greaterThan(0n);
    await expect(game.connect(alice).forage()).to.be.revertedWithCustomError(game, "ForageCooldown");
    await time.increase(3600);
    await game.connect(alice).forage();
  });

  it("is closed during a storm", async () => {
    const { game, weather, alice } = await withAlice();
    await weather.forceWeather(Weather.STORM, 100_000);
    await expect(game.connect(alice).forage()).to.be.revertedWithCustomError(game, "ForestClosed");
  });
});

describe("Survival", () => {
  it("decays satiety and energy over time", async () => {
    const { game, alice } = await withAlice();
    const start = await game.survivalPreview(alice.address);
    await time.increase(24 * 3600);
    const later = await game.survivalPreview(alice.address);
    expect(later.satiety).to.be.lessThan(start.satiety);
    expect(later.energy).to.be.lessThan(start.energy);
  });

  it("eating restores satiety", async () => {
    const { game, items, alice } = await withAlice();
    await time.increase(12 * 3600); // drop satiety
    await items.gameMint(alice.address, ITEM.TOMATO, 5);
    const before = await game.survivalPreview(alice.address);
    await game.connect(alice).eat(ITEM.TOMATO, 2); // +14*2
    const after = await game.survivalPreview(alice.address);
    expect(after.satiety).to.be.greaterThan(before.satiety);
  });

  it("resting restores energy to full", async () => {
    const { game, alice } = await withAlice();
    await game.connect(alice).forage(); // spend energy
    await game.connect(alice).rest();
    const s = await game.survivalPreview(alice.address);
    expect(s.energy).to.equal(100n);
  });

  it("warm clothing slows energy loss in winter", async () => {
    const { game, character, items, weather, alice, bob } = await deployFixture();
    await game.connect(alice).createCharacter("Warm", LOOK);
    await game.connect(bob).createCharacter("Cold", LOOK);

    await items.gameMint(alice.address, ITEM.WINTER_COAT, 1);
    await character.connect(alice).equip(Slot.BODY, ITEM.WINTER_COAT);

    await weather.forceWeather(Weather.WINTER, 1_000_000);
    await time.increase(6 * 3600);

    const warm = await game.survivalPreview(alice.address);
    const cold = await game.survivalPreview(bob.address);
    expect(warm.energy).to.be.greaterThan(cold.energy);
  });

  it("health drops while starving", async () => {
    const { game, character, alice } = await withAlice();
    const tokenId = await character.tokenOf(alice.address);
    // Fast-forward far enough that satiety hits 0 and health erodes.
    await time.increase(60 * 24 * 3600);
    const s = await game.survivalPreview(alice.address);
    expect(s.satiety).to.equal(0n);
    expect(s.health).to.be.lessThan(100n);
  });
});

describe("Access control", () => {
  it("blocks non-game callers from minting GOLD/items", async () => {
    const { gold, items, bob } = await loadFixture(deployFixture);
    await expect(gold.connect(bob).gameMint(bob.address, 1)).to.be.reverted;
    await expect(items.connect(bob).gameMint(bob.address, ITEM.WHEAT, 1)).to.be.reverted;
  });
});
