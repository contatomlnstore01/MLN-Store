import type { CSSProperties, ReactNode } from 'react';
import { bez, bezAngle, leafPath, pathOf, rng, stemCurve, type Pt } from '../../lib/geo';

/* ────────────────────────────────────────────────────────────
 *  Flores vetoriais com animação botânica individual.
 *
 *  Todas as animações de crescimento só rodam quando existe um
 *  ancestral com a classe `.pv-grow`. Sem ela, a flor aparece já
 *  formada (usado no jardim interativo) — sem duplicar desenho.
 *
 *  Cada elemento animado tem origem local (0,0) no seu ponto de
 *  pivô (base do caule, base da pétala etc.), então rotações e
 *  escalas acontecem a partir do lugar certo, como numa planta.
 * ──────────────────────────────────────────────────────────── */

export interface PlantProps {
  x: number;
  y: number;
  s?: number;
  /** atraso (s) para o início do crescimento */
  d?: number;
  seed?: number;
  h?: number;
  lean?: number;
}

type Vars = Record<string, string | number>;
const st = (v: Vars) => v as CSSProperties;
const t = (d: number, dur?: number): CSSProperties =>
  st(dur ? { '--d': `${d.toFixed(2)}s`, '--dur': `${dur.toFixed(2)}s` } : { '--d': `${d.toFixed(2)}s` });

type Curve = [Pt, Pt, Pt, Pt];

/** Grupo da planta: posição, escala, oscilação contínua e rajada de vento. */
function Plant({ x, y, s = 1, seed = 1, amp = 1.4, children, label }: { x: number; y: number; s?: number; seed?: number; amp?: number; children: ReactNode; label?: string }) {
  const r = rng(seed * 7 + 3);
  const sw = 4.6 + r() * 3.4;
  return (
    <g transform={`translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${s})`} aria-label={label}>
      <g className="pv-gust" style={st({ '--gd': `${(r() * 0.5).toFixed(2)}s` })}>
        <g className="pv-sway" style={st({ '--sw': `${sw.toFixed(2)}s`, '--swd': `${(-r() * sw).toFixed(2)}s`, '--amp': `${amp}deg` })}>
          {children}
        </g>
      </g>
    </g>
  );
}

function Stem({ c, d, dur, w = 2.4, color = '#3f6b3a' }: { c: Curve; d: number; dur: number; w?: number; color?: string }) {
  return <path className="pv-stem" pathLength={1} d={pathOf(c)} fill="none" stroke={color} strokeWidth={w} strokeLinecap="round" style={t(d, dur)} />;
}

function Leaf({ at, angle, len, w, d, dur = 1.6, fill = 'url(#pv-leaf)', curl = 0, rib = true }: { at: Pt; angle: number; len: number; w: number; d: number; dur?: number; fill?: string; curl?: number; rib?: boolean }) {
  return (
    <g transform={`translate(${at[0].toFixed(1)} ${at[1].toFixed(1)}) rotate(${angle.toFixed(1)})`}>
      <g className="pv-leaf" style={t(d, dur)}>
        <path d={leafPath(len, w, curl)} fill={fill} />
        {rib && <path d={`M0 -2 Q${(curl * 1.2).toFixed(1)} ${(-len * 0.5).toFixed(1)} ${(curl * 2.2).toFixed(1)} ${(-len * 0.92).toFixed(1)}`} stroke="#a9c58c" strokeOpacity={0.35} strokeWidth={0.7} fill="none" />}
      </g>
    </g>
  );
}

/** Cabeça floral posicionada no topo do caule, com aceno suave próprio. */
function Head({ c, tilt = 0.6, children, sy = 1, nod = 1 }: { c: Curve; tilt?: number; children: ReactNode; sy?: number; nod?: number }) {
  const a = bezAngle(...c, 1) * tilt;
  return (
    <g transform={`translate(${c[3][0].toFixed(1)} ${c[3][1].toFixed(1)}) rotate(${a.toFixed(1)})`}>
      <g className="pv-nod" style={st({ '--nd': `${(3.2 + nod).toFixed(1)}s` })}>
        <g transform={sy !== 1 ? `scale(1 ${sy})` : undefined}>{children}</g>
      </g>
    </g>
  );
}

