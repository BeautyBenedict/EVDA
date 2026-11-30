import type { Address } from "viem";

export type QuestMeta = {
  title: string;
  description: string;
  link?: string;
  proofHint?: string;
};

export type Quest = {
  id: number;
  creator: Address;
  token: Address; // zero address = native BNB
  reward: bigint;
  maxWinners: number;
  slotsLeft: number;
  pending: number;
  submitDeadline: number; // unix seconds
  metadataURI: string;
  meta: QuestMeta;
};

/** Mirrors the contract enum: None, Pending, Approved, Rejected */
export type SubStatus = 0 | 1 | 2 | 3;

export type Submission = {
  questId: number;
  submitter: Address;
  status: SubStatus;
  proofURI: string;
};

export type Passport = {
  address: Address;
  holder: boolean;
  stamps: number;
  quests: Quest[]; // one per stamp, in approval order
};

export type QuestPhase = "open" | "review" | "ended";
