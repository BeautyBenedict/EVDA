"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { QuestStamp } from "../../components/Stamp";
import { fetchPassport } from "../../lib/chain";
import { PREVIEW } from "../../lib/config";
import { shortAddr } from "../../lib/format";
import { fit44 } from "../../lib/mrz";
import { SAMPLE_HOLDER } from "../../lib/preview";
import { useWallet } from "../../lib/wallet";
import type { Passport } from "../../lib/types";

export default function PassportPage() {
  const w = useWallet();
  const [data, setData] = useState<Passport>();
  const sample = PREVIEW && !w.address;
  const target = w.address ?? (PREVIEW ? SAMPLE_HOLDER : undefined);

  useEffect(() => {
    setData(undefined);
    if (!target) return;
    let live = true;
    fetchPassport(target).then((p) => live && setData(p)).catch(() => undefined);
    return () => {
      live = false;
    };
  }, [target]);

  if (!target) {
    return (
      <div className="wrap">
        <div className="page-head">
          <h1>Your passport</h1>
          <p className="soft measure" style={{ marginBottom: 20 }}>
            Connect the wallet that holds your Agent ID to see your stamps.
          </p>
          {w.hasProvider ? (
            <button className="btn btn-primary" onClick={() => w.connect().catch(() => undefined)} disabled={w.connecting}>
              Connect wallet
            </button>
          ) : (
            <p className="msg">Open EVDA inside your wallet&rsquo;s browser to connect.</p>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="wrap">
      <div className="page-head">
        <h1>{sample ? "Sample passport" : "Your passport"}</h1>
        <p className="soft measure">Every approved quest adds a stamp to your address. Agent IDs can&rsquo;t be transferred, so the record stays with you.</p>
      </div>

      <div style={{ paddingBottom: 90 }}>
        <div style={{ maxWidth: 760 }}>
        <div className="idcard">
          <div className="holo" aria-hidden="true">
            <svg viewBox="0 0 64 64" fill="none" stroke="#0f2233" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="32" cy="24" r="10" />
              <path d="M12 56c2-12 10-18 20-18s18 6 20 18" />
            </svg>
          </div>
          <div>
            <div className="visa-fields">
              <div>
                <div className="vf-label">Wallet</div>
                <div className="vf-value mono">{sample ? "Sample wallet" : shortAddr(target)}</div>
              </div>
              <div style={{ display: "flex", gap: 32, flexWrap: "wrap" }}>
                <div>
                  <div className="vf-label">Agent ID</div>
                  <div className="vf-value">{data ? (sample || data.holder ? (sample ? "Held (sample)" : "Held") : "None found") : "Checking"}</div>
                </div>
                <div>
                  <div className="vf-label">Stamps</div>
                  <div className="vf-value big">{data ? data.stamps : "-"}</div>
                </div>
              </div>
            </div>
            <div className="mrz" style={{ marginTop: 20 }} aria-hidden="true">
              {fit44("EVDA<<PASSPORT<<AGENTID<<HOLDER")}
              {"\n"}
              {fit44(`STAMPS<<${data?.stamps ?? 0}<<${target.slice(2, 14)}`)}
            </div>
          </div>
        </div>

        </div>

        {data && data.holder === false && !sample && (
          <p className="msg err" style={{ marginTop: 20 }}>
            This wallet has no Agent ID, so it can&rsquo;t submit to quests. Claim one in the Binance app under Wallet, then the Agent ID banner.
          </p>
        )}

        {data && data.quests.length > 0 ? (
          <div className="stamp-grid">
            {data.quests.map((q, i) => (
              <div className="stamp-cell" key={`${q.id}-${i}`}>
                <Link href={`/quests/${q.id}`} aria-label={`Quest ${q.meta.title}`}>
                  <QuestStamp quest={q} size={180} />
                </Link>
              </div>
            ))}
          </div>
        ) : (
          data && (
            <div className="stamp-empty">
              <h3 style={{ marginBottom: 6 }}>No stamps yet.</h3>
              <p className="soft" style={{ marginBottom: 16 }}>
                Complete a quest and your first stamp lands here.
              </p>
              <Link href="/quests" className="btn btn-primary">
                Browse quests
              </Link>
            </div>
          )
        )}
      </div>
    </div>
  );
}