/* ─────────────────────────── LÍRIO ─────────────────────────── */
const LILY_PETAL = 'M0 0 C13 -10 17 -34 9 -53 C6 -60 2 -66 -1 -68 C-3 -61 -6 -57 -9 -50 C-16 -32 -13 -10 0 0Z';

export function Lily({ x, y, s = 1, d = 0, seed = 1, h = 270, lean = 10 }: PlantProps) {
  const r = rng(seed);
  const c = stemCurve(h, lean, (r() - 0.5) * 26);
  const leaves = [0.16, 0.27, 0.38, 0.49, 0.6, 0.7].map((tt, i) => {
    const side = i % 2 ? 1 : -1;
    return { at: bez(...c, tt), angle: bezAngle(...c, tt) + side * (34 + r() * 16), len: 58 + r() * 26 - i * 3, w: 7.5 + r() * 2.5, curl: side * (2 + r() * 3), d: d + 0.8 + i * 0.32 };
  });
  const tBud = d + 2.7;
  const tOpen = d + 4.6;
  const outer = [-150, -30, 90];
  const inner = [-90, 30, 150];
  return (
    <Plant x={x} y={y} s={s} seed={seed} label="Lírio">
      <Stem c={c} d={d} dur={3.2} w={2.6} />
      {leaves.map((l, i) => (
        <Leaf key={i} at={l.at} angle={l.angle} len={l.len} w={l.w} curl={l.curl} d={l.d} dur={1.9} />
      ))}
      <Head c={c} sy={0.9}>
        {/* botão floral que cresce e depois dá lugar às pétalas */}
        <g className="pv-pop" style={t(tBud, 1.8)}>
          <path className="pv-fade-out" d="M0 2 C10 -6 10 -40 0 -56 C-10 -40 -10 -6 0 2Z" fill="url(#pv-lily-bud)" style={t(tOpen + 0.5, 1.1)} />
        </g>
        {[...outer, ...inner].map((a, i) => {
          const isInner = i >= 3;
          const dd = tOpen + (isInner ? 0.45 : 0) + (i % 3) * 0.12;
          return (
            <g key={a} transform={`rotate(${a + (r() - 0.5) * 8})`}>
              <g className="pv-unfurl" style={st({ '--c': `${(-a * 0.95).toFixed(0)}deg`, '--s0': '0.55', '--d': `${dd.toFixed(2)}s`, '--dur': '2.6s' })}>
                <g transform={`scale(${isInner ? 1.08 : 0.97} ${isInner ? 1 : 1.04})`}>
                  <path d={LILY_PETAL} fill="url(#pv-lily)" stroke="#d9d2c3" strokeWidth={0.5} />
                  <path d="M0 -3 Q1.5 -30 -0.5 -61" stroke="#b9cc8c" strokeWidth={0.9} strokeOpacity={0.7} fill="none" />
                  {isInner && (
                    <g fill="#b8506f" fillOpacity={0.5}>
                      <circle cx={2.6} cy={-15} r={0.9} />
                      <circle cx={-2.4} cy={-19} r={0.8} />
                      <circle cx={3.2} cy={-23} r={0.7} />
                      <circle cx={-1.8} cy={-26} r={0.7} />
                    </g>
                  )}
                </g>
              </g>
            </g>
          );
        })}
        <circle r={13} fill="url(#pv-lily-heart)" className="pv-fade-in" style={t(tOpen + 0.8, 1.5)} />
        {/* estames e pistilo */}
        <g className="pv-pop" style={st({ '--d': `${(tOpen + 1.8).toFixed(2)}s`, '--dur': '1.4s' })}>
          {[-62, -24, 14, 52, 160, -170].map((a, i) => (
            <g key={a} transform={`rotate(${a})`}>
              <path d={`M0 0 Q${i % 2 ? 4 : -4} -14 ${i % 2 ? 1 : -1} -${27 + (i % 3) * 3}`} stroke="#d6dfa6" strokeWidth={0.9} fill="none" />
              <ellipse cx={i % 2 ? 1 : -1} cy={-(28 + (i % 3) * 3)} rx={1.7} ry={4} transform={`rotate(${i % 2 ? 70 : -70} ${i % 2 ? 1 : -1} ${-(28 + (i % 3) * 3)})`} fill="#8a3a17" />
            </g>
          ))}
          <path d="M0 0 Q-2 -16 0 -33" stroke="#b9d17a" strokeWidth={1.3} fill="none" />
          <circle cy={-33.5} r={2.1} fill="#93b356" />
        </g>
      </Head>
    </Plant>
  );
}

