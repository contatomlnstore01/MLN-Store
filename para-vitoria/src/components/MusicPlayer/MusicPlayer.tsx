import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronDown, ListMusic, Music2, Pause, Play, SkipBack, SkipForward, Volume1, Volume2, VolumeX } from 'lucide-react';
import { useMusic } from './MusicContext';

const fmt = (s: number) => (Number.isFinite(s) && s > 0 ? `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}` : '0:00');

function Cover({ src, size, spin }: { src: string; size: number; spin?: boolean }) {
  const [failed, setFailed] = useState<string | null>(null);
  const bad = failed === src;
  return (
    <div
      className="relative shrink-0 overflow-hidden rounded-xl border border-white/10 shadow-[0_6px_24px_rgba(0,0,0,.5)]"
      style={{ width: size, height: size, background: 'radial-gradient(circle at 30% 25%, #9e263e, #450d1d 60%, #12090d)' }}
    >
      {!bad && <img src={src} alt="" width={size} height={size} loading="lazy" decoding="async" onError={() => setFailed(src)} className="h-full w-full object-cover" />}
      {bad && (
        <div className="absolute inset-0 grid place-items-center">
          <Music2 size={size * 0.38} className={`text-ouro/80 ${spin ? 'animate-pulse' : ''}`} strokeWidth={1.4} />
        </div>
      )}
    </div>
  );
}

function Eq({ on }: { on: boolean }) {
  return (
    <span className={`eq ${on ? 'on' : ''}`} aria-hidden="true">
      <i /><i /><i /><i />
    </span>
  );
}

