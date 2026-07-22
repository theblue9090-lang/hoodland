import { useAccount } from "wagmi";
import { useGoldBalance, useGardenCapacity, usePastureCapacity, useItemBalance, useRead, useSurvival } from "../game/hooks";
import { Category, itemsByCategory, Zone } from "../game/content";
import { formatGold, num, StatBar } from "./ui";

const INVENTORY_SECTIONS: { cat: Category; title: string }[] = [
  { cat: Category.PRODUCE, title: "📦 Hasil & Sumber Daya" },
  { cat: Category.SEED, title: "🌱 Benih" },
  { cat: Category.FEED, title: "🥣 Pakan" },
  { cat: Category.ANIMAL, title: "🐄 Ternak" },
  { cat: Category.TOOL, title: "⛏️ Alat" },
  { cat: Category.CLOTHING, title: "👕 Pakaian" },
];

export function Dashboard() {
  const gold = useGoldBalance();
  const gardenCap = num(useGardenCapacity().data);
  const pastureCap = num(usePastureCapacity().data);
  const survival = useSurvival();
  const s = survival.data as any;
  const { address } = useAccount();
  const forest = useRead("HoodlandLand", "zoneUnits", [address, Zone.FOREST], !!address);

  return (
    <div>
      <div className="grid cols-4">
        <div className="card" style={{ textAlign: "center" }}>
          <div className="hint">Saldo</div>
          <div style={{ fontSize: 26, fontWeight: 800, color: "var(--gold)" }}>🪙 {formatGold(gold.data)}</div>
          <div className="hint">GOLD</div>
        </div>
        <div className="card" style={{ textAlign: "center" }}>
          <div className="hint">Kebun</div>
          <div style={{ fontSize: 26, fontWeight: 800 }}>🌻 {gardenCap}</div>
          <div className="hint">petak</div>
        </div>
        <div className="card" style={{ textAlign: "center" }}>
          <div className="hint">Peternakan</div>
          <div style={{ fontSize: 26, fontWeight: 800 }}>🐄 {pastureCap}</div>
          <div className="hint">kapasitas</div>
        </div>
        <div className="card" style={{ textAlign: "center" }}>
          <div className="hint">Hutan</div>
          <div style={{ fontSize: 26, fontWeight: 800 }}>🌲 +{num(forest.data)}</div>
          <div className="hint">bonus hasil</div>
        </div>
      </div>

      <div className="card" style={{ marginTop: 14 }}>
        <h3>Kondisi Karakter</h3>
        <StatBar label="Kesehatan" emoji="❤️" kind="health" value={num(s?.health)} />
        <StatBar label="Kenyang" emoji="🍗" kind="satiety" value={num(s?.satiety)} />
        <StatBar label="Energi" emoji="⚡" kind="energy" value={num(s?.energy)} />
      </div>

      {INVENTORY_SECTIONS.map((sec) => (
        <div key={sec.cat}>
          <div className="section-title">{sec.title}</div>
          <div className="grid cols-4">
            {itemsByCategory(sec.cat).map((it) => (
              <InvItem key={it.id} id={it.id} emoji={it.emoji} name={it.name} />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

function InvItem({ id, emoji, name }: { id: number; emoji: string; name: string }) {
  const bal = useItemBalance(id);
  const owned = num(bal.data);
  return (
    <div className="tile" style={{ opacity: owned === 0 ? 0.4 : 1 }}>
      <div className="row">
        <span className="emoji">{emoji}</span>
        <span className="badge">{owned}</span>
      </div>
      <div className="name">{name}</div>
    </div>
  );
}
