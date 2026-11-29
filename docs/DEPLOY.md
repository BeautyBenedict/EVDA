# Deploying EvdaQuests (no laptop needed)

`contracts/EvdaQuests.sol` is a **single file with no imports**, so it deploys and verifies cleanly from a phone browser using Remix.

## Deploy with Remix

1. Open <https://remix.ethereum.org> and create `EvdaQuests.sol`; paste the contents of `contracts/EvdaQuests.sol`.
2. **Compiler:** Solidity `0.8.26` · **EVM version:** `paris` · **Optimization:** enabled, `200` runs.
3. **Deploy:** environment *Injected Provider* on **BNB Smart Chain (chain id 56)**.
   Constructor argument: `0x60b9262456de011f7d15a54cdd8c48baaa8b022f` (the Agent ID contract).
4. Use a **fresh deployer wallet with only a little BNB**. Never paste a private key into any chat or file in this repo.

## Verify on BscScan (required by the hackathon)

BscScan → your contract → *Verify & Publish* → **Solidity (Single file)**
Compiler `v0.8.26`, optimization **Yes / 200 runs**, EVM version **paris**, license **MIT**.
Constructor arguments (ABI-encoded): the Agent ID address, left-padded to 32 bytes:

```
00000000000000000000000060b9262456de011f7d15a54cdd8c48baaa8b022f
```

## After deploying

- Put the address in `README.md` and in the hackathon submission form.
- Create one real quest yourself and complete it end to end with an Agent ID wallet, so the first on-chain interactions are genuine.
