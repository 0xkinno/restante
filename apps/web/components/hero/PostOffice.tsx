// The hero: an isometric post office of pigeonholes drawn as a full-width scene that sits behind the headline.
// Every object stays in the right part of the frame; only the floor grid and a faint route reach under the text.
// A 10 second loop plays the real sequence: Ifeoma's envelope flies into a pigeonhole and waits, Mama's dark
// phone wakes, the envelope flies on to her, and the postmark lands. Reduced motion shows the waiting frame.
"use client";
import { useEffect, useRef } from "react";
import { useReducedMotion } from "framer-motion";
type V = [number, number, number];
const U = 80, OX = 1085, OY = 300;
const P = ([x, y, z]: V): [number, number] => [OX + (x - y) * 0.866 * U, OY + (x + y) * 0.5 * U - z * U];
const pts = (vs: V[]) => vs.map((v) => P(v).map((n) => n.toFixed(1)).join(",")).join(" ");
const f = (n: number) => n.toFixed(1);

function Box({ x, y, z = 0, w, d, h, top, left, right, stroke = "var(--ink)", id, filter }: {
  x: number; y: number; z?: number; w: number; d: number; h: number; top: string; left: string; right: string; stroke?: string; id?: string; filter?: string;
}) {
  return (
    <g id={id} filter={filter}>
      <polygon points={pts([[x, y + d, z], [x + w, y + d, z], [x + w, y + d, z + h], [x, y + d, z + h]])} fill={left} stroke={stroke} strokeWidth="1" strokeLinejoin="round" />
      <polygon points={pts([[x + w, y, z], [x + w, y + d, z], [x + w, y + d, z + h], [x + w, y, z + h]])} fill={right} stroke={stroke} strokeWidth="1" strokeLinejoin="round" />
      <polygon points={pts([[x, y, z + h], [x + w, y, z + h], [x + w, y + d, z + h], [x, y + d, z + h]])} fill={top} stroke={stroke} strokeWidth="1" strokeLinejoin="round" />
    </g>
  );
}

function Envelope({ scale = 1, color = "var(--paper)" }: { scale?: number; color?: string }) {
  const w = 34 * scale, h = 22 * scale;
  return (
    <g transform={`translate(${-w / 2} ${-h / 2}) skewY(-8)`}>
      <rect width={w} height={h} rx={2.5} fill={color} stroke="var(--ink)" strokeWidth="1.3" />
      <path d={`M1 2 L${w / 2} ${h * 0.58} L${w - 1} 2`} fill="none" stroke="var(--ink)" strokeWidth="1.3" strokeLinejoin="round" />
    </g>
  );
}

const PITCH = 1.12, S = 0.84, H = 0.62, M = 0.3, COLS = 4, ROWS = 3;
const SW = M * 2 + COLS * PITCH - (PITCH - S), SD = M * 2 + ROWS * PITCH - (PITCH - S);
const LIT = { c: 2, r: 1 }, BRASS = { c: 0, r: 2 };
const cubeAt = (c: number, r: number): [number, number] => [M + c * PITCH, M + r * PITCH];
const LOOP = "10s";

