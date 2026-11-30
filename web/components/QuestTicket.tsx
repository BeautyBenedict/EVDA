import Link from "next/link";
import type { Quest } from "../lib/types";
import { formatReward, phaseOf, shortAddr, timeLeft } from "../lib/format";
import { questMrz } from "../lib/mrz";

const PHASE_LABEL = { open: "Open", review: "In review", ended: "Ended" } as const;

export function SlotMeter({ quest }: { quest: Quest }) {
  const taken = quest.maxWinners - quest.slotsLeft;
  if (quest.maxWinners <= 24) {
    return (
      <div className="meter" role="img" aria-label={`${taken} of ${quest.maxWinners} slots filled`}>
        {Array.from({ length: quest.maxWinners }, (_, i) => (
          <i key={i} className={i < taken ? "on" : ""} />
        ))}
      </div>
    );
  }
  const pct = Math.round((taken / quest.maxWinners) * 100);
  return <div className="meter-bar" style={{ ["--fill" as string]: `${pct}%` }} role="img" aria-label={`${taken} of ${quest.maxWinners} slots filled`} />;
}

export function QuestTicket({ quest }: { quest: Quest }) {
  const phase = phaseOf(quest);
  const [l1, l2] = questMrz(quest);
  return (
    <Link href={`/quests/${quest.id}`} className="ticket" aria-label={`${quest.meta.title}. ${formatReward(quest)}.`}>
      <div className="ticket-main">
        <div>
          <span className={`chip ${phase}`}>{PHASE_LABEL[phase]}</span>
        </div>
        <h3>{quest.meta.title}</h3>
        <p className="ticket-meta">
          Posted by <span className="mono">{shortAddr(quest.creator)}</span>. {phase === "open" ? timeLeft(quest.submitDeadline) : "Submissions closed"}.
        </p>
        <div>
          <SlotMeter quest={quest} />
          <p className="ticket-meta" style={{ marginTop: 6 }}>
            {quest.slotsLeft} of {quest.maxWinners} slots open. {quest.pending} waiting for review.
          </p>
        </div>
        <div className="mrz ticket-mrz" aria-hidden="true">
          {l1}
          {"\n"}
          {l2}
        </div>
      </div>
      <div className="ticket-stub">
        <div className="reward">
          {quest.reward === 0n ? "Stamp" : formatReward(quest).replace(" BNB", "")}
          <small>{quest.reward === 0n ? "for each approval" : quest.token === "0x0000000000000000000000000000000000000000" ? "BNB for each approval" : "for each approval"}</small>
        </div>
        <div className="stub-time">
          {phase === "open" ? timeLeft(quest.submitDeadline).replace(" left", "") : "Closed"}
          <small>{phase === "open" ? "left to submit" : "no new submissions"}</small>
        </div>
      </div>
    </Link>
  );
}
