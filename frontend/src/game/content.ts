// Display metadata for the UI. Item ids match contracts/scripts/content.js exactly.

export enum Category {
  NONE = 0,
  SEED = 1,
  FEED = 2,
  PRODUCE = 3,
  TOOL = 4,
  CLOTHING = 5,
  ANIMAL = 6,
}

export enum Slot {
  NONE = 0,
  HEAD = 1,
  BODY = 2,
  LEGS = 3,
  FEET = 4,
  ACCESSORY = 5,
}

export enum Zone {
  GARDEN = 0,
  PASTURE = 1,
  FOREST = 2,
}

export enum WeatherKind {
  SUMMER = 0,
  WINTER = 1,
  HARVEST = 2,
  STORM = 3,
}

export interface ItemMeta {
  id: number;
  name: string;
  emoji: string;
  category: Category;
  slot?: Slot;
}

export const ITEM = {
  WHEAT_SEED: 101, CORN_SEED: 102, CARROT_SEED: 103, TOMATO_SEED: 104,
  WHEAT: 201, CORN: 202, CARROT: 203, TOMATO: 204,
  EGG: 205, MILK: 206, WOOL: 207, BERRIES: 208, WOOD: 209,
  FEED: 301, PREMIUM_FEED: 302,
  CHICKEN: 401, COW: 402, SHEEP: 403,
  HOE: 501, WATERING_CAN: 502, AXE: 503,
  STRAW_HAT: 601, WOOL_HAT: 602, SHIRT: 603, WINTER_COAT: 604,
  PANTS: 605, BOOTS: 606, SCARF: 607,
} as const;

export const ITEMS: ItemMeta[] = [
  { id: ITEM.WHEAT_SEED, name: "Benih Gandum", emoji: "🌾", category: Category.SEED },
  { id: ITEM.CORN_SEED, name: "Benih Jagung", emoji: "🌽", category: Category.SEED },
  { id: ITEM.CARROT_SEED, name: "Benih Wortel", emoji: "🥕", category: Category.SEED },
  { id: ITEM.TOMATO_SEED, name: "Benih Tomat", emoji: "🍅", category: Category.SEED },

  { id: ITEM.WHEAT, name: "Gandum", emoji: "🌾", category: Category.PRODUCE },
  { id: ITEM.CORN, name: "Jagung", emoji: "🌽", category: Category.PRODUCE },
  { id: ITEM.CARROT, name: "Wortel", emoji: "🥕", category: Category.PRODUCE },
  { id: ITEM.TOMATO, name: "Tomat", emoji: "🍅", category: Category.PRODUCE },
  { id: ITEM.EGG, name: "Telur", emoji: "🥚", category: Category.PRODUCE },
  { id: ITEM.MILK, name: "Susu", emoji: "🥛", category: Category.PRODUCE },
  { id: ITEM.BERRIES, name: "Beri Hutan", emoji: "🫐", category: Category.PRODUCE },
  { id: ITEM.WOOL, name: "Wol", emoji: "🧶", category: Category.PRODUCE },
  { id: ITEM.WOOD, name: "Kayu", emoji: "🪵", category: Category.PRODUCE },

  { id: ITEM.FEED, name: "Pakan Ternak", emoji: "🥣", category: Category.FEED },
  { id: ITEM.PREMIUM_FEED, name: "Pakan Premium", emoji: "🍱", category: Category.FEED },

  { id: ITEM.CHICKEN, name: "Ayam", emoji: "🐔", category: Category.ANIMAL },
  { id: ITEM.COW, name: "Sapi", emoji: "🐄", category: Category.ANIMAL },
  { id: ITEM.SHEEP, name: "Domba", emoji: "🐑", category: Category.ANIMAL },

  { id: ITEM.HOE, name: "Cangkul", emoji: "⛏️", category: Category.TOOL },
  { id: ITEM.WATERING_CAN, name: "Penyiram", emoji: "🚿", category: Category.TOOL },
  { id: ITEM.AXE, name: "Kapak", emoji: "🪓", category: Category.TOOL },

  { id: ITEM.STRAW_HAT, name: "Topi Jerami", emoji: "👒", category: Category.CLOTHING, slot: Slot.HEAD },
  { id: ITEM.WOOL_HAT, name: "Topi Wol", emoji: "🧢", category: Category.CLOTHING, slot: Slot.HEAD },
  { id: ITEM.SHIRT, name: "Kemeja", emoji: "👕", category: Category.CLOTHING, slot: Slot.BODY },
  { id: ITEM.WINTER_COAT, name: "Mantel Musim Dingin", emoji: "🧥", category: Category.CLOTHING, slot: Slot.BODY },
  { id: ITEM.PANTS, name: "Celana", emoji: "👖", category: Category.CLOTHING, slot: Slot.LEGS },
  { id: ITEM.BOOTS, name: "Sepatu Bot", emoji: "🥾", category: Category.CLOTHING, slot: Slot.FEET },
  { id: ITEM.SCARF, name: "Syal", emoji: "🧣", category: Category.CLOTHING, slot: Slot.ACCESSORY },
];

