/**
 * Canonical game content for Hoodland: item registry, shop listings, buyback
 * prices, land parcels and the starter kit. Shared by the deploy script, the
 * re-seed script and the tests so ids and definitions never drift.
 *
 * Enum references (see contracts/libraries/GameTypes.sol):
 *   ItemCategory: NONE0 SEED1 FEED2 PRODUCE3 TOOL4 CLOTHING5 ANIMAL6
 *   ClothingSlot: NONE0 HEAD1 BODY2 LEGS3 FEET4 ACCESSORY5
 *   LandZone:     GARDEN0 PASTURE1 FOREST2
 */

const Category = { NONE: 0, SEED: 1, FEED: 2, PRODUCE: 3, TOOL: 4, CLOTHING: 5, ANIMAL: 6 };
const Slot = { NONE: 0, HEAD: 1, BODY: 2, LEGS: 3, FEET: 4, ACCESSORY: 5 };
const Zone = { GARDEN: 0, PASTURE: 1, FOREST: 2 };

// Well-known item ids referenced by the engine.
const ITEM = {
  // Seeds (100s)
  WHEAT_SEED: 101, CORN_SEED: 102, CARROT_SEED: 103, TOMATO_SEED: 104,
  // Produce & resources (200s)
  WHEAT: 201, CORN: 202, CARROT: 203, TOMATO: 204,
  EGG: 205, MILK: 206, WOOL: 207, BERRIES: 208, WOOD: 209,
  // Feed (300s)
  FEED: 301, PREMIUM_FEED: 302,
  // Animals (400s)
  CHICKEN: 401, COW: 402, SHEEP: 403,
  // Tools (500s)
  HOE: 501, WATERING_CAN: 502, AXE: 503,
  // Clothing (600s)
  STRAW_HAT: 601, WOOL_HAT: 602, SHIRT: 603, WINTER_COAT: 604,
  PANTS: 605, BOOTS: 606, SCARF: 607,
};

/**
 * Item definitions. Fields map 1:1 to GameTypes.ItemInfo:
 * { category, slot, growTime, yieldItemId, yieldAmount, nutrition, cooldown, warmth, name }
 */
const ITEMS = [
  // --- Seeds ---
  { id: ITEM.WHEAT_SEED, category: Category.SEED, growTime: 3600, yieldItemId: ITEM.WHEAT, yieldAmount: 5, name: "Benih Gandum" },
  { id: ITEM.CORN_SEED, category: Category.SEED, growTime: 7200, yieldItemId: ITEM.CORN, yieldAmount: 4, name: "Benih Jagung" },
  { id: ITEM.CARROT_SEED, category: Category.SEED, growTime: 5400, yieldItemId: ITEM.CARROT, yieldAmount: 6, name: "Benih Wortel" },
  { id: ITEM.TOMATO_SEED, category: Category.SEED, growTime: 9000, yieldItemId: ITEM.TOMATO, yieldAmount: 3, name: "Benih Tomat" },

  // --- Produce (edible) ---
  { id: ITEM.WHEAT, category: Category.PRODUCE, nutrition: 8, name: "Gandum" },
  { id: ITEM.CORN, category: Category.PRODUCE, nutrition: 12, name: "Jagung" },
  { id: ITEM.CARROT, category: Category.PRODUCE, nutrition: 10, name: "Wortel" },
  { id: ITEM.TOMATO, category: Category.PRODUCE, nutrition: 14, name: "Tomat" },
  { id: ITEM.EGG, category: Category.PRODUCE, nutrition: 10, name: "Telur" },
  { id: ITEM.MILK, category: Category.PRODUCE, nutrition: 12, name: "Susu" },
  { id: ITEM.BERRIES, category: Category.PRODUCE, nutrition: 6, name: "Beri Hutan" },
  // --- Resources (sellable, not edible) ---
  { id: ITEM.WOOL, category: Category.PRODUCE, nutrition: 0, name: "Wol" },
  { id: ITEM.WOOD, category: Category.PRODUCE, nutrition: 0, name: "Kayu" },

  // --- Feed ---
  { id: ITEM.FEED, category: Category.FEED, nutrition: 20, name: "Pakan Ternak" },
  { id: ITEM.PREMIUM_FEED, category: Category.FEED, nutrition: 40, name: "Pakan Premium" },

  // --- Animals ---
  { id: ITEM.CHICKEN, category: Category.ANIMAL, yieldItemId: ITEM.EGG, yieldAmount: 2, cooldown: 3600, name: "Ayam" },
  { id: ITEM.COW, category: Category.ANIMAL, yieldItemId: ITEM.MILK, yieldAmount: 3, cooldown: 7200, name: "Sapi" },
  { id: ITEM.SHEEP, category: Category.ANIMAL, yieldItemId: ITEM.WOOL, yieldAmount: 1, cooldown: 14400, name: "Domba" },

  // --- Tools ---
  { id: ITEM.HOE, category: Category.TOOL, name: "Cangkul" },
  { id: ITEM.WATERING_CAN, category: Category.TOOL, name: "Penyiram" },
  { id: ITEM.AXE, category: Category.TOOL, name: "Kapak" },

  // --- Clothing (slot + warmth) ---
  { id: ITEM.STRAW_HAT, category: Category.CLOTHING, slot: Slot.HEAD, warmth: 3, name: "Topi Jerami" },
  { id: ITEM.WOOL_HAT, category: Category.CLOTHING, slot: Slot.HEAD, warmth: 8, name: "Topi Wol" },
  { id: ITEM.SHIRT, category: Category.CLOTHING, slot: Slot.BODY, warmth: 4, name: "Kemeja" },
  { id: ITEM.WINTER_COAT, category: Category.CLOTHING, slot: Slot.BODY, warmth: 15, name: "Mantel Musim Dingin" },
  { id: ITEM.PANTS, category: Category.CLOTHING, slot: Slot.LEGS, warmth: 4, name: "Celana" },
  { id: ITEM.BOOTS, category: Category.CLOTHING, slot: Slot.FEET, warmth: 5, name: "Sepatu Bot" },
  { id: ITEM.SCARF, category: Category.CLOTHING, slot: Slot.ACCESSORY, warmth: 6, name: "Syal" },
];

