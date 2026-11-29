# Security & owner permissions

## Owner / admin permissions: **none**

`EvdaQuests` has:

- no owner, admin, or role system
- no pause, freeze, blacklist, or upgrade mechanism (not a proxy)
- no fees and no minting
- no privileged withdrawal; escrowed funds can only go to an approved Agent ID holder, or back to the quest creator for unclaimable slots
- an **immutable** Agent ID contract address (`0x60b9262456de011f7d15a54cdd8c48baaa8b022f`)
- no `receive`/`fallback`, so it cannot be sent stray BNB

## Custody model

The contract holds only quest rewards that creators deposit themselves. It never pulls anything from Agent ID holders.

## Status

- Unit tests (26) cover access control, escrow accounting, payouts, anti-ghosting, refunds, fee-on-transfer rejection, re-entrancy, and a payee that rejects BNB.
- **This code has not had an independent audit.** Treat it as hackathon software and keep deposits small.

## Reporting

Open a GitHub issue, or contact the maintainer via X: @BenedictBeauty.
