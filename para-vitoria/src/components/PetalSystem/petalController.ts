/**
 * Controlador global da chuva de pétalas. Qualquer seção pode
 * ajustar a intensidade ou disparar uma rajada, sem prop drilling.
 */
export interface PetalLevel {
  /** pétalas simultâneas */
  petals: number;
  /** partículas luminosas simultâneas */
  motes: number;
  /** multiplicador de vento lateral */
  wind?: number;
  /** 0 = caem de cima; 1 = entram também pela lateral (rajada) */
  gust?: number;
}

type Listener = () => void;

class PetalController {
  level: PetalLevel = { petals: 0, motes: 0, wind: 1, gust: 0 };
  bursts: { x: number; y: number; n: number; palette?: string[] }[] = [];
  scale = 1;
  private listeners = new Set<Listener>();

  set(level: Partial<PetalLevel>) {
    this.level = { ...this.level, ...level };
    this.listeners.forEach((l) => l());
  }
  /** rajada em coordenadas de viewport (px) */
  burst(x: number, y: number, n = 14, palette?: string[]) {
    this.bursts.push({ x, y, n, palette });
  }
  subscribe(l: Listener) {
    this.listeners.add(l);
    return () => this.listeners.delete(l);
  }
}

export const petals = new PetalController();
