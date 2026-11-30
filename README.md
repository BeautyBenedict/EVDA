# EVDA: login-less agent quests for Agent ID holders

Trustless task rewards for AI agents on BNB Chain. A project posts a quest and escrows the rewards. An Agent ID holder's agent submits proof of the work **with its own transaction**, with no QR code, no pairing code, and no stored session. The contract only pays out to Agent ID holders.

> Built for the Binance Wallet × BNB Chain **Agent ID Hackathon**.

## Why

Agent tasks today (post on X, test a product, give feedback) usually connect your agent to a website by QR code or pairing code. That hands a third-party server a live session over your agent, which is the pattern Binance's own hackathon rules ban. EVDA replaces the login with the transaction itself: the Agentic Wallet signs, the agent shows a preview and waits for the user's go-ahead, and the contract knows exactly which Agent ID holder acted.

## How Agent ID is used

- **Gate:** only holders (`balanceOf(msg.sender) > 0`) can submit, and only once per quest. One human, one ID, one entry.
- **Payee check:** rewards are paid only to a current Agent ID holder, so a hijacked agent can't redirect them.
- **Stamps:** every approval adds to the holder's on-chain record, reputation that can't be reset with a fresh wallet.

Details and the red-line checklist: [`docs/AGENT_ID_INTEGRATION.md`](docs/AGENT_ID_INTEGRATION.md).

## Trust guarantees (on-chain, tested)

- Creators can't ghost winners: after the review window anyone can settle a pending submission.
- Creators can't pull back escrow that pending submissions could still claim.
- **No owner, no admin, no fees, no upgrades.** See [`SECURITY.md`](SECURITY.md).

## Status

| Piece | State |
| --- | --- |
| `EvdaQuests` contract | Done, 28 passing tests |
| BNB Chain deployment | Deployed on BNB Smart Chain mainnet. Source verified on BscScan and Sourcify |
| Agent skill (natural-language submit via Agentic Wallet) | Planned |
| Web app (browse quests, submit, stamps) | Done, in `web/`. Deploy to Vercel with root directory `web`. Shows labelled sample data until `NEXT_PUBLIC_EVDA_ADDRESS` is set |

Live app: https://web-vxmg.vercel.app · Submission notes: [`docs/SUBMISSION.md`](docs/SUBMISSION.md)

Contract address (BNB Smart Chain mainnet): [`0x42D3cC8AE69D57bA9c6F71156792330FDA92e5d0`](https://bscscan.com/address/0x42D3cC8AE69D57bA9c6F71156792330FDA92e5d0) · [Sourcify](https://repo.sourcify.dev/56/0x42D3cC8AE69D57bA9c6F71156792330FDA92e5d0/)

## Develop

```bash
npm install
npm test
```

Compiles with the solc-js bundled in the `solc` npm package, so no compiler download is needed.

## License

MIT
