"use client";

import { useId } from "react";
import { formatReward, pad4 } from "../lib/format";
import type { Quest } from "../lib/types";

export type StampKind = "round" | "rect" | "hex";

type Props = {
  kind?: StampKind;
  color?: string;
  /** text along the top (round) or the top line (rect/hex) */
  ring?: string;
  /** text along the bottom (round) or the bottom line (rect/hex) */
  sub?: string;
  label: string;
  rotate?: number;
  size?: number;
  seed?: number;
  thump?: boolean;
  className?: string;
};

function hexPoints(r: number) {
  return Array.from({ length: 6 }, (_, i) => {
    const a = (Math.PI / 3) * i;
    return `${(100 + r * Math.cos(a)).toFixed(1)},${(100 + r * Math.sin(a)).toFixed(1)}`;
  }).join(" ");
}

/** A rubber stamp drawn in SVG, with rough ink edges. */
export function Stamp({ kind = "round", color = "#2740c4", ring = "", sub = "", label, rotate = 0, size = 170, seed = 3, thump = false, className = "" }: Props) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const fid = `ink${uid}`;
  const top = `top${uid}`;
  const bot = `bot${uid}`;
  const labelSize = label.length > 9 ? 22 : label.length > 6 ? 27 : 38;

  return (
    <svg
      className={`stamp ${thump ? "thump" : ""} ${className}`}
      style={{ ["--r" as string]: `${rotate}deg`, width: size, height: size, color }}
      viewBox="0 0 200 200"
      role="img"
      aria-label={`${label} stamp${ring ? `, ${ring}` : ""}`}
    >
      <defs>
        <filter id={fid} x="-10%" y="-10%" width="120%" height="120%">
          <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" seed={seed} result="noise" />
          <feDisplacementMap in="SourceGraphic" in2="noise" scale="2.4" result="warped" />
          <feColorMatrix in="noise" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  -3.1 0 0 0 2.35" result="speckle" />
          <feComposite in="warped" in2="speckle" operator="in" />
        </filter>
        <path id={top} d="M 30,100 A 70,70 0 0 1 170,100" />
        <path id={bot} d="M 18,100 A 82,82 0 0 0 182,100" />
      </defs>

      <g filter={`url(#${fid})`} fill="none" stroke="currentColor" strokeLinejoin="round">
        {kind === "round" && (
          <>
            <circle cx="100" cy="100" r="94" strokeWidth="5" />
            <circle cx="100" cy="100" r="86" strokeWidth="1.6" />
            <circle cx="100" cy="100" r="58" strokeWidth="2" />
            <text fill="currentColor" stroke="none" fontFamily="var(--display)" fontWeight="800" fontSize="15" letterSpacing="2.2" textAnchor="middle">
              <textPath href={`#${top}`} startOffset="50%">
                {ring}
              </textPath>
            </text>
            <text fill="currentColor" stroke="none" fontFamily="var(--display)" fontWeight="800" fontSize="14" letterSpacing="2.4" textAnchor="middle">
              <textPath href={`#${bot}`} startOffset="50%">
                {sub}
              </textPath>
            </text>
          </>
        )}

        {kind === "rect" && (
          <>
            <rect x="8" y="44" width="184" height="112" rx="9" strokeWidth="5" />
            <rect x="16" y="52" width="168" height="96" rx="5" strokeWidth="1.6" />
            <text x="100" y="74" fill="currentColor" stroke="none" fontFamily="var(--display)" fontWeight="800" fontSize="15" letterSpacing="2" textAnchor="middle">
              {ring}
            </text>
            <text x="100" y="140" fill="currentColor" stroke="none" fontFamily="var(--display)" fontWeight="800" fontSize="14" letterSpacing="2" textAnchor="middle">
              {sub}
            </text>
          </>
        )}

        {kind === "hex" && (
          <>
            <polygon points={hexPoints(94)} strokeWidth="5" />
            <polygon points={hexPoints(84)} strokeWidth="1.6" />
            <text x="100" y="62" fill="currentColor" stroke="none" fontFamily="var(--display)" fontWeight="800" fontSize="14" letterSpacing="2" textAnchor="middle">
              {ring}
            </text>
            <text x="100" y="146" fill="currentColor" stroke="none" fontFamily="var(--display)" fontWeight="800" fontSize="14" letterSpacing="2" textAnchor="middle">
              {sub}
            </text>
          </>
        )}

        <text
          x="100"
          y={kind === "round" ? 112 : 111}
          fill="currentColor"
          stroke="none"
          fontFamily="var(--display)"
          fontWeight="800"
          fontSize={labelSize}
          letterSpacing="1.5"
          textAnchor="middle"
        >
          {label}
        </text>
      </g>
    </svg>
  );
}

const INKS = ["#2740c4", "#7a2c8f", "#12805c"];
const KINDS: StampKind[] = ["round", "rect", "hex"];

/** Every quest gets its own recognisable stamp, derived from its id. */
export function QuestStamp({ quest, size = 180, thump = false }: { quest: Quest; size?: number; thump?: boolean }) {
  const k = KINDS[quest.id % 3];
  const title = quest.meta.title.toUpperCase().replace(/[^A-Z0-9 ]/g, "").slice(0, k === "round" ? 15 : 14);
  return (
    <Stamp
      kind={k}
      color={INKS[(quest.id + 1) % 3]}
      ring={k === "round" ? title : formatReward(quest).toUpperCase()}
      sub={k === "round" ? `QUEST ${pad4(quest.id)}` : title}
      label="APPROVED"
      rotate={((quest.id * 37) % 23) - 11}
      seed={(quest.id % 7) + 2}
      size={size}
      thump={thump}
    />
  );
}