/* ─────────────────────────── TULIPA ─────────────────────────── */
const TULIP_PETAL = 'M0 0 C16 -2 23 -22 18 -42 C15 -54 6 -60 0 -62 C-6 -60 -15 -54 -18 -42 C-23 -22 -16 -2 0 0Z';
export type TulipColor = 'red' | 'pink' | 'white';

export function Tulip({ x, y, s = 1, d = 0, seed = 2, h = 190, lean = 6, color = 'red' }: PlantProps & { color?: TulipColor }) {
  const r = rng(seed);
  const c = stemCurve(h, lean, (r() - 0.5) * 12);
  const fill = `url(#pv-tulip-${color})`;
  const tBud = d + 2.2;
  const tOpen = d + 4.0;
  const leaves = [
    { at: bez(...c, 0.04), angle: -14 - r() * 10, len: 118 + r() * 20, w: 19 + r() * 4, curl: -3, d: d + 0.6 },
    { at: bez(...c, 0.13), angle: 16 + r() * 10, len: 100 + r() * 22, w: 17 + r() * 4, curl: 3, d: d + 1.1 },
  ];
  const petal = (a: number, closed: number, k: number, front = false) => (
    <g key={`${a}-${k}`} transform={`rotate(${a})`}>
      <g className="pv-unfurl" style={st({ '--c': `${closed}deg`, '--s0': '0.92', '--d': `${(tOpen + k * 0.18).toFixed(2)}s`, '--dur': '3s' })}>
        <g className="pv-breathe" style={st({ '--bd': `${(-r() * 4).toFixed(2)}s`, '--ba': `${front ? 1 : -1.5}deg` })}>
          <g transform={front ? 'scale(0.86 0.97)' : undefined}>
            <path d={TULIP_PETAL} fill={fill} />
            <path d={TULIP_PETAL} fill="#000" fillOpacity={front ? 0 : 0.18} />
            <path d="M-6 -8 Q-9 -34 -3 -54" stroke="#fff" strokeOpacity={0.16} strokeWidth={2} fill="none" />
          </g>
        </g>
      </g>
    </g>
  );
  return (
    <Plant x={x} y={y} s={s} seed={seed} label="Tulipa">
      {leaves.map((l, i) => (
        <Leaf key={i} at={l.at} angle={l.angle} len={l.len} w={l.w} curl={l.curl} d={l.d} dur={2.2} fill="url(#pv-leaf2)" />
      ))}
      <Stem c={c} d={d + 0.2} dur={2.8} w={3} color="#4a7a45" />
      <Head c={c} tilt={0.5} nod={1.6}>
        <g className="pv-pop" style={t(tBud, 2)}>
          {petal(-24, 19, 0)}
          {petal(24, -19, 0)}
          {petal(0, 0, 1)}
          {petal(-11, 10, 2, true)}
          {petal(11, -10, 2, true)}
        </g>
      </Head>
    </Plant>
  );
}

