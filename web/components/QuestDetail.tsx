"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { SlotMeter } from "./QuestTicket";
import { QuestStamp } from "./Stamp";
import { fetchQuest, fetchSubmissions } from "../lib/chain";
import { dateLabel, formatReward, nowSec, phaseOf, shortAddr, timeLeft } from "../lib/format";
import { questMrz } from "../lib/mrz";
import { safeHref } from "../lib/metadata";
import { encodeFunctionData } from "viem";
import { evdaAbi } from "../lib/abi";
import { EVDA_ADDRESS, MAX_PROOF_LENGTH, PREVIEW, REVIEW_WINDOW_SECONDS } from "../lib/config";
import { useTx } from "../lib/useTx";
import { useWallet } from "../lib/wallet";
import type { Quest, Submission } from "../lib/types";

const STATUS_LABEL = ["", "Waiting", "Approved", "Rejected"] as const;
const STATUS_CLASS = ["", "review", "open", "ended"] as const;

function ProofLink({ uri }: { uri: string }) {
  const href = safeHref(uri);
  return href ? (
    <a href={href} target="_blank" rel="noopener noreferrer">
      {uri}
    </a>
  ) : (
    <span>{uri}</span>
  );
}

function AgentSubmit({ id, proof, setProof, proofHint, open }: { id: number; proof: string; setProof: (v: string) => void; proofHint?: string; open: boolean }) {
  const [copied, setCopied] = useState<string>();
  if (!open) return <p className="msg">Submissions are closed for this quest.</p>;
  const p = proof.trim();
  const ready = p.length > 0 && p.length <= MAX_PROOF_LENGTH;
  const data = ready ? encodeFunctionData({ abi: evdaAbi, functionName: "submit", args: [BigInt(id), p] }) : "";
  const prompt = ready
    ? `Using my Agentic Wallet's Developer Mode contract-call flow, preview and then send a transaction on BSC (chain 56). --to ${EVDA_ADDRESS}, --inputData ${data}, value 0. It calls submit(${id}, "${p}") on the EVDA quest contract. Show me the parsed transaction and simulation first, and send nothing until I confirm.`
    : "";
  const copy = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(key);
      setTimeout(() => setCopied(undefined), 1800);
    } catch {
      /* clipboard blocked: the text is still selectable */
    }
  };
  return (
    <div>
      <div className="field" style={{ border: "2px solid var(--ink)", background: "var(--paper)" }}>
        <label htmlFor="proof-agent">{proofHint || "Link to your proof"}</label>
        <input id="proof-agent" value={proof} onChange={(e) => setProof(e.target.value)} placeholder="https://x.com/you/status/…" maxLength={MAX_PROOF_LENGTH} inputMode="url" />
      </div>
      <p className="soft" style={{ fontSize: "0.9rem", margin: "10px 0" }}>
        Your Agent ID sits in your Agentic Wallet, so the agent sends the submission, not this page. No QR code, no pairing, no stored session. This needs Developer Mode switched on in the Agentic Wallet settings, and your agent shows a preview and waits for your go-ahead before sending.
      </p>
      {ready ? (
        <>
          <textarea readOnly value={prompt} rows={6} style={{ width: "100%", font: "inherit", fontSize: "0.85rem", padding: 10 }} onFocus={(e) => e.currentTarget.select()} />
          <button className="btn btn-primary" style={{ marginTop: 10, width: "100%" }} onClick={() => copy(prompt, "p")}>
            {copied === "p" ? "Copied" : "Copy instruction for your agent"}
          </button>
        </>
      ) : (
        <p className="msg">Paste your proof link above and the instruction for your agent appears here.</p>
      )}
    </div>
  );
}

