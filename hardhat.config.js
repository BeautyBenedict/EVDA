require("@nomicfoundation/hardhat-toolbox");
const { subtask } = require("hardhat/config");
const { TASK_COMPILE_SOLIDITY_GET_SOLC_BUILD } = require("hardhat/builtin-tasks/task-names");

const SOLC_VERSION = "0.8.26";

// Use the solc-js build bundled in the `solc` npm package, so compiling works
// offline / behind an allowlist (no download from binaries.soliditylang.org).
subtask(TASK_COMPILE_SOLIDITY_GET_SOLC_BUILD, async (args, hre, runSuper) => {
  if (args.solcVersion === SOLC_VERSION) {
    const compilerPath = require.resolve("solc/soljson.js");
    const solc = require("solc");
    return { compilerPath, isSolcJs: true, version: SOLC_VERSION, longVersion: solc.version() };
  }
  return runSuper();
});

const DEPLOYER_KEY = process.env.DEPLOYER_PRIVATE_KEY; // never commit; set in a local .env or shell only

/** @type import('hardhat/config').HardhatUserConfig */
module.exports = {
  solidity: {
    version: SOLC_VERSION,
    settings: { optimizer: { enabled: true, runs: 200 }, evmVersion: "paris" },
  },
  networks: {
    bsc: {
      url: process.env.BSC_RPC_URL || "https://bsc-dataseed.binance.org",
      chainId: 56,
      accounts: DEPLOYER_KEY ? [DEPLOYER_KEY] : [],
    },
  },
  etherscan: { apiKey: process.env.BSCSCAN_API_KEY || "" },
};