// GOLD amounts are expressed in whole tokens here and scaled to 18 decimals below.
const G = 10n ** 18n;
const gold = (n) => BigInt(n) * G;

// Shop: item id => buy price (whole GOLD).
const SHOP_PRICES = {
  [ITEM.WHEAT_SEED]: 20, [ITEM.CORN_SEED]: 30, [ITEM.CARROT_SEED]: 25, [ITEM.TOMATO_SEED]: 35,
  [ITEM.FEED]: 15, [ITEM.PREMIUM_FEED]: 30,
  [ITEM.CHICKEN]: 150, [ITEM.COW]: 300, [ITEM.SHEEP]: 220,
  [ITEM.HOE]: 60, [ITEM.WATERING_CAN]: 50, [ITEM.AXE]: 90,
  [ITEM.STRAW_HAT]: 40, [ITEM.WOOL_HAT]: 120, [ITEM.SHIRT]: 60, [ITEM.WINTER_COAT]: 260,
  [ITEM.PANTS]: 60, [ITEM.BOOTS]: 80, [ITEM.SCARF]: 90,
};

// Buyback: produce id => sell price (whole GOLD).
const SELL_PRICES = {
  [ITEM.WHEAT]: 12, [ITEM.CORN]: 15, [ITEM.CARROT]: 10, [ITEM.TOMATO]: 18,
  [ITEM.EGG]: 8, [ITEM.MILK]: 20, [ITEM.WOOL]: 25, [ITEM.BERRIES]: 6, [ITEM.WOOD]: 5,
};

// Purchasable land parcels.
const LAND_LISTINGS = [
  { zone: Zone.GARDEN, capacity: 2, price: 300, label: "Petak Kebun (+2 plot)" },
  { zone: Zone.PASTURE, capacity: 2, price: 300, label: "Padang Ternak (+2 slot)" },
  { zone: Zone.FOREST, capacity: 2, price: 250, label: "Lahan Hutan (+2 hasil)" },
];

// Given to every new character on creation.
const STARTER_KIT = {
  gold: gold(500),
  items: [
    { id: ITEM.WHEAT_SEED, amount: 3 },
    { id: ITEM.FEED, amount: 2 },
    { id: ITEM.HOE, amount: 1 },
  ],
};

const FORAGE = { woodItemId: ITEM.WOOD, berryItemId: ITEM.BERRIES, berryAmount: 1 };

/** Turn a sparse ITEMS entry into the ordered ItemInfo tuple registerItem expects. */
function toItemInfoTuple(it) {
  return [
    it.category,
    it.slot || 0,
    it.growTime || 0,
    it.yieldItemId || 0,
    it.yieldAmount || 0,
    it.nutrition || 0,
    it.cooldown || 0,
    it.warmth || 0,
    it.name,
    true, // exists (contract forces this regardless)
  ];
}

/**
 * Register all content on a freshly deployed set of contracts.
 * @param {{items, marketplace, game}} c connected contract instances
 */
async function seedGame(c) {
  // 1) Item registry
  for (const it of ITEMS) {
    const tx = await c.items.registerItem(it.id, toItemInfoTuple(it));
    await tx.wait();
  }
  // 2) Shop listings
  for (const [id, price] of Object.entries(SHOP_PRICES)) {
    await (await c.marketplace.setItemListing(id, gold(price), true)).wait();
  }
  // 3) Produce buyback
  for (const [id, price] of Object.entries(SELL_PRICES)) {
    await (await c.marketplace.setSellPrice(id, gold(price))).wait();
  }
  // 4) Land parcels
  for (const l of LAND_LISTINGS) {
    await (await c.marketplace.addLandListing(l.zone, l.capacity, gold(l.price))).wait();
  }
  // 5) Engine content pointers
  await (await c.game.setForageItems(FORAGE.woodItemId, FORAGE.berryItemId, FORAGE.berryAmount)).wait();
  await (
    await c.game.setStarterKit(
      STARTER_KIT.gold,
      STARTER_KIT.items.map((i) => i.id),
      STARTER_KIT.items.map((i) => i.amount)
    )
  ).wait();
}

module.exports = {
  Category, Slot, Zone, ITEM, ITEMS,
  SHOP_PRICES, SELL_PRICES, LAND_LISTINGS, STARTER_KIT, FORAGE,
  gold, toItemInfoTuple, seedGame,
};