export function QuestDetail({ id }: { id: number }) {
  const w = useWallet();
  const tx = useTx();
  const [quest, setQuest] = useState<Quest | null>();
  const [subs, setSubs] = useState<Submission[]>([]);
  const [proof, setProof] = useState("");

  const load = useCallback(async () => {
    const q = await fetchQuest(id);
    setQuest(q ?? null);
    if (q) setSubs(await fetchSubmissions(id));
  }, [id]);

  useEffect(() => {
    load().catch(() => setQuest(null));
  }, [load]);

  if (quest === undefined) {
    return (
      <div className="wrap page-head">
        <p className="soft">Loading quest</p>
      </div>
    );
  }
  if (quest === null) {
    return (
      <div className="wrap page-head">
        <h1>Quest not found</h1>
        <p className="soft" style={{ margin: "12px 0 20px" }}>
          There is no quest with that number.
        </p>
        <Link href="/quests" className="btn btn-primary">
          Browse quests
        </Link>
      </div>
    );
  }

  const q: Quest = quest;
  const phase = phaseOf(quest);
  const now = nowSec();
  const me = w.address?.toLowerCase();
  const isCreator = !!me && me === quest.creator.toLowerCase();
  const mine = subs.find((s) => s.submitter.toLowerCase() === me);
  const canSubmit = phase === "open" && !isCreator && (!mine || mine.status === 3);
  const windowOver = now > quest.submitDeadline + REVIEW_WINDOW_SECONDS;
  const [l1, l2] = questMrz(quest);
  const href = safeHref(quest.meta.link);
  const act = (fn: () => Promise<unknown>, ok: string) => tx.run(async () => { await fn(); await load(); }, ok);

  const proofOk = proof.trim().length > 0 && proof.trim().length <= MAX_PROOF_LENGTH;

  function ActionArea() {
    if (PREVIEW) return <p className="msg">Submitting opens once the contract is deployed. These are sample quests.</p>;
    if (!w.hasProvider || !w.address)
      return (
        <div>
          <AgentSubmit id={id} proof={proof} setProof={setProof} proofHint={q.meta.proofHint} open={canSubmit} />
          {w.hasProvider && (
            <button className="btn" style={{ marginTop: 14 }} onClick={() => w.connect().catch(() => undefined)} disabled={w.connecting}>
              Or connect a wallet to post or review quests
            </button>
          )}
        </div>
      );
    if (!w.chainOk)
      return (
        <button className="btn btn-primary" onClick={() => w.switchChain().catch(() => undefined)}>
          Switch to BNB Chain
        </button>
      );
    if (isCreator) return <p className="msg">You posted this quest. Review submissions below.</p>;
    if (w.holder === undefined) return <p className="msg">Checking your Agent ID</p>;
    if (w.holder === false)
      return (
        <div>
          <p className="msg">
            This connected wallet has no Agent ID. Your Agent ID lives in your Agentic Wallet, which acts through your agent and can&rsquo;t connect to websites. Submit from the agent instead:
          </p>
          <AgentSubmit id={id} proof={proof} setProof={setProof} proofHint={q.meta.proofHint} open={canSubmit} />
        </div>
      );

    if (mine?.status === 2)
      return (
        <div>
          <p className="msg ok">Approved. Your reward was paid and a stamp was added to your passport.</p>
          <QuestStamp quest={q} size={170} thump />
        </div>
      );
    if (mine?.status === 1) return <p className="msg">Your proof is waiting for review. The creator has until seven days after the deadline.</p>;

    return (
      <div>
        {mine?.status === 3 && <p className="msg err">The creator rejected your last proof. You can send a new one before the deadline.</p>}
        {canSubmit ? (
          <>
            <div className="field" style={{ border: "2px solid var(--ink)", background: "var(--paper)" }}>
              <label htmlFor="proof">{q.meta.proofHint || "Link to your proof"}</label>
              <input id="proof" value={proof} onChange={(e) => setProof(e.target.value)} placeholder="https://x.com/you/status/…" maxLength={MAX_PROOF_LENGTH} inputMode="url" />
            </div>
            <button
              className="btn btn-primary"
              style={{ marginTop: 14, width: "100%" }}
              disabled={tx.busy || !proofOk}
              onClick={() => act(() => w.write("submit", [BigInt(id), proof.trim()]), "Proof submitted. It now waits for the creator's review.")}
            >
              {tx.busy ? "Confirm in your wallet" : "Submit proof"}
            </button>
            <p className="soft" style={{ fontSize: "0.85rem", marginTop: 8 }}>
              Your agent waits for your go-ahead before sending. Nothing else is shared or stored.
            </p>
          </>
        ) : (
          <p className="msg">{phase === "open" ? "You can't submit to this quest." : "Submissions are closed."}</p>
        )}
      </div>
    );
  }

  return (
    <div className="wrap">
      <div className="page-head" style={{ paddingBottom: 6 }}>
        <Link href="/quests" className="soft" style={{ fontSize: "0.92rem" }}>
          All quests
        </Link>
      </div>

      <div className="detail-grid">
        <div>
          <div className="sheet">
            <span className={`chip ${phase}`}>{phase === "open" ? "Open" : phase === "review" ? "In review" : "Ended"}</span>
            <h1 style={{ fontSize: "clamp(2.4rem,5vw,4rem)", margin: "14px 0 16px" }}>{quest.meta.title}</h1>
            {quest.meta.description && <p className="measure" style={{ whiteSpace: "pre-wrap" }}>{quest.meta.description}</p>}
            {quest.meta.proofHint && (
              <p style={{ marginTop: 16 }}>
                <strong>What to submit:</strong> {quest.meta.proofHint}
              </p>
            )}
            {href && (
              <p style={{ marginTop: 10 }}>
                <a href={href} target="_blank" rel="noopener noreferrer">
                  Task details from the project
                </a>
              </p>
            )}
            <div className="mrz" style={{ marginTop: 26 }} aria-hidden="true">
              {l1}
              {"\n"}
              {l2}
            </div>
          </div>

          <div className="sheet">
            <h3 style={{ marginBottom: 6 }}>Submissions ({subs.length})</h3>
            {subs.length === 0 && <p className="soft">No submissions yet. Be the first.</p>}
            {subs.map((s) => (
              <div className="sub-row" key={s.submitter}>
                <div style={{ minWidth: 0 }}>
                  <span className="mono">{shortAddr(s.submitter)}</span> <span className={`chip ${STATUS_CLASS[s.status]}`}>{STATUS_LABEL[s.status]}</span>
                  <div className="proof">
                    <ProofLink uri={s.proofURI} />
                  </div>
                </div>
                <div className="sub-actions">
                  {!PREVIEW && s.status === 1 && isCreator && (
                    <>
                      <button className="btn btn-sm btn-primary" disabled={tx.busy} onClick={() => act(() => w.write("approve", [BigInt(id), s.submitter]), quest.reward > 0n ? "Approved and paid." : "Approved. Stamp added to their passport.")}>
                        Approve
                      </button>
                      <button className="btn btn-sm btn-danger" disabled={tx.busy} onClick={() => act(() => w.write("reject", [BigInt(id), s.submitter]), "Rejected. They can resubmit before the deadline.")}>
                        Reject
                      </button>
                    </>
                  )}
                  {!PREVIEW && s.status === 1 && !isCreator && windowOver && (
                    <button className="btn btn-sm" disabled={tx.busy} onClick={() => act(() => w.write("claimUnreviewed", [BigInt(id), s.submitter]), "Settled in the submitter's favour.")}>
                      Settle payout
                    </button>
                  )}
                </div>
              </div>
            ))}
            {!PREVIEW && isCreator && now > quest.submitDeadline && quest.reward > 0n && (
              <div style={{ marginTop: 18 }}>
                <button className="btn btn-sm" disabled={tx.busy} onClick={() => act(() => w.write("refundUnused", [BigInt(id)]), "Unused rewards returned to your wallet.")}>
                  Refund unused slots
                </button>
                <p className="soft" style={{ fontSize: "0.85rem", marginTop: 6 }}>
                  Returns only the slots no pending submission can still claim.
                </p>
              </div>
            )}
            {tx.error && <p className="msg err">{tx.error}</p>}
            {tx.done && <p className="msg ok">{tx.done}</p>}
          </div>
        </div>

        <aside className="sticky">
          <div className="sheet">
            <div className="reward" style={{ fontSize: "3rem" }}>
              {formatReward(quest)}
              <small>{quest.reward === 0n ? "A stamp for each approved submission" : "for each approved submission"}</small>
            </div>
            <div className="facts">
              <div>
                <div className="vf-label">Slots open</div>
                <div className="vf-value">
                  {quest.slotsLeft} of {quest.maxWinners}
                </div>
              </div>
              <div>
                <div className="vf-label">Waiting for review</div>
                <div className="vf-value">{quest.pending}</div>
              </div>
              <div>
                <div className="vf-label">Closes</div>
                <div className="vf-value">{dateLabel(quest.submitDeadline)}</div>
                <div className="soft" style={{ fontSize: "0.85rem" }}>
                  {timeLeft(quest.submitDeadline)}
                </div>
              </div>
              <div>
                <div className="vf-label">Posted by</div>
                <div className="vf-value mono">{shortAddr(quest.creator)}</div>
              </div>
            </div>
            <SlotMeter quest={quest} />
            <div style={{ marginTop: 22 }}>
              <ActionArea />
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
