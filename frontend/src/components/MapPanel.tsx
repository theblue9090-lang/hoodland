import { useState } from "react";
import {
  useSurvival,
  useGardenCapacity,
  usePastureCapacity,
  usePlot,
  useHerd,
  useItemBalance,
  useForageReadyAt,
  useWeatherEffects,
  useContractRef,
  useAction,
} from "../game/hooks";
import { SEEDS, ANIMALS, FEEDS, ITEM, itemById } from "../game/content";
import { StatBar, ErrorBanner, num, formatDuration } from "./ui";

const MAX_PLOTS = 12; // hard render cap so hook count stays stable
const EDIBLE = [ITEM.WHEAT, ITEM.CORN, ITEM.CARROT, ITEM.TOMATO, ITEM.EGG, ITEM.MILK, ITEM.BERRIES];

type Place = "house" | "garden" | "farm" | "forest";
const PLACES: { key: Place; label: string; emoji: string }[] = [
  { key: "house", label: "Rumah", emoji: "🏠" },
  { key: "garden", label: "Kebun", emoji: "🌻" },
  { key: "farm", label: "Peternakan", emoji: "🐄" },
  { key: "forest", label: "Hutan", emoji: "🌲" },
];

export function MapPanel() {
  const [place, setPlace] = useState<Place>("house");
  return (
    <div>
      <div className="tabs">
        {PLACES.map((p) => (
          <button key={p.key} className={`tab ${place === p.key ? "active" : ""}`} onClick={() => setPlace(p.key)}>
            {p.emoji} {p.label}
          </button>
        ))}
      </div>
      {place === "house" && <House />}
      {place === "garden" && <Garden />}
      {place === "farm" && <Farm />}
      {place === "forest" && <Forest />}
    </div>
  );
}

/* ------------------------------------------------------------------ House */

function House() {
  const survival = useSurvival();
  const game = useContractRef("HoodlandGame");
  const action = useAction();
  const s = survival.data as any;

  return (
    <div className="grid cols-2">
      <div className="card">
        <h2>🏠 Rumah</h2>
        <p className="hint">Istirahat untuk memulihkan energi. Makan hasil panen agar tetap kenyang & sehat.</p>
        <StatBar label="Kesehatan" emoji="❤️" kind="health" value={num(s?.health)} />
        <StatBar label="Kenyang" emoji="🍗" kind="satiety" value={num(s?.satiety)} />
        <StatBar label="Energi" emoji="⚡" kind="energy" value={num(s?.energy)} />
        <ErrorBanner message={action.error} onClose={action.clearError} />
        <button
          className="btn primary"
          disabled={action.pending || !game}
          onClick={() => game && action.run({ address: game.address, abi: game.abi, functionName: "rest", args: [] }, "rest")}
        >
          😴 Tidur (isi energi penuh)
        </button>
      </div>

      <div className="card">
        <h3>🍽️ Makan</h3>
        <p className="hint">Konsumsi makanan untuk menambah rasa kenyang.</p>
        <div className="grid cols-3">
          {EDIBLE.map((id) => (
            <EatRow key={id} id={id} />
          ))}
        </div>
      </div>
    </div>
  );
}

function EatRow({ id }: { id: number }) {
  const bal = useItemBalance(id);
  const game = useContractRef("HoodlandGame");
  const action = useAction();
  const meta = itemById.get(id)!;
  const owned = num(bal.data);
  return (
    <div className="tile">
      <div className="row">
        <span className="emoji">{meta.emoji}</span>
        <span className="badge">{owned}</span>
      </div>
      <div className="name">{meta.name}</div>
      <button
        className="btn small"
        disabled={owned === 0 || action.pending || !game}
        onClick={() => game && action.run({ address: game.address, abi: game.abi, functionName: "eat", args: [BigInt(id), 1n] }, "eat")}
      >
        Makan 1
      </button>
    </div>
  );
}

/* ----------------------------------------------------------------- Garden */

function Garden() {
  const capacity = num(useGardenCapacity().data);
  const seeds = SEEDS.map((meta) => ({ meta, owned: num(useItemBalance(meta.id).data) }));

  return (
    <div className="card">
      <h2>🌻 Kebun</h2>
      <p className="hint">
        Tanam benih di petak kosong, tunggu tumbuh (dipercepat/diperlambat cuaca), lalu panen. Kapasitas: {capacity} petak
        (beli Land di Pasar untuk menambah).
      </p>
      <div className="grid cols-4">
        {Array.from({ length: MAX_PLOTS }).map((_, i) => (
          <PlotSlot key={i} index={i} locked={i >= capacity} seeds={seeds} />
        ))}
      </div>
    </div>
  );
}

