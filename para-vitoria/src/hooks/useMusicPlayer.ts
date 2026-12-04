import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Faixa } from '../data/playlist';

export type PlayerStatus = 'idle' | 'loading' | 'playing' | 'paused' | 'unavailable';

export interface MusicApi {
  tracks: Faixa[];
  index: number;
  track: Faixa;
  status: PlayerStatus;
  playing: boolean;
  started: boolean;
  volume: number;
  currentTime: number;
  duration: number;
  missing: number[];
  allMissing: boolean;
  /** Primeiro toque: precisa ser chamado dentro do evento de clique. */
  start: () => void;
  toggle: () => void;
  next: () => void;
  prev: () => void;
  playIndex: (i: number) => void;
  seek: (t: number) => void;
  setVolume: (v: number) => void;
}

/**
 * Motor do player: um único <audio>, ordem fixa, avanço automático,
 * transições suaves de volume entre faixas e tolerância a arquivos ausentes.
 */
export function useMusicPlayer(tracks: Faixa[], initialVolume = 0.7): MusicApi {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [index, setIndex] = useState(0);
  const [status, setStatus] = useState<PlayerStatus>('idle');
  const [started, setStarted] = useState(false);
  const [volume, setVolumeState] = useState(initialVolume);
  const [time, setTime] = useState({ c: 0, d: 0 });
  const [missing, setMissing] = useState<number[]>([]);
  const indexRef = useRef(0);
  const volRef = useRef(initialVolume);
  const missingRef = useRef<Set<number>>(new Set());
  const fadeRaf = useRef(0);
  const wantPlay = useRef(false);

  const fadeTo = useCallback((target: number, ms: number, done?: () => void) => {
    const a = audioRef.current;
    if (!a) return;
    cancelAnimationFrame(fadeRaf.current);
    const from = a.volume;
    const t0 = performance.now();
    const step = (now: number) => {
      const k = Math.min(1, (now - t0) / ms);
      const e = k * k * (3 - 2 * k);
      try { a.volume = Math.max(0, Math.min(1, from + (target - from) * e)); } catch { /* iOS: volume somente leitura */ }
      if (k < 1) fadeRaf.current = requestAnimationFrame(step);
      else done?.();
    };
    fadeRaf.current = requestAnimationFrame(step);
  }, []);

  const load = useCallback((i: number, autoplay: boolean, fadeIn = 900) => {
    const a = audioRef.current;
    if (!a) return;
    indexRef.current = i;
    setIndex(i);
    setTime({ c: 0, d: 0 });
    a.src = tracks[i].arquivo;
    a.load();
    wantPlay.current = autoplay;
    if (autoplay) {
      setStatus('loading');
      try { a.volume = 0; } catch { /* iOS */ }
      a.play()
        .then(() => fadeTo(volRef.current, fadeIn))
        .catch((err: DOMException) => {
          if (err?.name === 'NotAllowedError') setStatus('paused');
          // erros de arquivo são tratados no evento "error"
        });
    } else setStatus('paused');
  }, [tracks, fadeTo]);

  const nextAvailable = useCallback((from: number, dir: 1 | -1) => {
    for (let k = 1; k <= tracks.length; k++) {
      const j = (from + dir * k + tracks.length) % tracks.length;
      if (!missingRef.current.has(j)) return j;
    }
    return -1;
  }, [tracks.length]);

  // cria o elemento de áudio uma única vez
  useEffect(() => {
    const a = new Audio();
    a.preload = 'metadata';
    audioRef.current = a;
    const onTime = () => setTime({ c: a.currentTime, d: Number.isFinite(a.duration) ? a.duration : 0 });
    const onPlay = () => setStatus('playing');
    const onPause = () => setStatus((s) => (s === 'unavailable' ? s : 'paused'));
    const onWaiting = () => setStatus('loading');
    const onEnded = () => {
      const j = nextAvailable(indexRef.current, 1);
      if (j >= 0) load(j, true, 1400);
    };
    const onError = () => {
      if (!a.getAttribute('src') && !a.src) return;
      missingRef.current.add(indexRef.current);
      setMissing([...missingRef.current]);
      if (missingRef.current.size >= tracks.length) {
        setStatus('unavailable');
        return;
      }
      if (wantPlay.current) {
        const j = nextAvailable(indexRef.current, 1);
        if (j >= 0) setTimeout(() => load(j, true), 250);
      } else setStatus('paused');
    };
    a.addEventListener('timeupdate', onTime);
    a.addEventListener('loadedmetadata', onTime);
    a.addEventListener('playing', onPlay);
    a.addEventListener('pause', onPause);
    a.addEventListener('waiting', onWaiting);
    a.addEventListener('ended', onEnded);
    a.addEventListener('error', onError);
    return () => {
      a.pause();
      a.removeAttribute('src');
      a.removeEventListener('timeupdate', onTime);
      a.removeEventListener('loadedmetadata', onTime);
      a.removeEventListener('playing', onPlay);
      a.removeEventListener('pause', onPause);
      a.removeEventListener('waiting', onWaiting);
      a.removeEventListener('ended', onEnded);
      a.removeEventListener('error', onError);
    };
  }, [load, nextAvailable, tracks.length]);

  const start = useCallback(() => {
    if (started) return;
    setStarted(true);
    load(0, true, 2600);
  }, [started, load]);

  const toggle = useCallback(() => {
    const a = audioRef.current;
    if (!a) return;
    if (!started) { setStarted(true); load(indexRef.current, true); return; }
    if (status === 'unavailable') return;
    if (a.paused) {
      wantPlay.current = true;
      if (!a.getAttribute('src')) { load(indexRef.current, true); return; }
      try { a.volume = 0; } catch { /* iOS */ }
      a.play().then(() => fadeTo(volRef.current, 500)).catch(() => setStatus('paused'));
    } else {
      wantPlay.current = false;
      fadeTo(0, 280, () => a.pause());
    }
  }, [started, status, load, fadeTo]);

  const switchTo = useCallback((j: number) => {
    const a = audioRef.current;
    if (!a || j < 0) return;
    setStarted(true);
    const playingNow = !a.paused;
    if (playingNow) fadeTo(0, 350, () => load(j, true));
    else load(j, true);
  }, [fadeTo, load]);

  const next = useCallback(() => switchTo(nextAvailable(indexRef.current, 1)), [switchTo, nextAvailable]);
  const prev = useCallback(() => {
    const a = audioRef.current;
    if (a && a.currentTime > 4) { a.currentTime = 0; return; }
    switchTo(nextAvailable(indexRef.current, -1));
  }, [switchTo, nextAvailable]);
  const playIndex = useCallback((i: number) => { if (!missingRef.current.has(i)) switchTo(i); }, [switchTo]);
  const seek = useCallback((tt: number) => { const a = audioRef.current; if (a && Number.isFinite(a.duration)) a.currentTime = tt; }, []);
  const setVolume = useCallback((v: number) => {
    volRef.current = v;
    setVolumeState(v);
    cancelAnimationFrame(fadeRaf.current);
    try { if (audioRef.current) audioRef.current.volume = v; } catch { /* iOS */ }
  }, []);

  // Media Session: controles na tela de bloqueio do celular
  useEffect(() => {
    if (!('mediaSession' in navigator) || !started) return;
    const tr = tracks[index];
    try {
      navigator.mediaSession.metadata = new MediaMetadata({ title: tr.titulo, artist: tr.artista, album: 'Para Vitória', artwork: [{ src: tr.capa, sizes: '512x512' }] });
      navigator.mediaSession.setActionHandler('play', toggle);
      navigator.mediaSession.setActionHandler('pause', toggle);
      navigator.mediaSession.setActionHandler('nexttrack', next);
      navigator.mediaSession.setActionHandler('previoustrack', prev);
    } catch { /* navegador sem suporte completo */ }
  }, [index, started, tracks, toggle, next, prev]);

  return useMemo(() => ({
    tracks, index, track: tracks[index], status, playing: status === 'playing', started, volume,
    currentTime: time.c, duration: time.d, missing, allMissing: missing.length >= tracks.length,
    start, toggle, next, prev, playIndex, seek, setVolume,
  }), [tracks, index, status, started, volume, time, missing, start, toggle, next, prev, playIndex, seek, setVolume]);
}
