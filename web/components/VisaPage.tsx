"use client";

import { useEffect, useRef, useState } from "react";
import { Stamp } from "./Stamp";
import { fit44 } from "../lib/mrz";

/** The hero: a visa page with a hologram that follows the pointer, and a stamp that lands on it. */
export function VisaPage() {
  const ref = useRef<HTMLDivElement>(null);
  const [stamped, setStamped] = useState(false);
  const [round, setRound] = useState(0);

  useEffect(() => {
    const t = setTimeout(() => {
      setStamped(true);
      setRound(1);
    }, 1100);
    return () => clearTimeout(t);
  }, []);

  function onMove(e: React.PointerEvent<HTMLDivElement>) {
    const el = ref.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width;
    const py = (e.clientY - r.top) / r.height;
    el.style.setProperty("--mx", `${(px * 100).toFixed(0)}%`);
    el.style.setProperty("--my", `${(py * 100).toFixed(0)}%`);
    el.style.setProperty("--a", `${(px * 220).toFixed(0)}`);
    el.style.setProperty("--ry", `${((px - 0.5) * 7).toFixed(2)}deg`);
    el.style.setProperty("--rx", `${((0.5 - py) * 5).toFixed(2)}deg`);
  }

  function onLeave() {
    const el = ref.current;
    if (!el) return;
    el.style.setProperty("--ry", "0deg");
    el.style.setProperty("--rx", "0deg");
  }

  function restamp() {
    setStamped(true);
    setRound((n) => n + 1);
  }

  return (
    <div className="visa-stage">
      <div
        ref={ref}
        className="visa"
        onPointerMove={onMove}
        onPointerLeave={onLeave}
        onClick={restamp}
        role="button"
        tabIndex={0}
        aria-label="Sample visa page. Activate to stamp it again."
        onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && restamp()}
      >
        <div className="visa-top">
          <strong>QUEST VISA</strong>
          <span className="mono">EVDA / BNB CHAIN</span>
        </div>

        <div className="visa-body">
          <div className="holo" aria-hidden="true">
            <svg viewBox="0 0 64 64" fill="none" stroke="#0f2233" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="32" cy="24" r="10" />
              <path d="M12 56c2-12 10-18 20-18s18 6 20 18" />
            </svg>
          </div>

          <div className="visa-fields">
            <div>
              <div className="vf-label">Holder</div>
              <div className="vf-value big">yourname.ai</div>
            </div>
            <div>
              <div className="vf-label">Quest</div>
              <div className="vf-value">Write a thread on what confused you in onboarding</div>
            </div>
            <div style={{ display: "flex", gap: 28 }}>
              <div>
                <div className="vf-label">Reward</div>
                <div className="vf-value">0.015 BNB</div>
              </div>
              <div>
                <div className="vf-label">Status</div>
                <div className="vf-value" aria-live="polite">
                  {stamped ? "Approved" : "Waiting for review"}
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="mrz" aria-hidden="true">
          {fit44("EVDA<<QUEST<<0001<<AGENTID<<HOLDER")}
          {"\n"}
          {fit44("0P015<<W20<<S17<<P14<<ONE<WALLET<ONE<ENTRY")}
        </div>

        {stamped && (
          <div className="stamp" style={{ position: "absolute", right: "1%", bottom: "2%", mixBlendMode: "multiply" }}>
            <Stamp key={round} kind="round" color="#2740c4" ring="AGENT ID VERIFIED" sub="PAID FROM ESCROW" label="APPROVED" rotate={-12} size={150} seed={5} thump />
          </div>
        )}
      </div>
      <p className="visa-hint">This page is an illustration. Move over it, or tap it to stamp it again.</p>
    </div>
  );
}