/* ─────────────────────────── MARGARIDA ─────────────────────────── */
export function Daisy({ x, y, s = 1, d = 0, seed = 3, h = 150, lean = -8 }: PlantProps) {
  const r = rng(seed);
  const c = stemCurve(h, lean, (r() - 0.5) * 20);
  const n = 21;
  const tCenter = d + 2.0;
  const tPetals = d + 2.6;
  const leaves = [0.1, 0.24, 0.4].map((tt, i) => {
    const side = i % 2 ? 1 : -1;
    return { at: bez(...c, tt), angle: bezAngle(...c, tt) + side * (42 + r() * 14), len: 30 - i * 5 + r() * 6, w: 6.5, curl: side * 1.5, d: d + 0.7 + i * 0.35 };
  });
  return (
    <Plant x={x} y={y} s={s} seed={seed} amp={2} label="Margarida">
      <Stem c={c} d={d} dur={2.4} w={1.7} color="#4d7c43" />
      {leaves.map((l, i) => (
        <Leaf key={i} at={l.at} angle={l.angle} len={l.len} w={l.w} curl={l.curl} d={l.d} rib={false} />
      ))}
      <Head c={c} sy={0.84} nod={0.4}>
        {Array.from({ length: n }, (_, i) => {
          const a = (360 / n) * i + (r() - 0.5) * 7;
          const len = 25 + r() * 6;
          const order = (i * 8) % n; // surgem alternadas ao redor do centro
          return (
            <g key={i} transform={`rotate(${a.toFixed(1)})`}>
              <g className="pv-petal" style={t(tPetals + order * 0.05, 1.1)}>
                <path d={`M0 -5 C4.4 -11 4.6 -${len - 4} 0.6 -${len} C-0.6 -${len + 0.6} -4.6 -${len - 5} -4.2 -11 Z`} fill="url(#pv-daisy)" />
              </g>
            </g>
          );
        })}
        <g className="pv-pop" style={st({ '--d': `${tCenter.toFixed(2)}s`, '--dur': '1.2s', '--s0': 0 })}>
          <circle r={8} fill="url(#pv-daisy-c)" />
          {Array.from({ length: 12 }, (_, i) => {
            const rr = Math.sqrt(i + 0.5) * 1.9;
            const a = i * 2.4;
            return <circle key={i} cx={Math.cos(a) * rr} cy={Math.sin(a) * rr} r={0.55} fill="#9a6a12" fillOpacity={0.55} />;
          })}
        </g>
      </Head>
    </Plant>
  );
}

