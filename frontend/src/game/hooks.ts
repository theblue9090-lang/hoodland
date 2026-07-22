import { useCallback, useState } from "react";
import { useAccount, useChainId, useReadContract } from "wagmi";
import { writeContract, waitForTransactionReceipt } from "@wagmi/core";
import { useQueryClient } from "@tanstack/react-query";
import type { Abi } from "viem";
import { config } from "../wagmi";
import { contractFor, type ContractName } from "../contracts";

export function useContractRef(name: ContractName) {
  const chainId = useChainId();
  return contractFor(chainId, name);
}

/** Generic single read against a Hoodland contract. */
export function useRead(name: ContractName, functionName: string, args: unknown[] = [], enabled = true) {
  const chainId = useChainId();
  const ref = contractFor(chainId, name);
  return useReadContract({
    address: ref?.address,
    abi: ref?.abi as Abi,
    functionName,
    args: args as never,
    query: { enabled: enabled && !!ref },
  });
}

export function useHasCharacter() {
  const { address } = useAccount();
  return useRead("HoodlandCharacter", "hasCharacter", [address], !!address);
}

export function useCharacterToken() {
  const { address } = useAccount();
  return useRead("HoodlandCharacter", "tokenOf", [address], !!address);
}

export function useAppearance(tokenId?: bigint) {
  return useRead("HoodlandCharacter", "appearanceOf", [tokenId], tokenId != null && tokenId > 0n);
}

export function useCharacterName(tokenId?: bigint) {
  return useRead("HoodlandCharacter", "nameOf", [tokenId], tokenId != null && tokenId > 0n);
}

export function useSurvival() {
  const { address } = useAccount();
  return useRead("HoodlandGame", "survivalPreview", [address], !!address);
}

export function useWeatherNow() {
  return useRead("Weather", "currentWeather", []);
}

export function useWeatherEffects() {
  return useRead("Weather", "currentEffects", []);
}

export function useSecondsUntilWeatherChange() {
  return useRead("Weather", "secondsUntilChange", []);
}

export function useGoldBalance() {
  const { address } = useAccount();
  return useRead("HoodGold", "balanceOf", [address], !!address);
}

export function useItemBalance(id: number) {
  const { address } = useAccount();
  return useRead("HoodlandItems", "balanceOf", [address, BigInt(id)], !!address);
}

export function useEquipped(tokenId: bigint | undefined, slot: number) {
  return useRead("HoodlandCharacter", "equippedItem", [tokenId, slot], tokenId != null && tokenId > 0n);
}

export function useGardenCapacity() {
  const { address } = useAccount();
  return useRead("HoodlandGame", "gardenCapacity", [address], !!address);
}

export function usePastureCapacity() {
  const { address } = useAccount();
  return useRead("HoodlandGame", "pastureCapacity", [address], !!address);
}

export function usePlot(plotIndex: number) {
  const { address } = useAccount();
  return useRead("HoodlandGame", "plotOf", [address, BigInt(plotIndex)], !!address);
}

export function useHerd(animalItemId: number) {
  const { address } = useAccount();
  return useRead("HoodlandGame", "herdOf", [address, BigInt(animalItemId)], !!address);
}

export function useForageReadyAt() {
  const { address } = useAccount();
  return useRead("HoodlandGame", "forageReadyAt", [address], !!address);
}

export function useItemListing(itemId: number) {
  return useRead("Marketplace", "itemListings", [BigInt(itemId)]);
}

export function useSellPrice(itemId: number) {
  return useRead("Marketplace", "sellPrice", [BigInt(itemId)]);
}

export function useLandListingCount() {
  return useRead("Marketplace", "landListingCount", []);
}

export function useLandListing(listingId: number) {
  return useRead("Marketplace", "landListings", [BigInt(listingId)], listingId > 0);
}

// ---------------------------------------------------------------------------
// Writes
// ---------------------------------------------------------------------------

function prettyError(e: unknown): string {
  const err = e as { shortMessage?: string; message?: string; cause?: { shortMessage?: string } };
  const raw = err?.cause?.shortMessage || err?.shortMessage || err?.message || "Transaksi gagal";
  // Surface the Solidity custom-error name when present.
  const match = /(?:reverted with (?:custom error|the following reason:)\s*'?)([A-Za-z0-9_ ]+)/.exec(raw);
  if (match) return match[1].replace(/\(\)$/, "").trim();
  if (raw.toLowerCase().includes("user rejected")) return "Dibatalkan oleh pengguna";
  return raw.length > 140 ? raw.slice(0, 140) + "…" : raw;
}

export interface ActionState {
  run: (req: unknown, label?: string) => Promise<void>;
  pending: boolean;
  error: string | null;
  label: string | null;
  clearError: () => void;
}

export function useAction(): ActionState {
  const qc = useQueryClient();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [label, setLabel] = useState<string | null>(null);

  const run = useCallback(
    async (req: unknown, actionLabel?: string) => {
      setError(null);
      setPending(true);
      setLabel(actionLabel ?? null);
      try {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const hash = await writeContract(config, req as any);
        await waitForTransactionReceipt(config, { hash });
        await qc.invalidateQueries();
      } catch (e) {
        setError(prettyError(e));
        throw e;
      } finally {
        setPending(false);
        setLabel(null);
      }
    },
    [qc]
  );

  return { run, pending, error, label, clearError: () => setError(null) };
}
