// The hero: an isometric post office of pigeonholes. Ifeoma's phone (lit) sends an envelope; it waits in a lit
// pigeonhole; Mama's phone (dark, power glyph) is where it will land. Hand-built from a 30 degree projection.
type V = [number, number, number];
const U = 64, OX = 420, OY = 214;
const P = ([x, y, z]: V): [number, number] => [OX + (x - y) * 0.866 * U, OY + (x + y) * 0.5 * U - z * U];
const pts = (vs: V[]) => vs.map((v) => P(v).map((n) => n.toFixed(1)).join(",")).join(" ");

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

function Envelope({ at, scale = 1, color = "var(--paper)" }: { at: [number, number]; scale?: number; color?: string }) {
  const [x, y] = at; const w = 34 * scale, h = 22 * scale;
  return (
    <g transform={`translate(${x - w / 2} ${y - h / 2}) skewY(-8)`}>
      <rect width={w} height={h} rx={2.5} fill={color} stroke="var(--ink)" strokeWidth="1.3" />
      <path d={`M1 2 L${w / 2} ${h * 0.58} L${w - 1} 2`} fill="none" stroke="var(--ink)" strokeWidth="1.3" strokeLinejoin="round" />
    </g>
  );
}

const PITCH = 1.12, S = 0.84, H = 0.62, M = 0.3, COLS = 4, ROWS = 3;
const SW = M * 2 + COLS * PITCH - (PITCH - S), SD = M * 2 + ROWS * PITCH - (PITCH - S);
const LIT = { c: 2, r: 1 }, BRASS = { c: 0, r: 2 };
const cubeAt = (c: number, r: number): [number, number] => [M + c * PITCH, M + r * PITCH];

