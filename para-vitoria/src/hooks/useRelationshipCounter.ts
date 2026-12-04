import { useEffect, useState } from 'react';

/**
 * Converte "AAAA-MM-DD" para o instante UTC da meia-noite local no fuso
 * informado (ex.: America/Sao_Paulo), usando Intl — sem depender do fuso
 * do aparelho. Funciona mesmo se o fuso tiver horário de verão.
 */
export function zonedMidnight(dateStr: string, timeZone: string): number {
  const [y, m, d] = dateStr.split('-').map(Number);
  const guess = Date.UTC(y, m - 1, d, 0, 0, 0);
  const offsetAt = (ts: number) => {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit',
    }).formatToParts(new Date(ts));
    const g = (t: string) => Number(parts.find((p) => p.type === t)?.value);
    const asUtc = Date.UTC(g('year'), g('month') - 1, g('day'), g('hour') % 24, g('minute'), g('second'));
    return asUtc - ts;
  };
  let ts = guess - offsetAt(guess);
  ts = guess - offsetAt(ts); // segunda passada corrige transições de fuso
  return ts;
}

export interface Elapsed { days: number; hours: number; minutes: number; seconds: number; future: boolean; start: number }

export function elapsedSince(start: number, now = Date.now()): Elapsed {
  const diff = now - start;
  const future = diff < 0;
  let s = Math.floor(Math.abs(diff) / 1000);
  const days = Math.floor(s / 86400); s -= days * 86400;
  const hours = Math.floor(s / 3600); s -= hours * 3600;
  const minutes = Math.floor(s / 60); s -= minutes * 60;
  return { days, hours, minutes, seconds: s, future, start };
}

/** Contador em tempo real; recalcula a partir do relógio a cada tique (não acumula erro). */
export function useRelationshipCounter(dateStr: string, timeZone: string): Elapsed {
  const [start] = useState(() => zonedMidnight(dateStr, timeZone));
  const [v, setV] = useState(() => elapsedSince(start));
  useEffect(() => {
    let id = 0;
    const tick = () => {
      setV(elapsedSince(start));
      id = window.setTimeout(tick, 1000 - (Date.now() % 1000) + 5);
    };
    tick();
    return () => clearTimeout(id);
  }, [start]);
  return v;
}