function PlotSlot({
  index,
  locked,
  seeds,
}: {
  index: number;
  locked: boolean;
  seeds: { meta: { id: number; name: string; emoji: string }; owned: number }[];
}) {
  const plot = usePlot(index);
  const game = useContractRef("HoodlandGame");
  const action = useAction();
  const [seed, setSeed] = useState<number>(seeds[0]?.meta.id ?? ITEM.WHEAT_SEED);

  if (locked) {
    return (
      <div className="plot" style={{ opacity: 0.4 }}>
        <div className="pemoji">🔒</div>
        <div className="hint">terkunci</div>
      </div>
    );
  }

  // plotOf is a multi-return view -> viem returns a positional array:
  // [seedItemId, plantedAt, ready, secondsLeft]
  const p = plot.data as readonly unknown[] | undefined;
  const seedId = num(p?.[0]);

  if (seedId > 0) {
    const cropMeta = itemById.get(seedId);
    const ready = Boolean(p?.[2]);
    const left = num(p?.[3]);
    return (
      <div className={`plot ${ready ? "grown" : ""}`}>
        <div className="pemoji">{ready ? cropMeta?.emoji ?? "🌾" : "🌱"}</div>
        <div className="hint">{ready ? "siap panen" : `~${formatDuration(left)}`}</div>
        <button
          className="btn small primary"
          disabled={!ready || action.pending || !game}
          onClick={() => game && action.run({ address: game.address, abi: game.abi, functionName: "harvest", args: [BigInt(index)] }, "harvest")}
        >
          Panen
        </button>
      </div>
    );
  }

  const chosen = seeds.find((s) => s.meta.id === seed);
  return (
    <div className="plot">
      <div className="pemoji">🟫</div>
      <select className="qty" style={{ width: "100%" }} value={seed} onChange={(e) => setSeed(Number(e.target.value))}>
        {seeds.map((s) => (
          <option key={s.meta.id} value={s.meta.id}>
            {s.meta.emoji} {s.meta.name} ({s.owned})
          </option>
        ))}
      </select>
      <button
        className="btn small"
        disabled={!chosen || chosen.owned === 0 || action.pending || !game}
        onClick={() => game && action.run({ address: game.address, abi: game.abi, functionName: "plant", args: [BigInt(index), BigInt(seed)] }, "plant")}
      >
        Tanam
      </button>
    </div>
  );
}

/* ------------------------------------------------------------------- Farm */

function Farm() {
  const capacity = num(usePastureCapacity().data);
  return (
    <div className="card">
      <h2>🐄 Peternakan</h2>
      <p className="hint">
        Beri makan ternak lalu kumpulkan hasilnya (telur, susu, wol). Kapasitas ternak produktif: {capacity} (kelebihan
        ternak menurunkan hasil per ekor).
      </p>
      <div className="grid cols-3">
        {ANIMALS.map((a) => (
          <AnimalCard key={a.id} animalId={a.id} />
        ))}
      </div>
    </div>
  );
}

function AnimalCard({ animalId }: { animalId: number }) {
  const herd = useHerd(animalId);
  const game = useContractRef("HoodlandGame");
  const action = useAction();
  const [feedId, setFeedId] = useState<number>(ITEM.FEED);
  const feedBalances = FEEDS.map((f) => ({ meta: f, owned: num(useItemBalance(f.id).data) }));
  const meta = itemById.get(animalId)!;
  // herdOf is a multi-return view -> positional array:
  // [count, lastFed, lastCollected, fed, collectReady]
  const h = herd.data as readonly unknown[] | undefined;
  const count = num(h?.[0]);
  const fed = Boolean(h?.[3]);
  const collectReady = Boolean(h?.[4]);

  return (
    <div className="tile">
      <div className="row">
        <span className="emoji">{meta.emoji}</span>
        <span className="badge">{count} ekor</span>
      </div>
      <div className="name">{meta.name}</div>
      <div className="hint">
        {fed ? "✅ sudah diberi makan" : "⚠️ belum diberi makan"} · {collectReady ? "hasil siap" : "menunggu"}
      </div>

      <select className="qty" style={{ width: "100%" }} value={feedId} onChange={(e) => setFeedId(Number(e.target.value))}>
        {feedBalances.map((f) => (
          <option key={f.meta.id} value={f.meta.id}>
            {f.meta.emoji} {f.meta.name} ({f.owned})
          </option>
        ))}
      </select>
      <div className="row">
        <button
          className="btn small"
          disabled={count === 0 || action.pending || !game}
          onClick={() => game && action.run({ address: game.address, abi: game.abi, functionName: "feed", args: [BigInt(animalId), BigInt(feedId), 1n] }, "feed")}
        >
          Beri makan
        </button>
        <button
          className="btn small primary"
          disabled={!collectReady || action.pending || !game}
          onClick={() => game && action.run({ address: game.address, abi: game.abi, functionName: "collect", args: [BigInt(animalId)] }, "collect")}
        >
          Kumpulkan
        </button>
      </div>
    </div>
  );
}

/* ----------------------------------------------------------------- Forest */

function Forest() {
  const readyAt = num(useForageReadyAt().data);
  const effects = useWeatherEffects();
  const game = useContractRef("HoodlandGame");
  const action = useAction();
  const wood = num(useItemBalance(ITEM.WOOD).data);
  const berries = num(useItemBalance(ITEM.BERRIES).data);
  const open = (effects.data as any)?.forageOpen ?? true;

  const now = Math.floor(Date.now() / 1000);
  const wait = Math.max(0, readyAt - now);
  const canForage = open && wait <= 0;

  return (
    <div className="grid cols-2">
      <div className="card">
        <h2>🌲 Hutan</h2>
        <p className="hint">Menjelajah hutan untuk mengumpulkan 🪵 kayu & 🫐 beri. Tutup saat badai. Ada jeda antar penjelajahan.</p>
        {!open && <div className="banner info">⛈️ Hutan ditutup karena badai. Kembalilah setelah cuaca membaik.</div>}
        {open && wait > 0 && <div className="banner info">⏳ Bisa menjelajah lagi dalam {formatDuration(wait)}.</div>}
        <ErrorBanner message={action.error} onClose={action.clearError} />
        <button
          className="btn primary"
          disabled={!canForage || action.pending || !game}
          onClick={() => game && action.run({ address: game.address, abi: game.abi, functionName: "forage", args: [] }, "forage")}
        >
          🥾 Menjelajah
        </button>
      </div>
      <div className="card">
        <h3>Hasil Hutan</h3>
        <div className="grid cols-2">
          <div className="tile">
            <span className="emoji">🪵</span>
            <div className="name">Kayu</div>
            <span className="badge">{wood}</span>
          </div>
          <div className="tile">
            <span className="emoji">🫐</span>
            <div className="name">Beri</div>
            <span className="badge">{berries}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
