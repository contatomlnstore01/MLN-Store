import { memo, useMemo, type ReactNode } from 'react';
import { Daisy, GrapeHyacinth, Grass, Lavender, Lily, Sunflower, Tulip, type TulipColor } from '../Flower/species';

type Kind = 'lily' | 'tulip' | 'daisy' | 'sun' | 'lav' | 'mus';
interface Spec { k: Kind; x: number; s: number; d: number; h?: number; lean?: number; color?: TulipColor; stems?: number; seed: number; full?: boolean }

/*
 * Composição em três planos (fundo, meio, frente). Coordenadas da cena:
 * 1000 de largura, solo da frente em y≈1004. `full` = só em telas largas
 * ou aparelhos mais fortes. Os atrasos (d) desenham a coreografia:
 * o lírio central nasce sozinho; depois o jardim se forma ao redor.
 */
const BACK: Spec[] = [
  { k: 'sun', x: 70, s: 0.5, d: 4.8, seed: 31, full: true },
  { k: 'lav', x: 130, s: 0.55, d: 5.2, stems: 4, seed: 32, full: true },
  { k: 'tulip', x: 235, s: 0.55, d: 6.0, color: 'white', seed: 33 },
  { k: 'daisy', x: 330, s: 0.62, d: 6.6, seed: 34 },
  { k: 'mus', x: 418, s: 0.66, d: 6.4, seed: 35 },
  { k: 'lily', x: 585, s: 0.5, d: 5.4, h: 250, seed: 36 },
  { k: 'daisy', x: 668, s: 0.6, d: 6.8, seed: 37 },
  { k: 'tulip', x: 765, s: 0.55, d: 6.3, color: 'pink', seed: 38 },
  { k: 'lav', x: 880, s: 0.55, d: 5.6, stems: 4, seed: 39, full: true },
  { k: 'sun', x: 945, s: 0.5, d: 5.0, seed: 40, full: true },
];
const MID: Spec[] = [
  { k: 'tulip', x: 120, s: 0.8, d: 5.8, color: 'red', seed: 41, full: true },
  { k: 'daisy', x: 195, s: 0.85, d: 5.4, seed: 42, full: true },
  { k: 'lav', x: 268, s: 0.8, d: 4.4, stems: 5, seed: 43 },
  { k: 'sun', x: 365, s: 0.78, d: 4.2, h: 300, lean: 16, seed: 44 },
  { k: 'tulip', x: 448, s: 0.8, d: 5.0, color: 'pink', seed: 45 },
  { k: 'mus', x: 522, s: 0.85, d: 5.2, seed: 46 },
  { k: 'lily', x: 612, s: 0.8, d: 4.0, h: 240, lean: -14, seed: 47 },
  { k: 'sun', x: 678, s: 0.72, d: 4.6, h: 290, lean: -12, seed: 48 },
  { k: 'lav', x: 752, s: 0.8, d: 4.8, stems: 5, seed: 49 },
  { k: 'daisy', x: 830, s: 0.85, d: 5.6, seed: 50, full: true },
  { k: 'tulip', x: 890, s: 0.8, d: 6.0, color: 'white', seed: 51, full: true },
];
const FRONT: Spec[] = [
  { k: 'sun', x: 140, s: 1.08, d: 4.4, h: 330, lean: 18, seed: 61, full: true },
  { k: 'lily', x: 232, s: 0.95, d: 5.6, h: 250, lean: 12, seed: 62, full: true },
  { k: 'lav', x: 305, s: 1.0, d: 5.0, stems: 5, seed: 63 },
  { k: 'daisy', x: 342, s: 1.1, d: 5.2, h: 130, lean: -14, seed: 64 },
  { k: 'daisy', x: 378, s: 0.98, d: 6.2, h: 100, lean: 8, seed: 65 },
  { k: 'tulip', x: 420, s: 1.05, d: 4.6, h: 175, lean: -10, color: 'red', seed: 66 },
  { k: 'mus', x: 458, s: 1.25, d: 4.9, h: 86, seed: 67 },
  { k: 'lily', x: 500, s: 1.15, d: 2.4, h: 285, lean: 8, seed: 68 },
  { k: 'mus', x: 548, s: 1.25, d: 5.3, h: 94, lean: -4, seed: 69 },
  { k: 'tulip', x: 586, s: 1.0, d: 5.0, h: 165, lean: 12, color: 'pink', seed: 70 },
  { k: 'mus', x: 618, s: 1.08, d: 6.0, h: 70, seed: 71 },
  { k: 'tulip', x: 650, s: 0.95, d: 5.6, h: 150, lean: 6, color: 'white', seed: 72 },
  { k: 'daisy', x: 688, s: 1.1, d: 5.8, h: 120, lean: 10, seed: 73 },
  { k: 'lav', x: 702, s: 1.0, d: 5.4, stems: 5, seed: 74 },
  { k: 'lily', x: 790, s: 0.95, d: 6.0, h: 240, lean: -10, seed: 75, full: true },
  { k: 'sun', x: 862, s: 1.04, d: 4.7, h: 320, lean: -16, seed: 76, full: true },
];

