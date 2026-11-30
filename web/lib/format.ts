import { formatEther } from "viem";
import { REVIEW_WINDOW_SECONDS, ZERO } from "./config";
import type { Quest, QuestPhase } from "./types";

export const nowSec = () => Math.floor(Date.now() / 1000);

export function shortAddr(a?: string) {
  if (!a) return "";
  return `${a.slice(0, 6)}…${a.slice(-4)}`;
}

export function trimNumber(s: string) {
  if (!s.includes(".")) return s;
  return s.replace(/0+$/, "").replace(/\.$/, "");
}

export function formatReward(q: Pick<Quest, "reward" | "token">) {
  if (q.reward === 0n) return "Stamp only";
  const n = trimNumber(formatEther(q.reward));
  return q.token === ZERO ? `${n} BNB` : `${n} tokens`;
}

export function phaseOf(q: Quest, now = nowSec()): QuestPhase {
  if (now <= q.submitDeadline) return "open";
  if (now <= q.submitDeadline + REVIEW_WINDOW_SECONDS && q.pending > 0) return "review";
  return "ended";
}

export function timeLeft(deadline: number, now = nowSec()) {
  const s = deadline - now;
  if (s <= 0) return "closed";
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (d > 0) return `${d}d ${h}h left`;
  if (h > 0) return `${h}h ${m}m left`;
  return `${m}m left`;
}

export function dateLabel(sec: number) {
  return new Date(sec * 1000).toLocaleString(undefined, {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function pad4(n: number) {
  return String(n).padStart(4, "0");
}