export const itemById = new Map<number, ItemMeta>(ITEMS.map((i) => [i.id, i]));

export function itemsByCategory(cat: Category): ItemMeta[] {
  return ITEMS.filter((i) => i.category === cat);
}

export const SEEDS = itemsByCategory(Category.SEED);
export const ANIMALS = itemsByCategory(Category.ANIMAL);
export const FEEDS = itemsByCategory(Category.FEED);
export const CLOTHING = itemsByCategory(Category.CLOTHING);
export const PRODUCE = itemsByCategory(Category.PRODUCE);

export const SLOT_LABELS: Record<number, string> = {
  [Slot.HEAD]: "Kepala",
  [Slot.BODY]: "Badan",
  [Slot.LEGS]: "Kaki",
  [Slot.FEET]: "Sepatu",
  [Slot.ACCESSORY]: "Aksesori",
};

export const ZONE_LABELS: Record<number, string> = {
  [Zone.GARDEN]: "Kebun",
  [Zone.PASTURE]: "Peternakan",
  [Zone.FOREST]: "Hutan",
};

export interface WeatherMeta {
  label: string;
  emoji: string;
  blurb: string;
  className: string;
}

export const WEATHER_META: Record<number, WeatherMeta> = {
  [WeatherKind.SUMMER]: {
    label: "Musim Panas",
    emoji: "☀️",
    blurb: "Tanaman tumbuh cepat, tapi energi terkuras lebih banyak.",
    className: "w-summer",
  },
  [WeatherKind.WINTER]: {
    label: "Musim Dingin",
    emoji: "❄️",
    blurb: "Pertumbuhan melambat & dingin menguras energi. Pakai pakaian hangat!",
    className: "w-winter",
  },
  [WeatherKind.HARVEST]: {
    label: "Musim Panen",
    emoji: "🍂",
    blurb: "Hasil panen melimpah — waktunya memetik!",
    className: "w-harvest",
  },
  [WeatherKind.STORM]: {
    label: "Badai",
    emoji: "⛈️",
    blurb: "Hutan ditutup dan hasil menurun. Berlindunglah.",
    className: "w-storm",
  },
};

// Appearance option counts, matched to a small cosmetic palette in the UI.
export const APPEARANCE_FIELDS: { key: keyof AppearanceValues; label: string; count: number }[] = [
  { key: "body", label: "Tubuh", count: 4 },
  { key: "skin", label: "Warna Kulit", count: 6 },
  { key: "hair", label: "Rambut", count: 8 },
  { key: "hairColor", label: "Warna Rambut", count: 8 },
  { key: "eyes", label: "Mata", count: 6 },
  { key: "face", label: "Ekspresi", count: 6 },
];

export interface AppearanceValues {
  body: number;
  skin: number;
  hair: number;
  hairColor: number;
  eyes: number;
  face: number;
}

export const SKIN_TONES = ["#f7d3a8", "#eab38a", "#c68642", "#8d5524", "#5c3a21", "#3d2817"];
export const HAIR_COLORS = ["#1c1c1c", "#3b2417", "#6a4e23", "#b5651d", "#d4a017", "#e8e8e8", "#a83232", "#4a6fa5"];
export const FACES = ["🙂", "😀", "😌", "😎", "😊", "🤠"];
