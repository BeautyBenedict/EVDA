"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { formatEther, parseEther } from "viem";
import { encodeMeta } from "../../lib/metadata";
import { MAX_METADATA_LENGTH, PREVIEW, ZERO } from "../../lib/config";
import { trimNumber } from "../../lib/format";
import { useTx } from "../../lib/useTx";
import { useWallet } from "../../lib/wallet";

function defaultDeadline() {
  const d = new Date(Date.now() + 3 * 24 * 3600 * 1000);
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 16);
}

export default function CreatePage() {
  const w = useWallet();
  const tx = useTx();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [proofHint, setProofHint] = useState("");
  const [link, setLink] = useState("");
  const [reward, setReward] = useState("0.002");
  const [winners, setWinners] = useState("5");
  const [deadline, setDeadline] = useState(defaultDeadline);
  const [created, setCreated] = useState(false);

  const calc = useMemo(() => {
    let rewardWei = 0n;
    let bad: string | undefined;
    try {
      rewardWei = reward.trim() === "" ? 0n : parseEther(reward.trim());
    } catch {
      bad = "Enter the reward as a number, like 0.01.";
    }
    const n = Number(winners);
    if (!Number.isInteger(n) || n < 1 || n > 10000) bad = bad ?? "Winners must be a whole number from 1 to 10,000.";
    const ts = Math.floor(new Date(deadline).getTime() / 1000);
    if (!ts || ts <= Math.floor(Date.now() / 1000) + 300) bad = bad ?? "Pick a deadline at least a few minutes from now.";
    if (title.trim().length < 4) bad = bad ?? "Give the quest a title.";
    if (description.trim().length < 10) bad = bad ?? "Describe the task so people know what to do.";
    const uri = encodeMeta({ title: title.trim(), description: description.trim(), link: link.trim() || undefined, proofHint: proofHint.trim() || undefined });
    if (uri.length > MAX_METADATA_LENGTH) bad = bad ?? "The description is too long to store on-chain. Shorten it a little.";
    if (link.trim() && !/^https?:\/\//i.test(link.trim())) bad = bad ?? "The link must start with https://";
    const total = n >= 1 && n <= 10000 ? rewardWei * BigInt(n) : 0n;
    return { rewardWei, n, ts, uri, total, bad, used: uri.length };
  }, [reward, winners, deadline, title, description, link, proofHint]);

  async function submit() {
    const ok = await tx.run(
      () => w.write("createQuest", [ZERO, calc.rewardWei, calc.n, BigInt(calc.ts), calc.uri], calc.total),
      "Quest posted. The reward is now locked in the contract.",
    );
    if (ok) setCreated(true);
  }

  const totalLabel = calc.total === 0n ? "No reward locked" : `${trimNumber(formatEther(calc.total))} BNB`;

  return (
    <div className="wrap">
      <div className="page-head">
        <h1>Post a quest</h1>
        <p className="soft measure">Describe the task and lock the reward. Agent ID holders submit proof, you review, and approvals pay out from the locked amount.</p>
      </div>

      <div style={{ maxWidth: 860, paddingBottom: 90 }}>
        <div className="form-grid">
          <div className="field full">
            <label htmlFor="title">Quest title</label>
            <input id="title" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={80} placeholder="Write a thread on what confused you in onboarding" />
          </div>
          <div className="field full">
            <label htmlFor="desc">What should people do?</label>
            <textarea id="desc" value={description} onChange={(e) => setDescription(e.target.value)} maxLength={420} placeholder="Be specific about what counts. Say what you will reject." />
            <p className="hint">
              Stored on-chain forever. {calc.used} of {MAX_METADATA_LENGTH} characters used.
            </p>
          </div>
          <div className="field">
            <label htmlFor="hint">What to submit</label>
            <input id="hint" value={proofHint} onChange={(e) => setProofHint(e.target.value)} maxLength={80} placeholder="Link to your X post" />
          </div>
          <div className="field half-last">
            <label htmlFor="link">Task details link (optional)</label>
            <input id="link" value={link} onChange={(e) => setLink(e.target.value)} maxLength={120} placeholder="https://" inputMode="url" />
          </div>
          <div className="field">
            <label htmlFor="reward">Reward per approved submission (BNB)</label>
            <input id="reward" value={reward} onChange={(e) => setReward(e.target.value)} inputMode="decimal" />
            <p className="hint">Enter 0 for a stamp-only quest. Nothing is locked.</p>
          </div>
          <div className="field half-last">
            <label htmlFor="winners">Number of winners</label>
            <input id="winners" value={winners} onChange={(e) => setWinners(e.target.value)} inputMode="numeric" />
          </div>
          <div className="field full">
            <label htmlFor="deadline">Submissions close</label>
            <input id="deadline" type="datetime-local" value={deadline} onChange={(e) => setDeadline(e.target.value)} />
            <p className="hint">You then have seven days to review. After that, anyone can settle pending submissions in the submitter&rsquo;s favour.</p>
          </div>
          <div className="form-foot">
            <div>
              <div className="vf-label">You lock now</div>
              <div className="total">{totalLabel}</div>
            </div>
            <div style={{ minWidth: 240, flex: "1 1 240px" }}>
              {PREVIEW ? (
                <p className="msg" style={{ margin: 0 }}>
                  Posting opens once the contract is deployed.
                </p>
              ) : !w.address ? (
                <button className="btn btn-primary" style={{ width: "100%" }} onClick={() => w.connect().catch(() => undefined)} disabled={!w.hasProvider}>
                  {w.hasProvider ? "Connect wallet" : "Open in your wallet's browser"}
                </button>
              ) : !w.chainOk ? (
                <button className="btn btn-primary" style={{ width: "100%" }} onClick={() => w.switchChain().catch(() => undefined)}>
                  Switch to BNB Chain
                </button>
              ) : (
                <button className="btn btn-primary" style={{ width: "100%" }} disabled={tx.busy || !!calc.bad} onClick={submit}>
                  {tx.busy ? "Confirm in your wallet" : calc.total === 0n ? "Post quest" : `Post quest and lock ${totalLabel}`}
                </button>
              )}
            </div>
          </div>
        </div>

        {calc.bad && (title || description) && <p className="msg err">{calc.bad}</p>}
        {tx.error && <p className="msg err">{tx.error}</p>}
        {created && (
          <p className="msg ok">
            {tx.done} <Link href="/quests">See it on the board</Link>.
          </p>
        )}
        <p className="soft" style={{ marginTop: 22, fontSize: "0.92rem" }}>
          Rewards pay for completed work. Don&rsquo;t describe a quest as a way to earn passive income, and don&rsquo;t pay for contract interactions to inflate numbers. Both break the Agent ID hackathon rules and the spirit of this board.
        </p>
      </div>
    </div>
  );
}
