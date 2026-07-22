/**
 * Exports contract ABIs (and a placeholder address map) to the frontend without
 * deploying. Lets the UI build/type-check before any on-chain deployment.
 *
 *   npx hardhat run scripts/export-abis.js
 */
const hre = require("hardhat");
const fs = require("fs");
const path = require("path");

const NAMES = [
  "HoodGold", "HoodlandItems", "HoodlandCharacter",
  "HoodlandLand", "Weather", "Marketplace", "HoodlandGame",
];

const ZERO = "0x0000000000000000000000000000000000000000";

async function main() {
  await hre.run("compile");
  const feDir = path.join(__dirname, "..", "..", "frontend", "src", "contracts");
  fs.mkdirSync(path.join(feDir, "abis"), { recursive: true });

  for (const name of NAMES) {
    const art = await hre.artifacts.readArtifact(name);
    fs.writeFileSync(path.join(feDir, "abis", `${name}.json`), JSON.stringify(art.abi, null, 2));
  }

  const addrPath = path.join(feDir, "addresses.json");
  if (!fs.existsSync(addrPath)) {
    const placeholder = Object.fromEntries(NAMES.map((n) => [n, ZERO]));
    // Keyed by chainId; 31337 = hardhat/localhost default.
    fs.writeFileSync(addrPath, JSON.stringify({ 31337: placeholder }, null, 2));
  }
  console.log(`Exported ${NAMES.length} ABIs to ${feDir}/abis`);
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