/* ─────────────────────────── GIRASSOL ─────────────────────────── */
export function Sunflower({ x, y, s = 1, d = 0, seed = 4, h = 300, lean = 14 }: PlantProps) {
  const r = rng(seed);
  const c = stemCurve(h, lean, (r() - 0.5) * 18);
  const tBud = d + 2.8;
  const tPetal = d + 4.3;
  const tDisk = d + 5.3;
  const leaves = [0.22, 0.38, 0.52, 0.66].map((tt, i) => {
    const side = i % 2 ? 1 : -1;
    return { at: bez(...c, tt), angle: bezAngle(...c, tt) + side * (58 + r() * 14), len: 70 - i * 9 + r() * 10, w: 32 - i * 4, d: d + 0.9 + i * 0.45, side };
  });
  const seeds = Array.from({ length: 96 }, (_, k) => {
    const a = k * 2.39996;
    const rr = Math.sqrt(k + 0.6) * 2.45;
    return { x: Math.cos(a) * rr, y: Math.sin(a) * rr, r: 0.55 + (k / 96) * 0.9, light: k % 3 === 0 };
  });
  const petals = (layer: 0 | 1) =>
    Array.from({ length: 17 }, (_, i) => {
      const a = (360 / 17) * i + (layer ? 360 / 34 : 0) + (r() - 0.5) * 5;
      const len = 40 + r() * 8;
      const w = 10 + r() * 3;
      return (
        <g key={`${layer}-${i}`} transform={`rotate(${a.toFixed(1)})`}>
          <g className="pv-petal" style={t(tPetal + layer * 0.35 + ((i * 5) % 17) * 0.04, 1.4)}>
            <path
              d={`M0 -20 C${w * 0.6} -${24 + len * 0.25} ${w * 0.55} -${20 + len * 0.8} ${0.8} -${20 + len} C${-w * 0.5} -${20 + len * 0.78} ${-w * 0.65} -${24 + len * 0.3} 0 -20Z`}
              fill="url(#pv-sun-petal)"
              fillOpacity={layer ? 1 : 0.82}
            />
            <path d={`M0 -22 L0.4 -${16 + len}`} stroke="#b46d10" strokeOpacity={0.35} strokeWidth={0.6} />
          </g>
        </g>
      );
    });
  return (
    <Plant x={x} y={y} s={s} seed={seed} amp={0.9} label="Girassol">
      <Stem c={c} d={d} dur={3.6} w={5.2} color="#456c34" />
      {leaves.map((l, i) => (
        <g key={i} transform={`translate(${l.at[0].toFixed(1)} ${l.at[1].toFixed(1)}) rotate(${l.angle.toFixed(1)})`}>
          <g className="pv-leaf" style={t(l.d, 2)}>
            <path d="M0 0 L0 -14" stroke="#456c34" strokeWidth={2} />
            <g transform="translate(0 -12)">
              <path d={`M0 0 C${l.w} -${l.len * 0.05} ${l.w * 1.05} -${l.len * 0.62} ${l.side * 3} -${l.len} C-${l.w * 0.95} -${l.len * 0.6} -${l.w} -${l.len * 0.05} 0 0Z`} fill="url(#pv-leaf-sun)" />
              <path d={`M0 -1 Q${l.side} -${l.len * 0.5} ${l.side * 2.6} -${l.len * 0.95}`} stroke="#b7d08e" strokeOpacity={0.3} strokeWidth={0.9} fill="none" />
            </g>
          </g>
        </g>
      ))}
      <Head c={c} tilt={0.7} sy={0.9} nod={2.4}>
        <g transform="rotate(-6)">
          <g className="pv-pop" style={t(tBud, 2)}>
            {Array.from({ length: 16 }, (_, i) => (
              <path key={i} transform={`rotate(${i * 22.5 + 8})`} d="M-4 -18 L0 -31 L4 -18Z" fill="#3d6a2c" />
            ))}
            <circle r={22} fill="#3f6430" />
          </g>
          {petals(0)}
          {petals(1)}
          <g className="pv-bloom" style={t(tDisk, 1.8)}>
            <circle r={25} fill="url(#pv-sun-disk)" />
            {seeds.map((p, k) => (
              <circle key={k} cx={p.x.toFixed(2)} cy={p.y.toFixed(2)} r={p.r.toFixed(2)} fill={p.light ? '#a8772e' : '#22130a'} fillOpacity={p.light ? 0.55 : 0.6} />
            ))}
            <circle r={25} fill="none" stroke="#9c6a22" strokeOpacity={0.5} strokeWidth={1.2} />
          </g>
        </g>
      </Head>
    </Plant>
  );
}

/* ─────────────────────────── LAVANDA ─────────────────────────── */
const LAV = ['#8f73c4', '#a88bd8', '#7a5bb2', '#b9a2e3', '#9a7fd0'];

