import "./shuffle.css";
import type { Participant } from "../../game/session";
import { useLayoutEffect, useRef, useSyncExternalStore, type CSSProperties } from "react";

import { ShuffleParcel } from "./ShuffleParcel";
import robin from "../../assets/post-robin.svg?inline";

export const shuffleDuration = 4900;
const portraitStage = window.matchMedia("(max-width: 600px)");

function subscribeToStage(resize: () => void) {
  portraitStage.addEventListener("change", resize);
  return () => portraitStage.removeEventListener("change", resize);
}

function EnvelopeLabel({ name }: { name: string }) {
  const label = useRef<SVGTextElement>(null);
  useLayoutEffect(() => {
    const text = label.current!;
    // The envelope is 140 SVG units wide; keep 11 units clear at each edge.
    const fits = (candidate: string) => {
      text.textContent = candidate;
      return text.getComputedTextLength() <= 118;
    };
    if (fits(name)) return;
    const words = name.split(" ").slice(0, 4);
    while (words.length) {
      if (fits(words.join(" ") + "…")) return;
      words.pop();
    }
    const first = name.split(" ")[0];
    const letters =
      typeof Intl.Segmenter === "function"
        ? Array.from(
            new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(
              first,
            ),
            (part) => part.segment,
          )
        : Array.from(first);
    const prefix = letters.slice(0, 4);
    while (prefix.length && !fits(prefix.join("") + "…")) prefix.pop();
    if (!prefix.length) text.textContent = "…";
  }, [name]);
  return <text ref={label} textAnchor="middle" y="13" fontSize="17" />;
}

