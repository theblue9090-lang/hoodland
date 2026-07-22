import type { Abi, Address } from "viem";
import addresses from "./addresses.json";
import HoodGold from "./abis/HoodGold.json";
import HoodlandItems from "./abis/HoodlandItems.json";
import HoodlandCharacter from "./abis/HoodlandCharacter.json";
import HoodlandLand from "./abis/HoodlandLand.json";
import Weather from "./abis/Weather.json";
import Marketplace from "./abis/Marketplace.json";
import HoodlandGame from "./abis/HoodlandGame.json";

export const ABIS = {
  HoodGold: HoodGold as Abi,
  HoodlandItems: HoodlandItems as Abi,
  HoodlandCharacter: HoodlandCharacter as Abi,
  HoodlandLand: HoodlandLand as Abi,
  Weather: Weather as Abi,
  Marketplace: Marketplace as Abi,
  HoodlandGame: HoodlandGame as Abi,
} as const;

export type ContractName = keyof typeof ABIS;

const ZERO = "0x0000000000000000000000000000000000000000";
type AddressMap = Record<string, Record<string, string>>;

export interface ContractRef {
  address: Address;
  abi: Abi;
}

/** Resolve a deployed contract for the active chain, or undefined if not deployed there. */
export function contractFor(chainId: number | undefined, name: ContractName): ContractRef | undefined {
  if (chainId == null) return undefined;
  const map = (addresses as AddressMap)[String(chainId)];
  const addr = map?.[name];
  if (!addr || addr.toLowerCase() === ZERO) return undefined;
  return { address: addr as Address, abi: ABIS[name] };
}

/** True if the Hoodland contracts are known on this chain. */
export function isDeployedOn(chainId: number | undefined): boolean {
  return !!contractFor(chainId, "HoodlandGame");
}

export const KNOWN_CHAIN_IDS = Object.keys(addresses as AddressMap).map(Number);