export function PostOffice({ returnsLabel = "returns fri 18:40" }: { returnsLabel?: string }) {
  const cells: { c: number; r: number }[] = [];
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) cells.push({ c, r });
  cells.sort((a, b) => a.c + a.r - (b.c + b.r) || a.r - b.r);
  const [lx, ly] = cubeAt(LIT.c, LIT.r);
  const litTop = P([lx + S / 2, ly + S / 2, H]);
  const [bx, by] = cubeAt(BRASS.c, BRASS.r);
  const brassTop = P([bx + S / 2, by + S / 2, H]);
  // phones lie flat on the ground plane, like the cluster's cards
  const LPH = { x: -3.3, y: 1.0, w: 1.15, d: 2.0 }, RPH = { x: SW + 1.4, y: 0.7, w: 1.15, d: 2.0 };
  const lScreen = P([LPH.x + LPH.w / 2, LPH.y + LPH.d / 2, 0.12]);
  const rScreen = P([RPH.x + RPH.w / 2, RPH.y + RPH.d / 2, 0.12]);
  const slabLeftEdge = P([0, SD * 0.55, 0]);
  const slabRightEdge = P([SW, SD * 0.4, 0]);
  const codeStart = P([-3.6, -1.2, 0]);

  return (
    <svg id="hero-svg" viewBox="0 0 960 720" className="h-auto w-full" role="img"
      aria-label="An isometric post office of pigeonholes. A lit phone on the left sends an envelope into a glowing pigeonhole; a dark phone on the right, switched off, waits to receive it.">
      <defs>
        <filter id="glow" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="9" result="b" />
          <feFlood floodColor="var(--fiber-glow)" floodOpacity=".75" /><feComposite in2="b" operator="in" result="g" />
          <feMerge><feMergeNode in="g" /><feMergeNode in="SourceGraphic" /></feMerge>
        </filter>
        <radialGradient id="halo" cx="50%" cy="50%" r="50%">
          <stop offset="0" stopColor="var(--fiber-glow)" stopOpacity=".28" /><stop offset="1" stopColor="var(--fiber-glow)" stopOpacity="0" />
        </radialGradient>
      </defs>

      <ellipse cx={P([SW / 2, SD / 2, 0])[0]} cy={P([SW / 2, SD / 2, 0])[1]} rx="330" ry="190" fill="url(#halo)" />

      {/* connector: Ifeoma's phone to the slab (live, fiber) */}
      <g id="line-in" fill="none">
        <path d={`M${lScreen[0]} ${lScreen[1]} C ${lScreen[0] + 40} ${lScreen[1] - 90}, ${slabLeftEdge[0] - 60} ${slabLeftEdge[1] - 40}, ${slabLeftEdge[0]} ${slabLeftEdge[1]}`}
          stroke="var(--fiber)" strokeWidth="1.6" className="dash-flow" strokeDasharray="2 6" />
        <circle cx={lScreen[0]} cy={lScreen[1]} r="3.5" fill="var(--fiber)" />
      </g>
      {/* connector: slab to Mama's phone (dim until she wakes) */}
      <g id="line-out" fill="none" className="transition-opacity duration-500 [svg:hover_&]:opacity-100" opacity=".45">
        <path d={`M${slabRightEdge[0]} ${slabRightEdge[1]} C ${slabRightEdge[0] + 70} ${slabRightEdge[1] + 10}, ${rScreen[0] - 50} ${rScreen[1] - 80}, ${rScreen[0]} ${rScreen[1]}`}
          stroke="var(--ink)" strokeWidth="1.4" strokeDasharray="2 6" />
        <circle cx={rScreen[0]} cy={rScreen[1]} r="3.5" fill="var(--ink)" />
      </g>
      {/* a faint line to the code card on the left */}
      <path d={`M${codeStart[0]} ${codeStart[1]} L ${lScreen[0] - 20} ${lScreen[1] - 30}`} stroke="var(--ink)" strokeOpacity=".25" strokeDasharray="2 6" fill="none" />

      {/* the slab */}
      <g id="slab">
        <Box x={0} y={0} z={-0.32} w={SW} d={SD} h={0.32} top="var(--ink)" left="color-mix(in oklab, var(--ink) 82%, var(--fiber-glow))" right="color-mix(in oklab, var(--ink) 70%, black)" stroke="var(--ink)" />
        <polygon points={pts([[0, SD, -0.32], [SW, SD, -0.32], [SW, SD, -0.24], [0, SD, -0.24]])} fill="var(--fiber-glow)" opacity=".85" />
        <polygon points={pts([[SW, 0, -0.32], [SW, SD, -0.32], [SW, SD, -0.24], [SW, 0, -0.24]])} fill="var(--fiber-glow)" opacity=".55" />
      </g>

      {/* the pigeonholes */}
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
      <g id="lit-envelope"><Envelope at={[litTop[0], litTop[1] - 6]} scale={0.9} /></g>
      <g id="brass-clock" transform={`translate(${brassTop[0]} ${brassTop[1] - 4})`}>
        <ellipse rx="13" ry="7.5" fill="var(--paper)" stroke="var(--ink)" strokeWidth="1.2" />
        <path d="M0 0 L0 -5 M0 0 L6 1.5" stroke="var(--ink)" strokeWidth="1.3" strokeLinecap="round" />
      </g>

      {/* the postmark floating over the lit pigeonhole */}
      <g id="postmark" className="float" transform={`translate(${litTop[0] + 26} ${litTop[1] - 92})`}>
        <circle r="26" fill="none" stroke="var(--fiber)" strokeWidth="2.2" />
        <circle r="18" fill="none" stroke="var(--fiber)" strokeWidth="1.4" />
        <path d="M-34 -6c6-4 11 4 17 0s11 4 17 0 11 4 17 0 11 4 17 0M-34 4c6-4 11 4 17 0s11 4 17 0 11 4 17 0 11 4 17 0" stroke="var(--fiber)" strokeWidth="1.4" fill="none" opacity=".8" />
        <circle cx="16" cy="-17" r="3.5" fill="var(--fiber-glow)" />
      </g>

      {/* Ifeoma's phone: lit */}
      <g id="phone-left">
        <Box x={LPH.x} y={LPH.y} w={LPH.w} d={LPH.d} h={0.12} top="var(--ink)" left="color-mix(in oklab, var(--ink) 80%, black)" right="color-mix(in oklab, var(--ink) 65%, black)" />
        <polygon points={pts([[LPH.x + 0.1, LPH.y + 0.14, 0.121], [LPH.x + LPH.w - 0.1, LPH.y + 0.14, 0.121], [LPH.x + LPH.w - 0.1, LPH.y + LPH.d - 0.14, 0.121], [LPH.x + 0.1, LPH.y + LPH.d - 0.14, 0.121]])}
          fill="color-mix(in oklab, var(--fiber-glow) 55%, var(--paper))" />
        <g className="float" style={{ animationDelay: "-2s" }}><Envelope at={[lScreen[0] + 6, lScreen[1] - 40]} scale={0.8} /></g>
      </g>

      {/* Mama's phone: dark, power glyph */}
      <g id="phone-right">
        <Box x={RPH.x} y={RPH.y} w={RPH.w} d={RPH.d} h={0.12} top="var(--ink)" left="color-mix(in oklab, var(--ink) 80%, black)" right="color-mix(in oklab, var(--ink) 65%, black)" />
        <polygon points={pts([[RPH.x + 0.1, RPH.y + 0.14, 0.121], [RPH.x + RPH.w - 0.1, RPH.y + 0.14, 0.121], [RPH.x + RPH.w - 0.1, RPH.y + RPH.d - 0.14, 0.121], [RPH.x + 0.1, RPH.y + RPH.d - 0.14, 0.121]])}
          fill="#050a14" />
        <g transform={`translate(${rScreen[0]} ${rScreen[1]}) scale(1 .58) rotate(0)`}>
          <circle r="11" fill="none" stroke="var(--postmark)" strokeWidth="2.4" strokeDasharray="52 18" strokeDashoffset="-9" />
          <path d="M0 -13 V-1" stroke="var(--postmark)" strokeWidth="2.4" strokeLinecap="round" />
        </g>
      </g>

      {/* mono labels */}
      <g className="mono" fontSize="12.5" fill="var(--ink-2)" letterSpacing=".04em">
        <text x={lScreen[0] - 6} y={lScreen[1] + 62}>// ifeoma · lagos</text>
        <text x={slabLeftEdge[0] - 150} y={slabLeftEdge[1] - 70}>// leg 1 held</text>
        <text x={litTop[0] + 58} y={litTop[1] - 60} fill="var(--fiber)">// same hash</text>
        <text x={brassTop[0] - 120} y={brassTop[1] + 86} fill="var(--brass)">// {returnsLabel}</text>
        <text x={rScreen[0] - 40} y={rScreen[1] + 62}>// mama · phone off</text>
      </g>
    </svg>
  );
}