// All coordinates come from public roster order, independently of the draw.
export function DrawShuffle({
  roster,
}: {
  roster: readonly Participant[];
}) {
  const compact = useSyncExternalStore(subscribeToStage, () => portraitStage.matches);
  const width = compact ? 410 : 660;
  const height = compact ? 348 : 300;
  const columns = Math.ceil(Math.sqrt(roster.length * (compact ? 1 : 1.75)));
  const rows = Math.ceil(roster.length / columns);
  const scale = Math.min(1, (width - 32) / (columns * 161), (height - 40) / (rows * 103));

  return (
    <div
      className="shuffle-scene"
      style={{ "--shuffle-duration": shuffleDuration + "ms" } as CSSProperties}
    >
      <h1 role="status">Shuffling your envelopes…</h1>
      <svg className="shuffle-table" viewBox={`0 0 ${width} ${height}`} aria-hidden="true">
        <defs>
          <pattern
            id="parcel-print"
            width="16"
            height="16"
            patternUnits="userSpaceOnUse"
            patternTransform="rotate(12)"
          >
            <path
              d="M5 2v6m-3-3h6m-5-2 4 4m-4 0 4-4"
              stroke="#f2cf98"
              strokeWidth=".8"
              opacity=".65"
            />
            <circle cx="13" cy="12" r="1" fill="#e8c894" />
          </pattern>
          <linearGradient id="shuffle-paper" x2=".8" y2="1">
            <stop stopColor="#fff9e9" />
            <stop offset="1" stopColor="#ebd8b4" />
          </linearGradient>
          <linearGradient id="shuffle-seal" x2=".8" y2="1">
            <stop stopColor="#c37859" />
            <stop offset="1" stopColor="#873c33" />
          </linearGradient>
          <radialGradient id="parcel-light">
            <stop stopColor="#f8d595" stopOpacity=".46" />
            <stop offset=".45" stopColor="#e9bc75" stopOpacity=".18" />
            <stop offset="1" stopColor="#e9bc75" stopOpacity="0" />
          </radialGradient>
          <path id="shuffle-star" d="M0-7Q1-1 6 0Q1 1 0 7Q-1 1-6 0Q-1-1 0-7Z" />
        </defs>
        <g transform={`translate(${width / 2} ${height / 2})`}>
          <ellipse className="parcel-light" cy="-9" rx="112" ry="62" fill="url(#parcel-light)" />
          <g className="shuffle-orbit" fill="none" transform={`scale(${width / 660} 1)`}>
            <path
              id="ribbon-route"
              pathLength="1"
              d="M-310 74C-245 96-203-128-43-80S109 120 228 54 226-101 114-64-30 59-140 40-190-36-98-33 25 56 10 64"
            />
            <use
              href="#ribbon-route"
              stroke="#e3be7d"
              strokeWidth="1.25"
              className="ribbon-trail"
            />
            <use
              href="#ribbon-route"
              stroke="#ecd29b"
              strokeWidth="3"
              className="ribbon-tip"
            />
          </g>
          <g className="parcel-mouth">
            <path
              d="m-69 4 62-17L67 5 4 22Z"
              fill="#57372c"
              stroke="#d59570"
              strokeWidth="2"
            />
          </g>
          {roster.map(({ id, name }, i) => {
            const row = Math.floor(i / columns);
            const rowLength = Math.min(columns, roster.length - row * columns);
            const x = ((i % columns) - (rowLength - 1) / 2) * 161 * scale;
            const y = (row - (rows - 1) / 2) * 103 * scale;
            // Alternate sides and vary the radius so the envelopes weave past one another.
            const side = i % 2 === 0 ? -1 : 1;
            const lane = ((i * 7) % 17) / 16;
            const reach = width * (.22 + .09 * lane);
            const crest = 45 + 42 * lane;
            const route = [
              `M ${x} ${y}`,
              `C ${x} ${y - 30} ${side * (reach - 26)} ${-crest - 26} ${side * reach} ${-crest}`,
              `S ${side * (reach + 22)} 94 ${side * reach * .47} 52`,
              `S ${-side * (reach - 48)} ${-crest - 24} ${-side * reach} ${-crest + 12}`,
              `S ${-side * (reach - 30)} 89 ${-side * 51} 40`,
              "S 6 -55 0 22",
            ].join(" ");
            const style = {
              "--flight-path": `path("${route}")`,
              "--letter-delay": (i / (roster.length - 1)) * 350 + "ms",
              "--home-x": x + "px",
              "--home-y": y + "px",
              "--size": scale,
              "--tilt": ((i % 3) - 1) * 5 + "deg",
              "--bank": side * (11 + 6 * lane) + "deg",
            } as CSSProperties;
            return (
              <g key={id} className="shuffle-mail" style={style}>
                <rect
                  x="-70"
                  y="-39"
                  width="140"
                  height="84"
                  rx="5"
                  fill="#102e25"
                  opacity=".35"
                />
                <rect
                  x="-70"
                  y="-42"
                  width="140"
                  height="84"
                  rx="5"
                  fill="url(#shuffle-paper)"
                  stroke="#bba37a"
                />
                <g className="shuffle-address">
                  <path d="M-60-30h34m-34 5h21" stroke="#c6af86" />
                  <rect
                    x="43"
                    y="-33"
                    width="17"
                    height="21"
                    rx="1"
                    fill="#83977a"
                    stroke="#627b62"
                    strokeDasharray="2 1"
                  />
                  <use
                    href="#shuffle-star"
                    transform="translate(51.5 -23) scale(.7)"
                    fill="#fcf0cb"
                  />
                  <EnvelopeLabel name={name} />
                  <path d="M-30 22h60" stroke="#c5ad85" />
                </g>
                <g className="shuffle-back">
                  <path
                    d="m-67-39 67 51 67-51m-134 78 44-39m90 39-44-39"
                    fill="none"
                    stroke="#c3af86"
                    strokeWidth="1.5"
                  />
                  <circle
                    cy="6"
                    r="12"
                    fill="url(#shuffle-seal)"
                    stroke="#d09871"
                    strokeWidth="2"
                  />
                  <use
                    href="#shuffle-star"
                    transform="translate(0 6) scale(.9)"
                    fill="#f4d59a"
                  />
                </g>
              </g>
            );
          })}
          <ShuffleParcel />
          <g className="shuffle-courier">
            <image href={robin} x="0" y="-72" width="106" height="76" />
          </g>
          <g className="shuffle-sparks" fill="#ffe2a1">
            {[[-80, -17, .8], [-55, -61, .52], [0, -81, .7], [73, -52, .55], [99, -8, .9], [-92, 17, .42]].map(([x, y, size], i) => (
              <g key={i} transform={`translate(${x} ${y}) scale(${size})`}>
                <use href="#shuffle-star" style={{ animationDelay: `${i * 24}ms` }} />
              </g>
            ))}
          </g>
        </g>
      </svg>
    </div>
  );
}