function render(sp: Spec, y: number, lite: boolean): ReactNode {
  const p = { x: sp.x, y, s: sp.s, d: sp.d, seed: sp.seed, h: sp.h, lean: sp.lean };
  switch (sp.k) {
    case 'lily': return <Lily key={sp.seed} {...p} />;
    case 'tulip': return <Tulip key={sp.seed} {...p} color={sp.color} />;
    case 'daisy': return <Daisy key={sp.seed} {...p} />;
    case 'sun': return <Sunflower key={sp.seed} {...p} />;
    case 'lav': return <Lavender key={sp.seed} {...p} stems={lite ? Math.min(3, sp.stems ?? 4) : sp.stems} lite={lite} />;
    case 'mus': return <GrapeHyacinth key={sp.seed} {...p} />;
  }
}

/** Retângulo visível da cena conforme a proporção da tela. */
export function sceneView(portrait: boolean) {
  return portrait ? { x: 290, y: 420, w: 420, h: 580 } : { x: -60, y: 340, w: 1120, h: 660 };
}

interface Props { portrait: boolean; lite: boolean; windy: boolean; grow: boolean; skip?: boolean }

export const AnimatedGarden = memo(function AnimatedGarden({ portrait, lite, windy, grow, skip }: Props) {
  const v = sceneView(portrait);
  const keep = (sp: Spec) => {
    if (sp.full && (lite || portrait)) return false;
    // em telas estreitas só desenha o que fica visível
    return sp.x > v.x - 60 && sp.x < v.x + v.w + 60;
  };
  const layers = useMemo(
    () => ({ back: BACK.filter(keep), mid: MID.filter(keep), front: FRONT.filter(keep) }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [portrait, lite],
  );
  const cls = [grow ? 'pv-grow' : '', windy ? 'pv-windy' : '', skip ? 'pv-skip' : ''].join(' ');
  return (
    <svg
      viewBox={`${v.x} ${v.y} ${v.w} ${v.h}`}
      preserveAspectRatio="xMidYMax meet"
      className={`absolute inset-x-0 bottom-0 w-full ${portrait ? 'h-full' : 'h-[64%]'} ${cls}`}
      aria-hidden="true"
    >
      <defs>
        <radialGradient id="pv-ground" cx="0.5" cy="0.15" r="0.7">
          <stop offset="0" stopColor="#2a0e16" stopOpacity="0.95" />
          <stop offset="1" stopColor="#080608" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="pv-fog" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#080608" stopOpacity="0" />
          <stop offset="1" stopColor="#080608" stopOpacity="0.9" />
        </linearGradient>
      </defs>
      <ellipse cx={500} cy={1010} rx={620} ry={120} fill="url(#pv-ground)" />

      <g opacity={0.42}>
        <Grass x0={-40} x1={1040} y={905} n={lite ? 28 : 70} maxH={36} d={3.0} seed={11} color="#1b3320" />
        {layers.back.map((sp) => render(sp, 905, lite))}
      </g>
      <rect x={-50} y={860} width={1100} height={80} fill="url(#pv-fog)" opacity={0.55} />
      <g opacity={0.78}>
        <Grass x0={-40} x1={1040} y={955} n={lite ? 30 : 64} maxH={48} d={3.6} seed={12} color="#21402a" />
        {layers.mid.map((sp) => render(sp, 952, lite))}
      </g>
      <rect x={-50} y={930} width={1100} height={60} fill="url(#pv-fog)" opacity={0.45} />
      <g>
        {layers.front.map((sp) => render(sp, 1004, lite))}
        <Grass x0={-40} x1={1040} y={1008} n={lite ? 26 : 56} maxH={62} d={4.0} seed={13} color="#2a4c2e" />
      </g>
      {/* ponto de luz de onde nasce a primeira planta */}
      {grow && (
        <g transform="translate(500 1003)">
          <circle r={34} fill="url(#pv-glow)" className="pv-seedlight" />
        </g>
      )}
    </svg>
  );
});
