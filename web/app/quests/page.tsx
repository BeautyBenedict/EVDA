"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { QuestTicket } from "../../components/QuestTicket";
import { fetchQuests, fetchStats, type Stats } from "../../lib/chain";
import { EVDA_ADDRESS, PREVIEW } from "../../lib/config";
import { phaseOf } from "../../lib/format";
import type { Quest } from "../../lib/types";

type Filter = "open" | "review" | "ended" | "all";
const TABS: { id: Filter; label: string }[] = [
  { id: "open", label: "Open" },
  { id: "review", label: "In review" },
  { id: "ended", label: "Ended" },
  { id: "all", label: "All" },
];

export default function QuestsPage() {
  const [quests, setQuests] = useState<Quest[]>();
  const [error, setError] = useState<string>();
  const [filter, setFilter] = useState<Filter>("open");
  const [stats, setStats] = useState<Stats>();

  useEffect(() => {
    if (!PREVIEW) fetchStats().then(setStats).catch(() => undefined);
    fetchQuests()
      .then(setQuests)
      .catch((e: unknown) => {
        const why = e instanceof Error ? (e.message.split("\n")[0] ?? "").slice(0, 160) : "";
        setError(`Couldn't load quests from BNB Chain. ${why} (contract ${EVDA_ADDRESS || "not set"})`);
      });
  }, []);

  const shown = quests?.filter((q) => filter === "all" || phaseOf(q) === filter);

  return (
    <div className="wrap">
      <div className="page-head">
        <h1>Quests</h1>
        <p className="soft measure">Each quest has its reward locked in the contract. Submit proof from your agent&rsquo;s wallet. Only Agent ID holders can enter.</p>
      </div>

      {stats && (
        <p className="soft" style={{ margin: "0 0 18px", fontSize: "0.95rem" }}>
          On-chain so far: {stats.quests} {stats.quests === 1 ? "quest" : "quests"}, {stats.submissions} {stats.submissions === 1 ? "submission" : "submissions"} from {stats.holders} {stats.holders === 1 ? "wallet" : "wallets"}, {stats.approved} {stats.approved === 1 ? "stamp" : "stamps"} issued.
        </p>
      )}

      <div className="tabs" role="group" aria-label="Filter quests">
        {TABS.map((t) => (
          <button key={t.id} className="tab" aria-pressed={filter === t.id} onClick={() => setFilter(t.id)}>
            {t.label}
          </button>
        ))}
      </div>

      {error && <p className="msg err">{error}</p>}
      {!quests && !error && <p className="soft">Loading quests</p>}

      {shown && (
        <div className="board">
          {shown.length === 0 ? (
            <div className="empty">
              <h3 style={{ marginBottom: 8 }}>{filter === "open" ? "No open quests right now." : "Nothing here yet."}</h3>
              <p className="soft" style={{ marginBottom: 16 }}>
                {quests && quests.length === 0 ? "Post the first quest and lock a reward for it." : "Try another filter, or post a quest of your own."}
              </p>
              <Link href="/create" className="btn btn-primary">
                Post a quest
              </Link>
            </div>
          ) : (
            shown.map((q) => <QuestTicket key={q.id} quest={q} />)
          )}
        </div>
      )}
    </div>
  );
}
