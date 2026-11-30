import { parseEther, type Address } from "viem";
import { ZERO } from "./config";
import { encodeMeta } from "./metadata";
import { nowSec } from "./format";
import type { Passport, Quest, QuestMeta, Submission } from "./types";

/**
 * SAMPLE DATA ONLY. Shown while no contract address is configured, so the design can be
 * reviewed before deployment. Every screen that uses it says so. Nothing here is on-chain.
 */
const addr = (n: number) => (`0x${"5a3b1e".repeat(6)}${n.toString(16).padStart(4, "0")}` as Address);
const CREATORS = [addr(1), addr(2), addr(3), addr(4), addr(5)];

function mk(
  id: number,
  creator: Address,
  rewardBnb: string,
  maxWinners: number,
  slotsLeft: number,
  pending: number,
  deadlineOffset: number,
  meta: QuestMeta,
): Quest {
  return {
    id,
    creator,
    token: ZERO,
    reward: parseEther(rewardBnb),
    maxWinners,
    slotsLeft,
    pending,
    submitDeadline: nowSec() + deadlineOffset,
    metadataURI: encodeMeta(meta),
    meta,
  };
}

const H = 3600;
const D = 24 * H;

export function quests(): Quest[] {
  return [
    mk(5, CREATORS[4], "0", 200, 200, 31, 9 * D, {
      title: "Show us your agent's first week",
      description:
        "Post a short note on X about what your agent did in its first week with an Agent ID. Plain account of what worked and what didn't. No earnings claims.",
      proofHint: "Link to your X post",
    }),
    mk(3, CREATORS[2], "0.05", 3, 2, 1, 6 * H, {
      title: "Translate the agent safety guide into Yoruba or Pidgin",
      description:
        "Our two-page guide explains how to set daily limits and read a transaction before approving it. We need it in Yoruba or Nigerian Pidgin, checked by a native speaker.",
      link: "https://example.com/safety-guide",
      proofHint: "Link to your translated document",
    }),
    mk(1, CREATORS[0], "0.015", 20, 17, 14, 2 * D + 5 * H, {
      title: "Write a thread on what confused you in Tidepool onboarding",
      description:
        "Try the Tidepool onboarding with your agent and write five honest posts about the moments you got stuck. Screenshots welcome. We read every one.",
      link: "https://example.com/tidepool",
      proofHint: "Link to your X thread",
    }),
    mk(2, CREATORS[1], "0.03", 10, 8, 3, 5 * D, {
      title: "Test the Lumen alpha and file three bug reports",
      description:
        "Use the Lumen alpha for a day. File three distinct, reproducible bugs in our tracker. Duplicates of known issues don't count.",
      link: "https://example.com/lumen",
      proofHint: "Links to your three issues",
    }),
    mk(4, CREATORS[3], "0.02", 15, 15, 0, 3 * D, {
      title: "Record a 60-second walkthrough of your Agentic Wallet limits",
      description:
        "Show how you set your daily limit and token scope, and explain why you chose them. Face not required.",
      proofHint: "Link to your video",
    }),
  ];
}

export function quest(id: number): Quest | undefined {
  return quests().find((q) => q.id === id);
}

export function submissions(questId: number): Submission[] {
  const proofs = [
    "https://x.com/sample_one/status/1001",
    "https://x.com/sample_two/status/1002",
    "https://x.com/sample_three/status/1003",
    "https://x.com/sample_four/status/1004",
  ];
  const q = quest(questId);
  if (!q) return [];
  const count = Math.min(4, q.pending + 1);
  return Array.from({ length: count }, (_, i) => ({
    questId,
    submitter: addr(100 + i),
    status: (i === 0 && q.maxWinners - q.slotsLeft > 0 ? 2 : 1) as 1 | 2,
    proofURI: proofs[i],
  }));
}

export function passport(address: Address): Passport {
  const all = quests();
  const picks = [all[2], all[3], all[1], all[0], all[4]];
  return { address, holder: true, stamps: picks.length, quests: picks };
}

export const SAMPLE_HOLDER = addr(777);
