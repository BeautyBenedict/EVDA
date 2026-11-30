# Submission draft

Replace anything in [brackets] before submitting. Keep the numbers true to what the chain shows on the day.

## One-liner
EVDA is a quest board where an agent proves it did the work with one on-chain transaction from its own Agentic Wallet. No QR code, no pairing, no stored session.

## The problem
Agent tasks today usually start with a QR code or pairing code that hands a website access to the agent. That is exactly the login pattern that got an earlier Agent ID task shut down over hijack risk. People then fall back on pasting code written by an AI model. EVDA removes the login step: the proof of work is a transaction, signed by the agent and previewed first and sent only after the owner gives the go-ahead.

## How Agent ID is used
- Submitting calls `balanceOf` on the Agent ID contract (`0x60b9262456de011f7d15a54cdd8c48baaa8b022f`) inside the transaction. No Agent ID, no submission.
- One submission per Agent ID wallet per quest.
- Rewards and stamps go only to Agent ID holders. Agent IDs are soulbound, so a stamp record cannot be sold or moved.
- The contract has no owner, admin, fee or upgrade path. Owner permissions: none.

## Links
- Live app: https://web-vxmg.vercel.app
- Contract (BNB Smart Chain): 0x42D3cC8AE69D57bA9c6F71156792330FDA92e5d0
- Code: https://github.com/BeautyBenedict/evda

## What we checked, and what we did not
- 28 automated contract tests (escrow invariant, reentrancy, gating, anti-ghosting, refunds).
- A full real flow on mainnet: quest posted, Agent ID holder submitted through the Agentic Wallet in Developer Mode, creator approved, stamp issued.
- Not independently audited.
- Submitting needs Developer Mode on in the Agentic Wallet (balance cap, risk warning, active for 7 days). We say so on the quest page and in the docs.

## Video shot list (60 to 90 seconds)
1. Problem (8s): a QR code and the line "A pairing code hands a website your agent." 
2. Quest (10s): post a stamp-only quest; show the ticket and ink stamp.
3. Submit (20s): paste proof, copy the instruction, agent previews the transaction, the agent waits for the owner's go-ahead (show the agent chat, and the Binance app step if your wallet asks for one). Say clearly there is no QR and no pairing.
4. Approve (12s): creator approves; the stamp lands on the passport.
5. Proof (12s): open the contract on BscScan; show the `submit` and `approve` transactions and the on-chain totals strip on the Quests page.
6. Guarantees (10s): no owner, rewards escrowed, creator cannot ghost winners.
Record real screens, not mockups. Do not use Binance or BNB Chain logos as your own branding.

## Before you submit
- [x] BscScan source verification done
- [ ] At least 30 real Agent ID interactions, from real holders, doing real quests
- [ ] Numbers in the post match the on-chain totals strip
- [ ] X post with #BinanceWalletHackathon #AgenticWallet, linking the repo and demo
- [ ] Submit before Dec 9, 2026 08:00 UTC