/** `crop` frames only the objects, for small screens where the scene sits under the text instead of behind it. */
export function PostOffice({ returnsLabel = "returns fri 18:40", crop = false }: { returnsLabel?: string; crop?: boolean }) {
  const ref = useRef<SVGSVGElement>(null);
  const reduce = useReducedMotion();
  // reduced motion: hold the frame where the envelope waits in its pigeonhole and Mama's phone is still off
  useEffect(() => { const el = ref.current; if (!el) return; if (reduce) { el.pauseAnimations(); el.setCurrentTime(3.5); } else el.unpauseAnimations(); }, [reduce]);
  const cells: { c: number; r: number }[] = [];
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) cells.push({ c, r });
  cells.sort((a, b) => a.c + a.r - (b.c + b.r) || a.r - b.r);
  const [lx, ly] = cubeAt(LIT.c, LIT.r);
  const litTop = P([lx + S / 2, ly + S / 2, H]);
  const [bx, by] = cubeAt(BRASS.c, BRASS.r);
  const brassTop = P([bx + S / 2, by + S / 2, H]);
  // phones lie flat on the floor: Ifeoma's above left of the counter, Mama's to the right
  const LPH = { x: -2.5, y: -1.7, w: 1.15, d: 2.0 }, RPH = { x: SW + 1.25, y: 0.9, w: 1.15, d: 2.0 };
  const lScreen = P([LPH.x + LPH.w / 2, LPH.y + LPH.d / 2, 0.12]);
  const rScreen = P([RPH.x + RPH.w / 2, RPH.y + RPH.d / 2, 0.12]);
  const centre = P([SW / 2, SD / 2, 0]);
  const inPath = `M${f(lScreen[0])} ${f(lScreen[1] - 10)} C ${f(lScreen[0] + 60)} ${f(lScreen[1] - 120)}, ${f(litTop[0] - 40)} ${f(litTop[1] - 150)}, ${f(litTop[0])} ${f(litTop[1] - 8)}`;
  const outPath = `M${f(litTop[0])} ${f(litTop[1] - 8)} C ${f(litTop[0] + 70)} ${f(litTop[1] - 160)}, ${f(rScreen[0] - 10)} ${f(rScreen[1] - 170)}, ${f(rScreen[0])} ${f(rScreen[1] - 10)}`;
  const screen = (o: typeof LPH) => pts([[o.x + 0.1, o.y + 0.14, 0.121], [o.x + o.w - 0.1, o.y + 0.14, 0.121], [o.x + o.w - 0.1, o.y + o.d - 0.14, 0.121], [o.x + 0.1, o.y + o.d - 0.14, 0.121]]);

  // floor grid: iso lines across the whole frame, faded out towards the text by a mask
  const grid: string[] = [];
  for (let i = -16; i <= 16; i++) { grid.push(`M${f(P([i, -14, -0.32])[0])} ${f(P([i, -14, -0.32])[1])} L${f(P([i, 14, -0.32])[0])} ${f(P([i, 14, -0.32])[1])}`); grid.push(`M${f(P([-16, i, -0.32])[0])} ${f(P([-16, i, -0.32])[1])} L${f(P([16, i, -0.32])[0])} ${f(P([16, i, -0.32])[1])}`); }

  return (
    <svg ref={ref} id={crop ? "hero-svg-crop" : "hero-svg"} viewBox={crop ? "780 60 800 720" : "0 0 1600 900"} preserveAspectRatio={crop ? "xMidYMid meet" : "xMaxYMid meet"}
      className={crop ? "h-auto w-full" : "h-full w-full"} role="img"
      aria-label="An isometric post office of pigeonholes. A lit phone sends an envelope into a glowing pigeonhole, where it waits. A dark phone, switched off, wakes; the envelope flies on to it and is stamped delivered.">
      <defs>
        <filter id="glow" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="9" result="b" />
          <feFlood floodColor="var(--fiber-glow)" floodOpacity=".75" /><feComposite in2="b" operator="in" result="g" />
          <feMerge><feMergeNode in="g" /><feMergeNode in="SourceGraphic" /></feMerge>
        </filter>
        <radialGradient id="halo" cx="50%" cy="50%" r="50%">
          <stop offset="0" stopColor="var(--fiber-glow)" stopOpacity=".26" /><stop offset="1" stopColor="var(--fiber-glow)" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="gridFade" cx={f(centre[0] / 1600)} cy={f(centre[1] / 900)} r=".62">
          <stop offset="0" stopColor="#fff" stopOpacity="1" /><stop offset=".55" stopColor="#fff" stopOpacity=".55" /><stop offset="1" stopColor="#fff" stopOpacity="0" />
        </radialGradient>
        <mask id="gridMask"><rect width="1600" height="900" fill="url(#gridFade)" /></mask>
        <path id="route-in" d={inPath} /><path id="route-out" d={outPath} />
      </defs>

      <g mask="url(#gridMask)" stroke="var(--ink)" strokeOpacity=".09" strokeWidth="1" fill="none" aria-hidden>
        {grid.map((d, i) => <path key={i} d={d} />)}
      </g>
      <ellipse cx={centre[0]} cy={centre[1]} rx="420" ry="250" fill="url(#halo)" />
      {/* orbit rings under the counter */}
      <g fill="none" stroke="var(--fiber)" aria-hidden>
        <ellipse cx={centre[0]} cy={centre[1] + 18} rx="372" ry="214" strokeOpacity=".16" strokeDasharray="1 7" className="spin-slow" style={{ transformOrigin: `${centre[0]}px ${centre[1] + 18}px` }} />
        <ellipse cx={centre[0]} cy={centre[1] + 18} rx="300" ry="173" strokeOpacity=".1" />
      </g>

      {/* routes */}
      <path d={inPath} fill="none" stroke="var(--fiber)" strokeWidth="1.6" className="dash-flow" strokeDasharray="2 6" />
      <path d={outPath} fill="none" stroke="var(--ink)" strokeWidth="1.4" strokeDasharray="2 6" opacity=".35" />
      <path d={outPath} fill="none" stroke="var(--fiber)" strokeWidth="1.6" strokeDasharray="2 6" className="dash-flow" opacity="0">
        <animate attributeName="opacity" values="0;0;1;1;0" keyTimes="0;.5;.54;.92;1" dur={LOOP} repeatCount="indefinite" />
      </path>
      <circle cx={lScreen[0]} cy={lScreen[1] - 10} r="3.5" fill="var(--fiber)" />

      {/* the counter */}
      <g id="slab">
        <Box x={0} y={0} z={-0.32} w={SW} d={SD} h={0.32} top="var(--ink)" left="color-mix(in oklab, var(--ink) 82%, var(--fiber-glow))" right="color-mix(in oklab, var(--ink) 70%, black)" stroke="var(--ink)" />
        <polygon points={pts([[0, SD, -0.32], [SW, SD, -0.32], [SW, SD, -0.24], [0, SD, -0.24]])} fill="var(--fiber-glow)" opacity=".85" />
        <polygon points={pts([[SW, 0, -0.32], [SW, SD, -0.32], [SW, SD, -0.24], [SW, 0, -0.24]])} fill="var(--fiber-glow)" opacity=".55" />
      </g>
      <g id="pigeonholes">
        {cells.map(({ c, r }) => {
          const [x, y] = cubeAt(c, r);
          const lit = c === LIT.c && r === LIT.r, brass = c === BRASS.c && r === BRASS.r;
          return (
            <Box key={`${c}-${r}`} id={lit ? "cube-lit" : brass ? "cube-brass" : undefined} x={x} y={y} w={S} d={S} h={H}
              top={lit ? "var(--fiber-glow)" : brass ? "var(--brass-glow)" : "var(--paper)"}
              left={lit ? "color-mix(in oklab, var(--fiber-glow) 70%, var(--ink))" : "var(--paper-3)"}
              right={lit ? "color-mix(in oklab, var(--fiber-glow) 45%, var(--ink))" : "var(--paper-2)"}
              filter={lit ? "url(#glow)" : undefined} />
          );
        })}
      </g>
      <g id="brass-clock" transform={`translate(${f(brassTop[0])} ${f(brassTop[1] - 4)})`}>
        <ellipse rx="13" ry="7.5" fill="var(--paper)" stroke="var(--ink)" strokeWidth="1.2" />
        <path d="M0 0 L0 -5" stroke="var(--ink)" strokeWidth="1.3" strokeLinecap="round" />
        <path d="M0 0 L6 1.5" stroke="var(--ink)" strokeWidth="1.3" strokeLinecap="round">
          <animateTransform attributeName="transform" type="rotate" from="0" to="360" dur="6s" repeatCount="indefinite" />
        </path>
      </g>
      {/* the envelope at rest in its pigeonhole (the reduced motion frame) */}
      <g id="lit-envelope" transform={`translate(${f(litTop[0])} ${f(litTop[1] - 8)})`}>
        <Envelope scale={0.9} />
        <animate attributeName="opacity" values="0;0;1;1;0;0" keyTimes="0;.2;.22;.55;.57;1" dur={LOOP} repeatCount="indefinite" />
      </g>

      <g id="postmark" transform={`translate(${f(litTop[0] + 40)} ${f(litTop[1] - 150)})`}><g className="float">
        <circle r="26" fill="none" stroke="var(--fiber)" strokeWidth="2.2" />
        <circle r="18" fill="none" stroke="var(--fiber)" strokeWidth="1.4" />
        <path d="M-34 -6c6-4 11 4 17 0s11 4 17 0 11 4 17 0 11 4 17 0M-34 4c6-4 11 4 17 0s11 4 17 0 11 4 17 0 11 4 17 0" stroke="var(--fiber)" strokeWidth="1.4" fill="none" opacity=".8" />
        <circle cx="16" cy="-17" r="3.5" fill="var(--fiber-glow)" />
      </g></g>

      {/* Ifeoma's phone: lit */}
      <g id="phone-left">
        <Box x={LPH.x} y={LPH.y} w={LPH.w} d={LPH.d} h={0.12} top="var(--ink)" left="color-mix(in oklab, var(--ink) 80%, black)" right="color-mix(in oklab, var(--ink) 65%, black)" />
        <polygon points={screen(LPH)} fill="color-mix(in oklab, var(--fiber-glow) 55%, var(--paper))" />
      </g>

      {/* Mama's phone: dark, then it wakes */}
      <g id="phone-right">
        <Box x={RPH.x} y={RPH.y} w={RPH.w} d={RPH.d} h={0.12} top="var(--ink)" left="color-mix(in oklab, var(--ink) 80%, black)" right="color-mix(in oklab, var(--ink) 65%, black)" />
        <polygon points={screen(RPH)} fill="#050a14" />
        <polygon points={screen(RPH)} fill="color-mix(in oklab, var(--fiber-glow) 55%, var(--paper))" opacity="0">
          <animate attributeName="opacity" values="0;0;1;1;0" keyTimes="0;.48;.52;.94;1" dur={LOOP} repeatCount="indefinite" />
        </polygon>
        <g transform={`translate(${f(rScreen[0])} ${f(rScreen[1])}) scale(1 .58)`}>
          <circle r="11" fill="none" stroke="var(--postmark)" strokeWidth="2.4" strokeDasharray="52 18" strokeDashoffset="-9" />
          <path d="M0 -13 V-1" stroke="var(--postmark)" strokeWidth="2.4" strokeLinecap="round" />
          <animate attributeName="opacity" values="1;1;0;0;1" keyTimes="0;.48;.52;.94;1" dur={LOOP} repeatCount="indefinite" />
        </g>
      </g>

      {/* the moving envelopes */}
      <g opacity="0">
        <Envelope scale={0.85} />
        <animateMotion dur={LOOP} repeatCount="indefinite" keyPoints="0;0;1;1" keyTimes="0;.04;.2;1" calcMode="spline" keySplines="0 0 1 1;.45 0 .25 1;0 0 1 1"><mpath href="#route-in" /></animateMotion>
        <animate attributeName="opacity" values="0;1;1;0;0" keyTimes="0;.04;.19;.21;1" dur={LOOP} repeatCount="indefinite" />
      </g>
      <g opacity="0">
        <Envelope scale={0.85} />
        <animateMotion dur={LOOP} repeatCount="indefinite" keyPoints="0;0;1;1" keyTimes="0;.56;.72;1" calcMode="spline" keySplines="0 0 1 1;.45 0 .25 1;0 0 1 1"><mpath href="#route-out" /></animateMotion>
        <animate attributeName="opacity" values="0;0;1;1;0;0" keyTimes="0;.56;.57;.71;.73;1" dur={LOOP} repeatCount="indefinite" />
      </g>
      {/* the postmark lands on Mama's phone */}
      <g transform={`translate(${f(rScreen[0] - 6)} ${f(rScreen[1] - 64)}) rotate(-6)`} opacity="0">
        <rect x="-58" y="-17" width="116" height="34" rx="7" fill="var(--paper)" stroke="var(--fiber)" strokeWidth="2.4" />
        <text textAnchor="middle" y="5.5" className="mono" fontSize="13" fontWeight="600" letterSpacing="2.4" fill="var(--fiber)">DELIVERED</text>
        <animate attributeName="opacity" values="0;0;1;1;0" keyTimes="0;.73;.75;.93;.96" dur={LOOP} repeatCount="indefinite" />
        <animateTransform attributeName="transform" type="scale" additive="sum" values="1;1;1.25;1;1" keyTimes="0;.73;.74;.77;1" dur={LOOP} repeatCount="indefinite" />
      </g>

      {/* mono labels, each beside its own object */}
      <g className="mono" fontSize="13" fill="var(--ink-2)" letterSpacing=".04em">
        <text x={f(lScreen[0] + 4)} y={f(lScreen[1] + 92)}>// ifeoma · lagos</text>
        <text x={f(litTop[0] + 92)} y={f(litTop[1] - 96)} fill="var(--fiber)">// same hash, two legs</text>
        <text x={f(brassTop[0])} y={f(brassTop[1] - 52)} textAnchor="middle" fill="var(--brass)">// {returnsLabel}</text>
        <text x={f(rScreen[0] - 150)} y={f(rScreen[1] + 84)}>// mama · nsukka · phone off</text>
      </g>
    </svg>
  );
}
