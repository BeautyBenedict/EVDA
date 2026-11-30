import { createPublicClient, fallback, http, type Address } from "viem";
import { AGENT_ID_ADDRESS, CHAIN, EVDA_ADDRESS, PREVIEW, RPC_URL } from "./config";
import { evdaAbi } from "./abi";
import { decodeMeta } from "./metadata";
import * as preview from "./preview";
import type { Passport, Quest, SubStatus, Submission } from "./types";

export const publicClient = createPublicClient({ chain: CHAIN, transport: fallback(
    [RPC_URL, "https://bsc-rpc.publicnode.com", "https://bsc.drpc.org", "https://1rpc.io/bnb", "https://bsc-dataseed.bnbchain.org"]
      .filter((u, i, a) => a.indexOf(u) === i)
      .map((u) => http(u, { timeout: 8_000, retryCount: 1 })),
    { rank: false },
  ),
});

const evda = { address: EVDA_ADDRESS as Address, abi: evdaAbi } as const;

type RawQuest = {
  creator: Address;
  token: Address;
  reward: bigint;
  maxWinners: number;
  slotsLeft: number;
  pending: number;
  submitDeadline: bigint;
  metadataURI: string;
};

function toQuest(id: number, q: RawQuest): Quest {
  return {
    id,
    creator: q.creator,
    token: q.token,
    reward: q.reward,
    maxWinners: Number(q.maxWinners),
    slotsLeft: Number(q.slotsLeft),
    pending: Number(q.pending),
    submitDeadline: Number(q.submitDeadline),
    metadataURI: q.metadataURI,
    meta: decodeMeta(q.metadataURI),
  };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const mc = async (contracts: any[]) => (await publicClient.multicall({ allowFailure: false, contracts } as any)) as unknown[];

/** Real Agent ID check: works in preview mode too, since it reads the live Agent ID contract. */
export async function checkHolder(address: Address): Promise<boolean> {
  try {
    const bal = (await publicClient.readContract({
      address: AGENT_ID_ADDRESS,
      abi: [
        {
          type: "function",
          name: "balanceOf",
          stateMutability: "view",
          inputs: [{ name: "owner", type: "address" }],
          outputs: [{ name: "", type: "uint256" }],
        },
      ] as const,
      functionName: "balanceOf",
      args: [address],
    })) as bigint;
    return bal > 0n;
  } catch {
    return false;
  }
}

export async function fetchQuests(): Promise<Quest[]> {
  if (PREVIEW) return preview.quests();
  const count = Number(await publicClient.readContract({ ...evda, functionName: "questCount" }));
  if (count === 0) return [];
  const ids = Array.from({ length: count }, (_, i) => i + 1);
  const res = await mc(ids.map((id) => ({ ...evda, functionName: "getQuest", args: [BigInt(id)] })));
  return res.map((r, i) => toQuest(ids[i], r as RawQuest)).reverse();
}

export async function fetchQuest(id: number): Promise<Quest | undefined> {
  if (PREVIEW) return preview.quest(id);
  try {
    const q = (await publicClient.readContract({ ...evda, functionName: "getQuest", args: [BigInt(id)] })) as RawQuest;
    return toQuest(id, q);
  } catch {
    return undefined;
  }
}

export async function fetchSubmissions(questId: number): Promise<Submission[]> {
  if (PREVIEW) return preview.submissions(questId);
  const total = Number(await publicClient.readContract({ ...evda, functionName: "submitterCount", args: [BigInt(questId)] }));
  if (total === 0) return [];
  const limit = Math.min(total, 200);
  const who = (await publicClient.readContract({
    ...evda,
    functionName: "getSubmitters",
    args: [BigInt(questId), 0n, BigInt(limit)],
  })) as Address[];
  const subs = await mc(who.map((a) => ({ ...evda, functionName: "getSubmission", args: [BigInt(questId), a] })));
  return who.map((a, i) => {
    const [status, proofURI] = subs[i] as [number, string];
    return { questId, submitter: a, status: Number(status) as SubStatus, proofURI };
  });
}

export async function fetchPassport(address: Address): Promise<Passport> {
  const holder = await checkHolder(address);
  if (PREVIEW) return { ...preview.passport(address), holder };
  const [stamps, ids] = (await Promise.all([
    publicClient.readContract({ ...evda, functionName: "stamps", args: [address] }),
    publicClient.readContract({ ...evda, functionName: "stampedQuestIds", args: [address] }),
  ])) as [bigint, bigint[]];
  const quests = ids.length
    ? (await mc(ids.map((id) => ({ ...evda, functionName: "getQuest", args: [id] })))).map((r, i) => toQuest(Number(ids[i]), r as RawQuest))
    : [];
  return { address, holder, stamps: Number(stamps), quests };
}

export type Stats = { quests: number; submissions: number; holders: number; approved: number };

/** Live totals read straight from the contract, so judges can see real usage without an indexer. */
export async function fetchStats(): Promise<Stats> {
  const count = Number(await publicClient.readContract({ ...evda, functionName: "questCount" }));
  if (count === 0) return { quests: 0, submissions: 0, holders: 0, approved: 0 };
  const ids = Array.from({ length: count }, (_, i) => i + 1);
  const totals = (await mc(ids.map((id) => ({ ...evda, functionName: "submitterCount", args: [BigInt(id)] })))) as bigint[];
  const lists = (await mc(
    ids.map((id, i) => ({ ...evda, functionName: "getSubmitters", args: [BigInt(id), 0n, BigInt(Math.min(Number(totals[i]), 200))] })),
  )) as Address[][];
  const everyone = new Set(lists.flat().map((a) => a.toLowerCase()));
  const all = Array.from(everyone) as Address[];
  const st = all.length ? ((await mc(all.map((a) => ({ ...evda, functionName: "stamps", args: [a] })))) as bigint[]) : [];
  return {
    quests: count,
    submissions: totals.reduce((n, t) => n + Number(t), 0),
    holders: everyone.size,
    approved: st.reduce((n, t) => n + Number(t), 0),
  };
}
