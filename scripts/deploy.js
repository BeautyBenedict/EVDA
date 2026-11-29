// Deploys EvdaQuests to BNB Chain mainnet.
//   DEPLOYER_PRIVATE_KEY=... npx hardhat run scripts/deploy.js --network bsc
// Use a fresh, low-balance deployer wallet. Never commit keys. (No laptop? See docs/DEPLOY.md for the Remix route.)
const hre = require("hardhat");

const AGENT_ID = "0x60b9262456de011f7d15a54cdd8c48baaa8b022f"; // SPACE ID Agent ID (BNB Chain)

async function main() {
  const [deployer] = await hre.ethers.getSigners();
  console.log("Deployer:", deployer.address);
  const quests = await (await hre.ethers.getContractFactory("EvdaQuests")).deploy(AGENT_ID);
  await quests.waitForDeployment();
  const addr = await quests.getAddress();
  console.log("EvdaQuests deployed:", addr);
  console.log(`Verify: npx hardhat verify --network bsc ${addr} ${AGENT_ID}`);
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
