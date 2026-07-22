/**
 * Deploys the full Hoodland stack, wires up roles, seeds all game content, and
 * exports addresses + ABIs to the frontend.
 *
 *   npx hardhat run scripts/deploy.js --network localhost
 *   npx hardhat run scripts/deploy.js --network robinhoodTestnet
 */
const hre = require("hardhat");
const fs = require("fs");
const path = require("path");
const { seedGame } = require("./content");

const SEASON_DURATION = 3600; // seconds per weather phase
const ITEM_BASE_URI = "https://hoodland.game/api/item/{id}.json";

async function main() {
  const ethers = hre.ethers;
  const [deployer] = await ethers.getSigners();
  const admin = deployer.address;
  const net = await ethers.provider.getNetwork();
  console.log(`Deploying Hoodland to ${hre.network.name} (chainId ${net.chainId}) as ${admin}`);

  // --- Deploy ---
  const gold = await (await ethers.getContractFactory("HoodGold")).deploy(admin);
  await gold.waitForDeployment();

  const items = await (await ethers.getContractFactory("HoodlandItems")).deploy(ITEM_BASE_URI, admin);
  await items.waitForDeployment();

  const character = await (await ethers.getContractFactory("HoodlandCharacter")).deploy(await items.getAddress(), admin);
  await character.waitForDeployment();

  const land = await (await ethers.getContractFactory("HoodlandLand")).deploy(admin);
  await land.waitForDeployment();

  const weather = await (await ethers.getContractFactory("Weather")).deploy(SEASON_DURATION, admin);
  await weather.waitForDeployment();

  const marketplace = await (
    await ethers.getContractFactory("Marketplace")
  ).deploy(await gold.getAddress(), await items.getAddress(), await land.getAddress(), admin);
  await marketplace.waitForDeployment();

  const game = await (
    await ethers.getContractFactory("HoodlandGame")
  ).deploy(
    await gold.getAddress(),
    await items.getAddress(),
    await character.getAddress(),
    await land.getAddress(),
    await weather.getAddress(),
    admin
  );
  await game.waitForDeployment();

  // --- Wire roles (trusted game contracts) ---
  const GAME_ROLE = await gold.GAME_ROLE();
  const mkt = await marketplace.getAddress();
  const eng = await game.getAddress();

  await (await gold.grantRole(GAME_ROLE, mkt)).wait();
  await (await gold.grantRole(GAME_ROLE, eng)).wait();
  await (await items.grantRole(GAME_ROLE, mkt)).wait();
  await (await items.grantRole(GAME_ROLE, eng)).wait();
  await (await character.grantRole(await character.GAME_ROLE(), eng)).wait();
  await (await land.grantRole(await land.GAME_ROLE(), mkt)).wait();

  // --- Seed content ---
  await seedGame({ items, marketplace, game });
  console.log("Content seeded (items, shop, land, starter kit).");

  const addresses = {
    HoodGold: await gold.getAddress(),
    HoodlandItems: await items.getAddress(),
    HoodlandCharacter: await character.getAddress(),
    HoodlandLand: await land.getAddress(),
    Weather: await weather.getAddress(),
    Marketplace: mkt,
    HoodlandGame: eng,
  };
  console.table(addresses);

  await writeArtifacts(hre, Number(net.chainId), hre.network.name, addresses);
  console.log("Done. Addresses + ABIs exported to the frontend.");
}

async function writeArtifacts(hre, chainId, networkName, addresses) {
  // deployments/<network>.json
  const deployDir = path.join(__dirname, "..", "deployments");
  fs.mkdirSync(deployDir, { recursive: true });
  fs.writeFileSync(
    path.join(deployDir, `${networkName}.json`),
    JSON.stringify({ chainId, network: networkName, addresses }, null, 2)
  );

  // frontend/src/contracts/addresses.json (keyed by chainId)
  const feDir = path.join(__dirname, "..", "..", "frontend", "src", "contracts");
  fs.mkdirSync(path.join(feDir, "abis"), { recursive: true });
  const addrPath = path.join(feDir, "addresses.json");
  let all = {};
  if (fs.existsSync(addrPath)) {
    all = JSON.parse(fs.readFileSync(addrPath, "utf8"));
  }
  all[chainId] = addresses;
  fs.writeFileSync(addrPath, JSON.stringify(all, null, 2));

  // ABIs
  const names = [
    "HoodGold", "HoodlandItems", "HoodlandCharacter",
    "HoodlandLand", "Weather", "Marketplace", "HoodlandGame",
  ];
  for (const name of names) {
    const art = await hre.artifacts.readArtifact(name);
    fs.writeFileSync(path.join(feDir, "abis", `${name}.json`), JSON.stringify(art.abi, null, 2));
  }
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
