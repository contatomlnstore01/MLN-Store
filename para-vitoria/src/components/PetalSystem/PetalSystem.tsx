import { useEffect, useRef } from 'react';
import { petals as ctrl } from './petalController';
import { isLiteDevice, prefersReducedMotion } from '../../lib/device';

/* Paleta natural das pétalas: bordô, rubi, rosas, brancos de lírio, lilases e um pouco de girassol. */
const PALETTE = ['#9e263e', '#70172d', '#c2415d', '#e08aa5', '#f3d3dc', '#f8f2ee', '#efe7da', '#a88bd8', '#8f73c4', '#f0bd3c'];
const WEIGHTS = [4, 3, 3, 3, 2, 3, 2, 2, 1, 1];

interface Petal {
  x: number; y: number; vx: number; vy: number;
  rot: number; vr: number; flip: number; vflip: number;
  size: number; z: number; alpha: number; sprite: number;
  swayA: number; swayF: number; phase: number; life: number; fade: number;
  mote: boolean;
}

function makeSprite(color: string, w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d')!;
  const grad = g.createLinearGradient(0, h, 0, 0);
  grad.addColorStop(0, shade(color, -0.28));
  grad.addColorStop(0.55, color);
  grad.addColorStop(1, shade(color, 0.18));
  g.fillStyle = grad;
  g.beginPath();
  g.moveTo(w / 2, h);
  g.bezierCurveTo(w * 1.02, h * 0.72, w * 0.98, h * 0.18, w * 0.56, 0);
  g.quadraticCurveTo(w * 0.5, h * 0.08, w * 0.44, 0);
  g.bezierCurveTo(w * 0.02, h * 0.18, -w * 0.02, h * 0.72, w / 2, h);
  g.fill();
  g.globalAlpha = 0.18;
  g.strokeStyle = '#fff';
  g.lineWidth = 1;
  g.beginPath();
  g.moveTo(w / 2, h * 0.92);
  g.quadraticCurveTo(w * 0.46, h * 0.5, w * 0.52, h * 0.1);
  g.stroke();
  return c;
}
function makeMote(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = c.height = 32;
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  grad.addColorStop(0, 'rgba(255,243,220,1)');
  grad.addColorStop(0.25, 'rgba(240,201,138,0.6)');
  grad.addColorStop(1, 'rgba(158,38,62,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 32, 32);
  return c;
}
function shade(hex: string, amt: number) {
  const n = parseInt(hex.slice(1), 16);
  let r = (n >> 16) & 255, gg = (n >> 8) & 255, b = n & 255;
  const f = (v: number) => Math.max(0, Math.min(255, Math.round(amt < 0 ? v * (1 + amt) : v + (255 - v) * amt)));
  r = f(r); gg = f(gg); b = f(b);
  return `rgb(${r},${gg},${b})`;
}
function pickIndex() {
  const total = WEIGHTS.reduce((a, b) => a + b, 0);
  let k = Math.random() * total;
  for (let i = 0; i < WEIGHTS.length; i++) { k -= WEIGHTS[i]; if (k <= 0) return i; }
  return 0;
}

/** Canvas fixo, sem interação, que desenha pétalas e partículas luminosas. */
export function PetalSystem() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current!;
    const ctx = canvas.getContext('2d')!;
    const lite = isLiteDevice();
    const reduced = prefersReducedMotion();
    ctrl.scale = reduced ? 0.35 : lite ? 0.55 : 1;
    const dpr = Math.min(window.devicePixelRatio || 1, lite ? 1 : 1.5);
    const sprites = PALETTE.map((c) => makeSprite(c, 40, 56));
    const mote = makeMote();
    let W = 0, H = 0;
    const resize = () => {
      W = window.innerWidth; H = window.innerHeight;
      canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
      canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    const list: Petal[] = [];
    const spawn = (mote: boolean, opts?: { x?: number; y?: number; burst?: boolean; sprite?: number; fromSide?: boolean }): Petal => {
      const z = 0.35 + Math.random() * 0.75; // profundidade: menor = mais distante
      const base = Math.min(W, 900) / 900;
      const side = opts?.fromSide;
      return {
        x: opts?.x ?? (side ? -30 : Math.random() * W),
        y: opts?.y ?? (side ? Math.random() * H * 0.8 : -40 - Math.random() * H * 0.25),
        vx: opts?.burst ? (Math.random() - 0.5) * 220 * z : side ? 60 + Math.random() * 90 : (Math.random() - 0.3) * 18,
        vy: mote ? -(6 + Math.random() * 14) : opts?.burst ? -(80 + Math.random() * 160) * z : (26 + Math.random() * 34) * z,
        rot: Math.random() * Math.PI * 2,
        vr: (Math.random() - 0.5) * 1.8,
        flip: Math.random() * Math.PI * 2,
        vflip: 0.8 + Math.random() * 2.2,
        size: mote ? 2 + Math.random() * 4 : (9 + Math.random() * 9) * z * (0.75 + base * 0.45),
        z,
        alpha: mote ? 0.35 + Math.random() * 0.55 : 0.55 + z * 0.45,
        sprite: opts?.sprite ?? pickIndex(),
        swayA: 12 + Math.random() * 26,
        swayF: 0.5 + Math.random() * 1.1,
        phase: Math.random() * 10,
        life: 0,
        fade: 0,
        mote,
      };
    };

    let last = performance.now();
    let raf = 0;
    let running = true;
    let acc = 0;

    const frame = (now: number) => {
      if (!running) return;
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const lv = ctrl.level;
      const want = Math.round(lv.petals * ctrl.scale);
      const wantM = Math.round(lv.motes * ctrl.scale);
      let nP = 0, nM = 0;
      for (const p of list) p.mote ? nM++ : nP++;
      // nascimento gradual, para não surgirem todas juntas
      acc += dt;
      if (acc > 0.06) {
        acc = 0;
        if (nP < want) list.push(spawn(false, { fromSide: (lv.gust ?? 0) > Math.random() }));
        if (nM < wantM) list.push(spawn(true, { x: Math.random() * W, y: H * (0.3 + Math.random() * 0.75) }));
      }
      while (ctrl.bursts.length) {
        const b = ctrl.bursts.shift()!;
        const n = Math.round(b.n * Math.max(0.5, ctrl.scale));
        for (let i = 0; i < n; i++) list.push(spawn(false, { x: b.x + (Math.random() - 0.5) * 30, y: b.y + (Math.random() - 0.5) * 30, burst: true }));
      }
      ctx.clearRect(0, 0, W, H);
      const wind = lv.wind ?? 1;
      const t = now / 1000;
      for (let i = list.length - 1; i >= 0; i--) {
        const p = list[i];
        p.life += dt;
        const excess = p.mote ? nM > wantM : nP > want;
        p.fade = Math.min(1, p.fade + dt * 1.4);
        if (excess && p.life > 1) p.alpha -= dt * 0.25;
        if (p.mote) {
          p.x += (Math.sin(t * p.swayF + p.phase) * 8 + p.vx) * dt;
          p.y += p.vy * dt;
          const tw = 0.55 + 0.45 * Math.sin(t * (1.2 + p.swayF) + p.phase);
          ctx.globalAlpha = Math.max(0, p.alpha * tw * p.fade);
          const s = p.size * 4;
          ctx.drawImage(mote, p.x - s / 2, p.y - s / 2, s, s);
          if (p.y < -20 || p.alpha <= 0 || p.life > 14) list.splice(i, 1);
          continue;
        }
        // física simples: gravidade leve, arrasto, vento oscilante e tombamento 3D
        p.vy += (p.vy < 40 * p.z ? 60 : 0) * dt;
        p.vx += (Math.sin(t * 0.35 + p.phase) * 10 * wind - p.vx * 0.6) * dt;
        p.x += (p.vx + Math.sin(t * p.swayF + p.phase) * p.swayA * p.z) * dt;
        p.y += p.vy * dt;
        p.rot += p.vr * dt;
        p.flip += p.vflip * dt;
        const sx = Math.cos(p.flip);
        ctx.globalAlpha = Math.max(0, Math.min(1, p.alpha * p.fade));
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.scale(0.25 + Math.abs(sx) * 0.75, 1);
        const sp = sprites[p.sprite];
        const w = p.size, h = p.size * 1.4;
        ctx.drawImage(sp, -w / 2, -h / 2, w, h);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        if (p.y > H + 50 || p.x > W + 80 || p.x < -90 || p.alpha <= 0) list.splice(i, 1);
      }
      ctx.globalAlpha = 1;
    };
    raf = requestAnimationFrame(frame);

    const vis = () => {
      if (document.hidden) { running = false; cancelAnimationFrame(raf); }
      else if (!running) { running = true; last = performance.now(); raf = requestAnimationFrame(frame); }
    };
    document.addEventListener('visibilitychange', vis);
    return () => {
      running = false;
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', vis);
    };
  }, []);

  return <canvas ref={ref} aria-hidden="true" className="pointer-events-none fixed inset-0 z-40" />;
}
