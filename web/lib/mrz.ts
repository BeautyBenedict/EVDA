import { formatEther } from "viem";
import type { Quest } from "./types";
import { pad4 } from "./format";

const clean = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]+/g, "<");

/** Fit a string to exactly 44 machine-readable characters, like a passport's MRZ lines. */
export function fit44(s: string) {
  const t = clean(s);
  return (t + "<".repeat(44)).slice(0, 44);
}

/** Two MRZ lines that carry the quest's real numbers. */
export function questMrz(q: Quest): [string, string] {
  const reward = q.reward === 0n ? "STAMP" : formatEther(q.reward).replace(".", "P").slice(0, 8);
  return [
    fit44(`EVDA<<QUEST<<${pad4(q.id)}<<${q.meta.title}`),
    fit44(`${reward}<<W${q.maxWinners}<<S${q.slotsLeft}<<P${q.pending}<<END${q.submitDeadline}`),
  ];
}