export function Lavender({ x, y, s = 1, d = 0, seed = 5, stems = 5, lite = false }: PlantProps & { stems?: number; lite?: boolean }) {
  const r = rng(seed);
  const whorls = lite ? 7 : 10;
  return (
    <g transform={`translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${s})`} aria-label="Lavanda">
      {Array.from({ length: stems }, (_, i) => {
        const off = (i - (stems - 1) / 2) * 4.2;
        const h = 150 + r() * 70;
        const lean = (i - (stems - 1) / 2) * 15 + (r() - 0.5) * 14;
        const c = stemCurve(h, lean, (r() - 0.5) * 12);
        const dd = d + i * 0.28 + r() * 0.2;
        const buds: { p: Pt; dx: number; rot: number; col: string; k: number }[] = [];
        for (let k = 0; k < whorls; k++) {
          const tt = 0.56 + (k / whorls) * 0.44;
          const p = bez(...c, tt);
          const per = k < whorls * 0.55 ? 3 : 2;
          for (let q = 0; q < per; q++) {
            const dx = per === 3 ? (q - 1) * 2.9 : (q ? 1.6 : -1.6);
            buds.push({ p, dx: dx + (r() - 0.5), rot: dx * 9 + (r() - 0.5) * 16, col: LAV[Math.floor(r() * LAV.length)], k });
          }
        }
        const branch = !lite && i % 2 === 0;
        const bAt = bez(...c, 0.45);
        return (
          <g key={i} transform={`translate(${off.toFixed(1)} 0)`}>
            <g className="pv-sway" style={st({ '--sw': `${(3.6 + r() * 2.4).toFixed(2)}s`, '--swd': `${(-r() * 5).toFixed(2)}s`, '--amp': '2.4deg' })}>
              <Stem c={c} d={dd} dur={2.6} w={1.4} color="#6f8a63" />
              <Leaf at={bez(...c, 0.06)} angle={-28 - r() * 12} len={34 + r() * 10} w={2.6} d={dd + 0.5} rib={false} fill="#6d8a68" />
              <Leaf at={bez(...c, 0.16)} angle={24 + r() * 12} len={28 + r() * 10} w={2.4} d={dd + 0.8} rib={false} fill="#6d8a68" />
              {branch && (
                <g transform={`translate(${bAt[0].toFixed(1)} ${bAt[1].toFixed(1)}) rotate(${lean > 0 ? -24 : 24})`}>
                  <path className="pv-stem" pathLength={1} d="M0 0 Q1 -18 0 -34" stroke="#6f8a63" strokeWidth={1.1} fill="none" style={t(dd + 1.4, 1.4)} />
                  {[0, 1, 2, 3].map((k) => (
                    <g key={k} transform={`translate(${k % 2 ? 1.4 : -1.4} ${-20 - k * 4})`}>
                      <g className="pv-pop" style={st({ '--d': `${(dd + 2.6 + k * 0.12).toFixed(2)}s`, '--dur': '0.8s', '--s0': 0 })}>
                        <ellipse rx={1.8} ry={2.8} fill={LAV[k % LAV.length]} />
                      </g>
                    </g>
                  ))}
                </g>
              )}
              {buds.map((b, j) => (
                <g key={j} transform={`translate(${(b.p[0] + b.dx).toFixed(1)} ${b.p[1].toFixed(1)}) rotate(${b.rot.toFixed(0)})`}>
                  <g className="pv-pop" style={st({ '--d': `${(dd + 2.2 + b.k * 0.12 + (j % 3) * 0.04).toFixed(2)}s`, '--dur': '0.8s', '--s0': 0 })}>
                    <ellipse rx={2.1} ry={3.3} fill={b.col} />
                    <ellipse cx={-0.5} cy={-0.8} rx={0.8} ry={1.3} fill="#e6dcf7" fillOpacity={0.35} />
                  </g>
                </g>
              ))}
            </g>
          </g>
        );
      })}
    </g>
  );
}

