import { useState } from "react";
import { useAccount, useChainId } from "wagmi";
import { isDeployedOn } from "./contracts";
import { useHasCharacter } from "./game/hooks";
import { Header } from "./components/Header";
import { WeatherBar } from "./components/WeatherBar";
import { CharacterPanel } from "./components/CharacterPanel";
import { MapPanel } from "./components/MapPanel";
import { Marketplace } from "./components/Marketplace";
import { Dashboard } from "./components/Dashboard";

type Tab = "character" | "map" | "market" | "dashboard";
const TABS: { key: Tab; label: string }[] = [
  { key: "character", label: "🧑‍🌾 Karakter" },
  { key: "map", label: "🗺️ Peta" },
  { key: "market", label: "🛒 Pasar" },
  { key: "dashboard", label: "📊 Dashboard" },
];

export default function App() {
  const { isConnected } = useAccount();
  const chainId = useChainId();
  const deployed = isDeployedOn(chainId);
  const has = useHasCharacter();
  const [tab, setTab] = useState<Tab>("character");

  return (
    <div className="app">
      <Header />

      {!isConnected ? (
        <div className="center-screen">
          <div style={{ fontSize: 64 }}>🌱</div>
          <h1 style={{ margin: 0 }}>Selamat datang di Hoodland</h1>
          <p className="muted" style={{ maxWidth: 460 }}>
            Game survival onchain di jaringan Robinhood Chain. Kelola karakter, kebun, ternak, dan bertahan
            menghadapi pergantian cuaca. Hubungkan dompet untuk mulai.
          </p>
        </div>
      ) : !deployed ? (
        <div className="center-screen">
          <div style={{ fontSize: 56 }}>🌐</div>
          <h2 style={{ margin: 0 }}>Jaringan belum didukung</h2>
          <p className="muted" style={{ maxWidth: 460 }}>
            Kontrak Hoodland belum terdeteksi di jaringan ini. Beralihlah ke Robinhood Chain (atau testnet) lewat
            tombol di header, lalu muat ulang.
          </p>
        </div>
      ) : has.isLoading ? (
        <div className="card" style={{ marginTop: 16 }}>Memuat data pemain…</div>
      ) : !has.data ? (
        <>
          <WeatherBar />
          <div className="banner info">👋 Mulai petualanganmu — buat karakter terlebih dahulu.</div>
          <CharacterPanel />
        </>
      ) : (
        <>
          <WeatherBar />
          <div className="tabs">
            {TABS.map((t) => (
              <button key={t.key} className={`tab ${tab === t.key ? "active" : ""}`} onClick={() => setTab(t.key)}>
                {t.label}
              </button>
            ))}
          </div>
          {tab === "character" && <CharacterPanel />}
          {tab === "map" && <MapPanel />}
          {tab === "market" && <Marketplace />}
          {tab === "dashboard" && <Dashboard />}
        </>
      )}

      <footer style={{ textAlign: "center", padding: "24px 0", color: "var(--muted)", fontSize: 13 }}>
        Hoodland · dibangun di{" "}
        <a href="https://robinhoodchain.blockscout.com" target="_blank" rel="noreferrer">
          Robinhood Chain
        </a>{" "}
        · Arbitrum Orbit L2
      </footer>
    </div>
  );
}
