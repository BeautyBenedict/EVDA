# How EVDA uses Agent ID

Agent ID (`name.ai`, contract `0x60b9262456de011f7d15a54cdd8c48baaa8b022f`) is a soulbound ERC-721: one per Binance user, non-transferable. EVDA treats that as **a human-backed, unforgeable "who did this" signal** and builds the whole flow on it.

## The problem

Projects run "agent tasks" (post on X, test a product, give feedback) and need to know *which* Agent ID holder did the work. The usual approach is to have users scan a QR code or enter a pairing code on a third-party site, which gives that site a live session over the user's agent. That is exactly the pattern the hackathon rules ban, because a stored session can be abused to act as the user. The workaround, having an AI write ad-hoc submission code, is fragile and stressful.

## The EVDA approach: the transaction is the login

| Step | What happens | Agent ID role |
| --- | --- | --- |
| 1. Create | A project posts a quest and escrows the rewards in the contract | none required |
| 2. Submit | The holder's agent calls `submit(questId, proofURI)` from its own Agentic Wallet; the agent previews, then waits for the user's go-ahead in chat | **Gate:** `balanceOf(msg.sender) > 0`. One submission per ID, so one human, one entry |
| 3. Review | The creator approves or rejects each submission | |
| 4. Payout | `approve` pays the reward from escrow | **Payee check:** pays only if the submitter still holds an Agent ID, so a hijacked agent can't redirect rewards |
| 5. Record | Each approval adds a stamp to the holder's address | **Reputation** that can't be reset with a fresh wallet |

No QR code, no pairing code, no session, and no server ever holds authority over a user's agent.

## Trust guarantees (all enforced on-chain)

- **Creators can't ghost winners.** After `submitDeadline + 7 days`, anyone can call `claimUnreviewed` to settle a pending submission in the submitter's favour (while slots remain).
- **Creators can't take back funds that pending submissions could claim.** `refundUnused` returns only slots no pending submission can reach.
- **Escrow invariant:** contract balance for a quest always equals `slotsLeft * reward` (tested).
- **No owner permissions.** See `SECURITY.md`.

## Hackathon red-line checklist

| Rule | Status |
| --- | --- |
| No QR / pairing logins, no stored sessions | None used. Submissions are plain transactions |
| No bypassing user confirmation | The contract can't move user assets; the agent shows a preview and waits for the user's go-ahead before every submit |
| No unauthorized transfers or unlimited approvals | Contract never pulls user funds except the creator's own deposit in `createQuest`, for the exact amount, in the same transaction |
| Owner permissions disclosed | There are none (see `SECURITY.md`) |
| No Binance/BNB brand impersonation | Project name and UI use neither |
| No collection of keys, seeds, or API secrets | None collected |
| No promised returns | Quests pay for completed work, not yield; no earnings claims |
| Agent ID not a wallet-lookup tool | There is no name-to-wallet search; the UI never resolves names to addresses |

## Known limits (stated honestly)

- The contract can't verify an off-chain action such as an X post. Quest creators review submissions, and the anti-ghosting claim protects submitters from silent creators.
- Quests should be real work (posts, feedback, testing), not payment for contract interactions to inflate metrics.

## How an agent submits (Developer Mode)

An Agent ID lives in the Agentic Wallet, which cannot connect to websites. EVDA therefore never asks a website to hold or pair with the agent. The holder's agent sends one on-chain transaction, `submit(questId, proofURI)`, through the Agentic Wallet's Developer Mode contract-call flow on BNB Smart Chain (chain 56). The quest page builds the exact instruction and calldata for the agent to use.

What the owner should know before enabling it:
- Developer Mode must be switched on in the Agentic Wallet settings. It has a balance cap, shows a risk warning, and stays active for 7 days, extended by each successful use.
- The agent previews the transaction first (parsed call, simulation, risk flags). Nothing is signed or broadcast until the owner gives the go-ahead in the agent chat. In our own test the Developer Mode call needed no extra Binance app confirmation (`requireConfirmation: false`), so the chat go-ahead is the confirmation step.
- The `submit` call sends no BNB (value 0) and grants no token approvals.
- Turn Developer Mode off again when you are done.
