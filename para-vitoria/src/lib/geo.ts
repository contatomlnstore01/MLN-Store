export type Pt = [number, number];

/** Ponto numa curva cúbica de Bézier. */
export function bez(p0: Pt, p1: Pt, p2: Pt, p3: Pt, t: number): Pt {
  const u = 1 - t;
  const a = u * u * u, b = 3 * u * u * t, c = 3 * u * t * t, d = t * t * t;
  return [a * p0[0] + b * p1[0] + c * p2[0] + d * p3[0], a * p0[1] + b * p1[1] + c * p2[1] + d * p3[1]];
}

/** Tangente (ângulo em graus, 0 = para cima) numa cúbica. */
export function bezAngle(p0: Pt, p1: Pt, p2: Pt, p3: Pt, t: number): number {
  const u = 1 - t;
  const dx = 3 * u * u * (p1[0] - p0[0]) + 6 * u * t * (p2[0] - p1[0]) + 3 * t * t * (p3[0] - p2[0]);
  const dy = 3 * u * u * (p1[1] - p0[1]) + 6 * u * t * (p2[1] - p1[1]) + 3 * t * t * (p3[1] - p2[1]);
  return (Math.atan2(dx, -dy) * 180) / Math.PI;
}

/** Caule: base em (0,0), topo em (lean,-h), com curvatura orgânica. */
export function stemCurve(h: number, lean: number, bend = 0): [Pt, Pt, Pt, Pt] {
  return [
    [0, 0],
    [lean * 0.05 - bend * 0.6, -h * 0.34],
    [lean * 0.75 + bend, -h * 0.7],
    [lean, -h],
  ];
}

export const pathOf = (c: [Pt, Pt, Pt, Pt]) =>
  `M${c[0][0].toFixed(1)} ${c[0][1].toFixed(1)} C${c[1][0].toFixed(1)} ${c[1][1].toFixed(1)} ${c[2][0].toFixed(1)} ${c[2][1].toFixed(1)} ${c[3][0].toFixed(1)} ${c[3][1].toFixed(1)}`;

/** PRNG determinístico (as flores ficam iguais a cada renderização). */
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Folha apontando para cima, base na origem. */
export const leafPath = (len: number, w: number, curl = 0) =>
  `M0 0 C${(w * 1.1 + curl).toFixed(1)} ${(-len * 0.28).toFixed(1)} ${(w * 0.75 + curl * 2).toFixed(1)} ${(-len * 0.72).toFixed(1)} ${(curl * 2.4).toFixed(1)} ${-len} C${(-w * 0.55 + curl * 2).toFixed(1)} ${(-len * 0.7).toFixed(1)} ${(-w * 0.95 + curl).toFixed(1)} ${(-len * 0.3).toFixed(1)} 0 0Z`;