/** Mini player persistente — compacto no celular, expansível com lista e volume. */
export function MusicPlayer({ visible }: { visible: boolean }) {
  const m = useMusic();
  const [open, setOpen] = useState(false);
  const pct = m.duration ? (m.currentTime / m.duration) * 100 : 0;
  const VolIcon = m.volume === 0 ? VolumeX : m.volume < 0.5 ? Volume1 : Volume2;
  const unavailable = m.status === 'unavailable';
  const curMissing = m.missing.includes(m.index);

  return (
    <AnimatePresence>
      {visible && (
        <motion.aside
          aria-label="Player de música"
          initial={{ y: 120, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: 120, opacity: 0 }}
          transition={{ duration: 1.1, ease: [0.22, 1, 0.36, 1], delay: 0.6 }}
          className="fixed bottom-[max(12px,env(safe-area-inset-bottom))] left-3 right-3 z-50 sm:left-auto sm:right-5 sm:w-[360px]"
        >
          <motion.div layout transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }} className="overflow-hidden rounded-[22px] border border-white/10 bg-[#12090d]/80 shadow-[0_20px_60px_rgba(0,0,0,.6)] backdrop-blur-xl">
            {/* barra de progresso fina */}
            <div className="h-[2px] w-full bg-white/5">
              <div className="h-full bg-gradient-to-r from-bordo via-rubi to-ouro transition-[width] duration-300" style={{ width: `${pct}%` }} />
            </div>

            <div className="flex items-center gap-3 p-2.5 pr-2">
              <button className="rounded-xl" onClick={() => setOpen((o) => !o)} aria-label={open ? 'Recolher player' : 'Expandir player'}>
                <Cover src={m.track.capa} size={46} spin={m.playing} />
              </button>
              <button className="min-w-0 flex-1 text-left" onClick={() => setOpen((o) => !o)}>
                <AnimatePresence mode="wait">
                  <motion.div key={m.index} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.35 }}>
                    <div className="flex items-center gap-2">
                      <p className="truncate font-serif text-[1.08rem] leading-tight text-nevoa">{m.track.titulo}</p>
                      <Eq on={m.playing} />
                    </div>
                    <p className="truncate text-[0.72rem] tracking-wide text-nevoa/55">
                      {unavailable ? 'Arquivos de áudio não encontrados' : curMissing ? 'Arquivo ausente · pulando' : m.track.artista}
                    </p>
                  </motion.div>
                </AnimatePresence>
              </button>
              <button className="btn-ghost hidden sm:inline-flex" onClick={m.prev} aria-label="Música anterior" disabled={unavailable}>
                <SkipBack size={18} />
              </button>
              <button
                onClick={m.toggle}
                disabled={unavailable}
                aria-label={m.playing ? 'Pausar' : 'Tocar'}
                className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-nevoa text-noite shadow-[0_0_24px_rgba(245,237,240,.25)] transition active:scale-90 disabled:opacity-40"
              >
                {m.playing ? <Pause size={18} fill="currentColor" /> : <Play size={18} fill="currentColor" className="translate-x-[1px]" />}
              </button>
              <button className="btn-ghost" onClick={m.next} aria-label="Próxima música" disabled={unavailable}>
                <SkipForward size={18} />
              </button>
            </div>

            <AnimatePresence initial={false}>
              {open && (
                <motion.div
                  key="panel"
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                  className="overflow-hidden"
                >
                  <div className="space-y-4 px-4 pb-4 pt-1">
                    {unavailable && (
                      <p className="rounded-xl border border-ouro/25 bg-ouro/5 p-3 text-[0.78rem] leading-relaxed text-nevoa/75">
                        As músicas ainda não foram adicionadas. Coloque os arquivos em <code className="text-ouro">public/audio/</code> e as capas em <code className="text-ouro">public/covers/</code> (veja o LEIA-ME).
                      </p>
                    )}
                    <div>
                      <input
                        type="range"
                        min={0}
                        max={m.duration || 1}
                        step={0.5}
                        value={m.currentTime}
                        onChange={(e) => m.seek(Number(e.target.value))}
                        aria-label="Posição da música"
                        className="pv-range w-full"
                        style={{ ['--p' as string]: `${pct}%` }}
                      />
                      <div className="mt-1 flex justify-between text-[0.68rem] tabular-nums text-nevoa/45">
                        <span>{fmt(m.currentTime)}</span>
                        <span>{fmt(m.duration)}</span>
                      </div>
                    </div>
                    <div className="flex items-center justify-between">
                      <button className="btn-ghost" onClick={m.prev} aria-label="Música anterior" disabled={unavailable}><SkipBack size={20} /></button>
                      <button onClick={m.toggle} disabled={unavailable} aria-label={m.playing ? 'Pausar' : 'Tocar'} className="grid h-14 w-14 place-items-center rounded-full border border-ouro/40 bg-gradient-to-b from-bordo to-vinho text-nevoa shadow-[0_0_30px_rgba(158,38,62,.45)] transition active:scale-90 disabled:opacity-40">
                        {m.playing ? <Pause size={22} fill="currentColor" /> : <Play size={22} fill="currentColor" className="translate-x-[1px]" />}
                      </button>
                      <button className="btn-ghost" onClick={m.next} aria-label="Próxima música" disabled={unavailable}><SkipForward size={20} /></button>
                    </div>
                    <div className="flex items-center gap-3">
                      <button className="btn-ghost !min-h-9 !min-w-9" onClick={() => m.setVolume(m.volume > 0 ? 0 : 0.7)} aria-label="Silenciar ou restaurar volume">
                        <VolIcon size={17} />
                      </button>
                      <input type="range" min={0} max={1} step={0.01} value={m.volume} onChange={(e) => m.setVolume(Number(e.target.value))} aria-label="Volume" className="pv-range flex-1" style={{ ['--p' as string]: `${m.volume * 100}%` }} />
                    </div>
                    <div>
                      <p className="mb-2 flex items-center gap-2 text-[0.66rem] uppercase tracking-[0.25em] text-ouro/80"><ListMusic size={13} /> Nossa playlist</p>
                      <ol className="space-y-1">
                        {m.tracks.map((tr, i) => {
                          const miss = m.missing.includes(i);
                          const cur = i === m.index;
                          return (
                            <li key={tr.arquivo}>
                              <button
                                onClick={() => m.playIndex(i)}
                                disabled={miss}
                                className={`flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left transition ${cur ? 'bg-white/[.06]' : 'hover:bg-white/[.04]'} disabled:opacity-40`}
                              >
                                <span className="w-4 text-center text-[0.7rem] tabular-nums text-nevoa/40">{cur && m.playing ? <Eq on /> : i + 1}</span>
                                <span className="min-w-0 flex-1">
                                  <span className={`block truncate text-[0.86rem] ${cur ? 'text-nevoa' : 'text-nevoa/75'}`}>{tr.titulo}</span>
                                  <span className="block truncate text-[0.7rem] text-nevoa/40">{miss ? 'arquivo não encontrado' : tr.artista}</span>
                                </span>
                              </button>
                            </li>
                          );
                        })}
                      </ol>
                    </div>
                    <button className="btn-ghost mx-auto flex w-full !min-h-8 text-[0.7rem] text-nevoa/40" onClick={() => setOpen(false)} aria-label="Recolher player">
                      <ChevronDown size={16} />
                    </button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        </motion.aside>
      )}
    </AnimatePresence>
  );
}
