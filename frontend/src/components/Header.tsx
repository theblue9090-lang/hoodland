import { useAccount, useConnect, useDisconnect, useChainId, useSwitchChain } from "wagmi";
import { useGoldBalance } from "../game/hooks";
import { isDeployedOn } from "../contracts";
import { formatGold } from "./ui";
import { robinhood, robinhoodTestnet } from "../wagmi";

const CHAIN_NAMES: Record<number, string> = {
  4663: "Robinhood Chain",
  46630: "Robinhood Testnet",
  31337: "Localhost",
};

function short(addr?: string) {
  return addr ? `${addr.slice(0, 6)}…${addr.slice(-4)}` : "";
}

export function Header() {
  const { address, isConnected } = useAccount();
  const { connect, connectors, isPending } = useConnect();
  const { disconnect } = useDisconnect();
  const chainId = useChainId();
  const { switchChain } = useSwitchChain();
  const gold = useGoldBalance();

  const injected = connectors[0];
  const deployed = isDeployedOn(chainId);

  return (
    <header className="header">
      <div className="brand">
        <span className="logo">🌱</span>
        <div>
          Hoodland
          <small>Survival onchain · Robinhood Chain</small>
        </div>
      </div>
      <div className="spacer" />

      {isConnected && deployed && (
        <span className="pill gold">🪙 {formatGold(gold.data)} GOLD</span>
      )}

      {isConnected && (
        <span className={`pill ${deployed ? "" : "warn"}`}>
          🌐 {CHAIN_NAMES[chainId] ?? `Chain ${chainId}`}
        </span>
      )}

      {!isConnected ? (
        <button className="btn primary" disabled={isPending || !injected} onClick={() => injected && connect({ connector: injected })}>
          {isPending ? "Menghubungkan…" : "Hubungkan Dompet"}
        </button>
      ) : (
        <>
          {!deployed && (
            <>
              <button className="btn small" onClick={() => switchChain({ chainId: robinhoodTestnet.id })}>
                Testnet
              </button>
              <button className="btn small" onClick={() => switchChain({ chainId: robinhood.id })}>
                Mainnet
              </button>
            </>
          )}
          <span className="pill">👛 {short(address)}</span>
          <button className="btn ghost small" onClick={() => disconnect()}>
            Keluar
          </button>
        </>
      )}
    </header>
  );
}
