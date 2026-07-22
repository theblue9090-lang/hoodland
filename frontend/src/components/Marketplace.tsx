import { useState } from "react";
import { useItemListing, useSellPrice, useLandListing, useItemBalance, useContractRef, useAction } from "../game/hooks";
import { Category, itemsByCategory, itemById, ZONE_LABELS, ITEM } from "../game/content";
import { formatGold, num, ErrorBanner } from "./ui";

const BUY_SECTIONS: { cat: Category; title: string }[] = [
  { cat: Category.SEED, title: "🌱 Benih Tanaman" },
  { cat: Category.FEED, title: "🥣 Pakan Ternak" },
  { cat: Category.ANIMAL, title: "🐄 Hewan Ternak" },
  { cat: Category.TOOL, title: "⛏️ Alat Berkebun" },
  { cat: Category.CLOTHING, title: "👕 Pakaian" },
];

const LAND_IDS = [1, 2, 3];
const SELLABLE = [ITEM.WHEAT, ITEM.CORN, ITEM.CARROT, ITEM.TOMATO, ITEM.EGG, ITEM.MILK, ITEM.WOOL, ITEM.BERRIES, ITEM.WOOD];

export function Marketplace() {
  const [tab, setTab] = useState<"buy" | "land" | "sell">("buy");
  return (
    <div>
      <div className="tabs">
        <button className={`tab ${tab === "buy" ? "active" : ""}`} onClick={() => setTab("buy")}>
          🛒 Beli Barang
        </button>
        <button className={`tab ${tab === "land" ? "active" : ""}`} onClick={() => setTab("land")}>
          🗺️ Beli Land
        </button>
        <button className={`tab ${tab === "sell" ? "active" : ""}`} onClick={() => setTab("sell")}>
          💰 Jual Hasil
        </button>
      </div>

      {tab === "buy" &&
        BUY_SECTIONS.map((s) => (
          <div key={s.cat}>
            <div className="section-title">{s.title}</div>
            <div className="grid cols-4">
              {itemsByCategory(s.cat).map((it) => (
                <ShopItem key={it.id} id={it.id} />
              ))}
            </div>
          </div>
        ))}

      {tab === "land" && (
        <>
          <div className="section-title">🗺️ Land</div>
          <p className="hint">Perluas homestead-mu: Kebun menambah petak, Peternakan menambah kapasitas ternak, Hutan menambah hasil jelajah.</p>
          <div className="grid cols-3">
            {LAND_IDS.map((id) => (
              <LandCard key={id} listingId={id} />
            ))}
          </div>
        </>
      )}

      {tab === "sell" && (
        <>
          <div className="section-title">💰 Jual Hasil Panen</div>
          <p className="hint">Tukar hasil panen & sumber daya menjadi GOLD.</p>
          <div className="grid cols-4">
            {SELLABLE.map((id) => (
              <SellItem key={id} id={id} />
            ))}
          </div>
        </>
      )}
    </div>
  );
}

function ShopItem({ id }: { id: number }) {
  const listing = useItemListing(id);
  const market = useContractRef("Marketplace");
  const action = useAction();
  const [qty, setQty] = useState(1);
  const meta = itemById.get(id)!;
  // itemListings is a struct-mapping getter -> positional array: [price, active, exists]
  const l = listing.data as readonly unknown[] | undefined;
  const price = l?.[0] as bigint | undefined;
  const active = Boolean(l?.[1]);
  const total = price != null ? price * BigInt(Math.max(1, qty)) : 0n;

  return (
    <div className="tile">
      <div className="row">
        <span className="emoji">{meta.emoji}</span>
        <span className="price">🪙 {formatGold(price)}</span>
      </div>
      <div className="name">{meta.name}</div>
      <div className="row">
        <input className="qty" type="number" min={1} value={qty} onChange={(e) => setQty(Math.max(1, Number(e.target.value)))} />
        <span className="hint">= {formatGold(total)}</span>
      </div>
      <button
        className="btn small primary"
        disabled={!active || action.pending || !market}
        onClick={() => market && action.run({ address: market.address, abi: market.abi, functionName: "buyItem", args: [BigInt(id), BigInt(qty)] }, "buy")}
      >
        {action.pending ? "…" : "Beli"}
      </button>
      <ErrorBanner message={action.error} onClose={action.clearError} />
    </div>
  );
}

function LandCard({ listingId }: { listingId: number }) {
  const listing = useLandListing(listingId);
  const market = useContractRef("Marketplace");
  const action = useAction();
  // landListings is a struct-mapping getter -> positional array: [zone, capacity, price, active, exists]
  const l = listing.data as readonly unknown[] | undefined;
  if (!l || !l[4]) return null; // exists
  const zone = num(l[0]);
  const capacity = num(l[1]);
  const price = l[2] as bigint;
  const active = Boolean(l[3]);

  return (
    <div className="tile">
      <span className="emoji">🗺️</span>
      <div className="name">{ZONE_LABELS[zone]}</div>
      <div className="hint">+{capacity} kapasitas</div>
      <div className="price">🪙 {formatGold(price)}</div>
      <button
        className="btn small primary"
        disabled={action.pending || !market || !active}
        onClick={() => market && action.run({ address: market.address, abi: market.abi, functionName: "buyLand", args: [BigInt(listingId)] }, "buyLand")}
      >
        Beli Land
      </button>
      <ErrorBanner message={action.error} onClose={action.clearError} />
    </div>
  );
}

function SellItem({ id }: { id: number }) {
  const price = useSellPrice(id);
  const bal = useItemBalance(id);
  const market = useContractRef("Marketplace");
  const action = useAction();
  const [qty, setQty] = useState(1);
  const meta = itemById.get(id)!;
  const owned = num(bal.data);
  const unit = price.data as bigint | undefined;

  return (
    <div className="tile">
      <div className="row">
        <span className="emoji">{meta.emoji}</span>
        <span className="price">🪙 {formatGold(unit)}</span>
      </div>
      <div className="name">{meta.name}</div>
      <div className="hint">punya {owned}</div>
      <div className="row">
        <input
          className="qty"
          type="number"
          min={1}
          max={owned || 1}
          value={qty}
          onChange={(e) => setQty(Math.max(1, Number(e.target.value)))}
        />
        <button
          className="btn small"
          disabled={owned === 0 || qty > owned || action.pending || !market}
          onClick={() => market && action.run({ address: market.address, abi: market.abi, functionName: "sellProduce", args: [BigInt(id), BigInt(qty)] }, "sell")}
        >
          Jual
        </button>
      </div>
      <ErrorBanner message={action.error} onClose={action.clearError} />
    </div>
  );
}