/* ─────────────────────────── JACINTO-UVA (Muscari) ─────────────────────────── */
export function GrapeHyacinth({ x, y, s = 1, d = 0, seed = 6, h = 105, lean = 4 }: PlantProps) {
  const r = rng(seed);
  const c = stemCurve(h, lean, (r() - 0.5) * 8);
  const rows = 12;
  const bells: { x: number; y: number; back: boolean; bud: boolean; j: number }[] = [];
  for (let j = 0; j < rows; j++) {
    const tt = 0.5 + (j / rows) * 0.5;
    const p = bez(...c, tt);
    const f = j / (rows - 1);
    const w = 10.5 * (1 - Math.pow(f, 1.7)) + 2.2 + Math.sin(f * Math.PI) * 1.6;
    const back = [-0.5, 0.5].map((q) => q * w * 0.75);
    const front = j < rows - 3 ? [-0.5, 0, 0.5].map((q) => q * w) : [0];
    back.forEach((dx) => bells.push({ x: p[0] + dx + (j % 2 ? 1 : -1) * 0.8, y: p[1] - 1.2, back: true, bud: j > rows - 5, j }));
    front.forEach((dx) => bells.push({ x: p[0] + dx + (r() - 0.5), y: p[1], back: false, bud: j > rows - 5, j }));
  }
  const leaves = [-1, 1, -1, 1].map((side, i) => {
    const len = 80 + r() * 50;
    const sp = side * (12 + i * 6 + r() * 10);
    return { d: `M${side * 1.5} 0 C${side * 4} ${-len * 0.45} ${sp * 0.55} ${-len * 0.8} ${sp} ${-len}`, dd: d + i * 0.22 };
  });
  return (
    <Plant x={x} y={y} s={s} seed={seed} amp={1.2} label="Jacinto-uva">
      {leaves.map((l, i) => (
        <path key={i} className="pv-stem" pathLength={1} d={l.d} stroke={i % 2 ? '#3f6a3a' : '#527f45'} strokeWidth={3.2} strokeLinecap="round" fill="none" style={t(l.dd, 2.2)} />
      ))}
      <Stem c={c} d={d + 1} dur={2} w={2.2} color="#4c6f3f" />
      {bells.map((b, i) => (
        <g key={i} transform={`translate(${b.x.toFixed(1)} ${b.y.toFixed(1)})`}>
          <g className="pv-pop" style={st({ '--d': `${(d + 2.6 + b.j * 0.13 + (b.back ? 0.1 : 0) + r() * 0.08).toFixed(2)}s`, '--dur': '0.9s', '--s0': 0 })}>
            <ellipse rx={b.bud ? 2.5 : 3.1} ry={b.bud ? 3 : 3.8} fill={b.bud ? 'url(#pv-muscari-bud)' : 'url(#pv-muscari)'} fillOpacity={b.back ? 0.75 : 1} />
            {!b.bud && !b.back && <ellipse cy={3.2} rx={1.5} ry={0.6} fill="#ebe6ff" fillOpacity={0.85} />}
          </g>
        </g>
      ))}
    </Plant>
  );
}

/* ─────────────────────────── VEGETAÇÃO DE FUNDO ─────────────────────────── */
export function Grass({ x0, x1, y, n = 40, seed = 9, d = 0, color = '#1f3a24', maxH = 60 }: { x0: number; x1: number; y: number; n?: number; seed?: number; d?: number; color?: string; maxH?: number }) {
  const r = rng(seed);
  return (
    <g aria-hidden="true">
      {Array.from({ length: n }, (_, i) => {
        const x = x0 + (x1 - x0) * (i / n) + r() * ((x1 - x0) / n);
        const h = maxH * (0.35 + r() * 0.65);
        const lean = (r() - 0.5) * h * 0.6;
        return (
          <path
            key={i}
            className="pv-stem"
            pathLength={1}
            d={`M${x.toFixed(1)} ${y} Q${(x + lean * 0.2).toFixed(1)} ${(y - h * 0.6).toFixed(1)} ${(x + lean).toFixed(1)} ${(y - h).toFixed(1)}`}
            stroke={color}
            strokeWidth={1 + r() * 1.4}
            strokeLinecap="round"
            fill="none"
            style={t(d + r() * 2.5, 1.6 + r())}
          />
        );
      })}
    </g>
  );
}
