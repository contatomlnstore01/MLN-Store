import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AnimatedGarden } from '../AnimatedGarden/AnimatedGarden';
import { LetterReveal, WordReveal } from '../Text/AnimatedText';
import { petals } from '../PetalSystem/petalController';
import { useMusic } from '../MusicPlayer/MusicContext';
import { usePortrait } from '../../hooks/useViewport';
import { isLiteDevice, prefersReducedMotion } from '../../lib/device';
import { personalizacao } from '../../data/personalizacao';

/*
 * Sequência cinematográfica da abertura.
 *  01 escuridão → 02 luz no solo e primeiro lírio → 03 jardim em planos
 *  04 florescimento individual → 05 luz/pétalas/afastamento da câmera
 *  06 frase + nome + botão → 07 primeiro toque, música e transição.
 */
type Phase = 'dark' | 'glow' | 'growing' | 'bloom' | 'phrase' | 'name' | 'cta' | 'leaving';
const ORDER: Phase[] = ['dark', 'glow', 'growing', 'bloom', 'phrase', 'name', 'cta', 'leaving'];
const at = (p: Phase, q: Phase) => ORDER.indexOf(p) >= ORDER.indexOf(q);

const TIMELINE: [Phase, number][] = [
  ['glow', 1.0],
  ['growing', 1.6],
  ['bloom', 12.2],
  ['phrase', 13.4],
  ['name', 15.4],
  ['cta', 17.6],
];
const FAST: [Phase, number][] = [
  ['glow', 0.1],
  ['growing', 0.2],
  ['bloom', 1.0],
  ['phrase', 1.6],
  ['name', 3.0],
  ['cta', 4.6],
];

export function Intro({ onDone }: { onDone: () => void }) {
  const music = useMusic();
  const portrait = usePortrait();
  const [lite] = useState(isLiteDevice);
  const [phase, setPhase] = useState<Phase>('dark');
  const [skip, setSkip] = useState(prefersReducedMotion);
  const [showSkip, setShowSkip] = useState(false);
  const timers = useRef<number[]>([]);
  const ab = personalizacao.abertura;

  const schedule = (tl: [Phase, number][]) => {
    timers.current.forEach(clearTimeout);
    timers.current = tl.map(([p, s]) => window.setTimeout(() => setPhase((cur) => (at(cur, p) ? cur : p)), s * 1000));
  };

  useEffect(() => {
    document.body.classList.add('locked');
    schedule(skip ? FAST : TIMELINE);
    const sk = window.setTimeout(() => setShowSkip(true), 4200);
    return () => {
      timers.current.forEach(clearTimeout);
      clearTimeout(sk);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // atmosfera por fase
  useEffect(() => {
    if (phase === 'glow') petals.set({ petals: 0, motes: 8, wind: 0.6, gust: 0 });
    if (phase === 'growing') petals.set({ motes: 14 });
    if (phase === 'bloom') petals.set({ petals: 7, motes: 24, wind: 0.8 });
  }, [phase]);

  const doSkip = () => {
    setSkip(true);
    setShowSkip(false);
    schedule(FAST.map(([p, s]) => [p, Math.max(0.1, s - 0.6)] as [Phase, number]));
  };

  const enter = (e: { currentTarget: HTMLElement }) => {
    if (phase === 'leaving') return;
    music.start(); // dentro do gesto: o navegador autoriza o áudio aqui
    setPhase('leaving');
    timers.current.forEach(clearTimeout);
    const r = e.currentTarget.getBoundingClientRect();
    petals.burst(r.left + r.width / 2, r.top + r.height / 2, 26);
    petals.set({ petals: 70, motes: 30, wind: 2.4, gust: 0.55 });
    timers.current.push(window.setTimeout(() => petals.set({ petals: 30, gust: 0.2, wind: 1.4 }), 2600));
    timers.current.push(window.setTimeout(() => {
      document.body.classList.remove('locked');
      onDone();
    }, 3300));
  };

  const glowMove = (e: PointerEvent<HTMLButtonElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty('--mx', `${((e.clientX - r.left) / r.width) * 100}%`);
    e.currentTarget.style.setProperty('--my', `${((e.clientY - r.top) / r.height) * 100}%`);
  };

  const leaving = phase === 'leaving';

  return (
    <motion.div
      className="fixed inset-0 z-30 overflow-hidden bg-noite"
      exit={{ opacity: 0 }}
      transition={{ duration: 1.6, ease: 'easeInOut' }}
      role="dialog"
      aria-label="Abertura"
    >
      {/* luz central sutil (cena 01) */}
      <motion.div
        className="pointer-events-none absolute inset-0"
        initial={{ opacity: 0 }}
        animate={{ opacity: at(phase, 'glow') ? 1 : 0 }}
        transition={{ duration: 4, ease: 'easeInOut' }}
        style={{ background: 'radial-gradient(ellipse 60% 55% at 50% 78%, rgba(112,23,45,.42), rgba(69,13,29,.16) 45%, transparent 75%)' }}
      />
      {/* iluminação do jardim formado (cena 05) */}
      <motion.div
        className="pointer-events-none absolute inset-0"
        initial={{ opacity: 0 }}
        animate={{ opacity: at(phase, 'bloom') ? 1 : 0 }}
        transition={{ duration: 3.2, ease: 'easeInOut' }}
        style={{ background: 'radial-gradient(ellipse 75% 50% at 50% 88%, rgba(240,201,138,.16), rgba(158,38,62,.2) 40%, transparent 72%)' }}
      />

      {/* câmera: leve afastamento ao revelar o jardim */}
      <motion.div
        className="absolute inset-0"
        initial={{ scale: 1.16, y: '2.5%' }}
        animate={at(phase, 'bloom') ? { scale: 1, y: '0%' } : { scale: 1.16, y: '2.5%' }}
        transition={{ duration: skip ? 1.2 : 3.6, ease: [0.45, 0.05, 0.3, 1] }}
        style={{ transformOrigin: '50% 90%' }}
      >
        {at(phase, 'growing') && <AnimatedGarden portrait={portrait} lite={lite} grow windy={leaving} skip={skip} />}
      </motion.div>

      {/* véu para legibilidade do texto */}
      <motion.div
        className="pointer-events-none absolute inset-x-0 top-0 h-[62%]"
        initial={{ opacity: 0 }}
        animate={{ opacity: at(phase, 'phrase') ? 1 : 0 }}
        transition={{ duration: 2 }}
        style={{ background: 'radial-gradient(ellipse 80% 70% at 50% 30%, rgba(8,6,8,.75), rgba(8,6,8,.35) 55%, transparent 80%)' }}
      />

      {/* luz avermelhada do primeiro toque (cena 07) */}
      <motion.div
        className="pointer-events-none absolute inset-0"
        initial={{ opacity: 0 }}
        animate={{ opacity: leaving ? 1 : 0 }}
        transition={{ duration: 1.4, ease: 'easeOut' }}
        style={{ background: 'radial-gradient(ellipse 90% 70% at 50% 60%, rgba(158,38,62,.55), rgba(112,23,45,.35) 45%, rgba(8,6,8,.2) 80%)', mixBlendMode: 'screen' }}
      />

      <div className="absolute inset-x-0 top-0 flex flex-col items-center px-6 pt-[max(13vh,72px)] text-center sm:pt-[11vh]">
        <AnimatePresence>
          {at(phase, 'phrase') && !leaving && (
            <motion.div key="phrase" exit={{ opacity: 0, y: -10, filter: 'blur(6px)' }} transition={{ duration: 1 }}>
              <WordReveal text={ab.frase} className="title-serif max-w-[22ch] text-[clamp(1.15rem,4.6vw,1.9rem)] italic text-nevoa/80" stagger={0.11} />
            </motion.div>
          )}
        </AnimatePresence>
        <AnimatePresence>
          {at(phase, 'name') && !leaving && (
            <motion.h1 key="name" className="title-serif mt-4 text-[clamp(3.6rem,15vw,9rem)] text-nevoa drop-shadow-[0_0_40px_rgba(158,38,62,.55)]" exit={{ opacity: 0, scale: 1.06, filter: 'blur(14px)' }} transition={{ duration: 1.5, ease: [0.22, 1, 0.36, 1] }}>
              <LetterReveal text={ab.titulo} stagger={0.075} />
              <motion.span className="mx-auto mt-3 block h-px w-[min(60%,320px)] bg-gradient-to-r from-transparent via-ouro to-transparent" initial={{ scaleX: 0, opacity: 0 }} animate={{ scaleX: 1, opacity: 0.8 }} transition={{ duration: 2.2, delay: 1.1, ease: [0.22, 1, 0.36, 1] }} />
            </motion.h1>
          )}
        </AnimatePresence>
        <AnimatePresence>
          {at(phase, 'cta') && (
            <motion.div key="cta" className="mt-9" initial={{ opacity: 0, y: 16, filter: 'blur(6px)' }} animate={leaving ? { opacity: 0, scale: 0.9, filter: 'blur(4px)' } : { opacity: 1, y: 0, filter: 'blur(0px)' }} transition={{ duration: leaving ? 1.2 : 1.4, ease: [0.22, 1, 0.36, 1], delay: leaving ? 0.35 : 0 }}>
              <motion.button
                className="btn-rose"
                onClick={enter}
                onPointerMove={glowMove}
                whileTap={{ scale: 0.94 }}
                animate={leaving ? { scale: [1, 1.08, 1], boxShadow: '0 0 60px 10px rgba(158,38,62,.7)' } : {}}
                transition={{ duration: 0.6 }}
              >
                <span className="relative">{ab.botao}</span>
                <span className="relative inline-block h-1.5 w-1.5 animate-pulse rounded-full bg-ouro shadow-[0_0_10px_#c5a66a]" />
              </motion.button>
              <p className="mt-4 text-[0.68rem] tracking-[0.25em] text-nevoa/35">COM SOM</p>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* transição cinematográfica: escurece antes de revelar o site */}
      <motion.div className="pointer-events-none absolute inset-0 bg-noite" initial={{ opacity: 0 }} animate={{ opacity: leaving ? 1 : 0 }} transition={{ duration: 1.3, delay: leaving ? 1.9 : 0, ease: 'easeInOut' }} />

      <AnimatePresence>
        {showSkip && personalizacao.visual.permitirPularAbertura && !at(phase, 'phrase') && (
          <motion.button
            key="skip"
            onClick={doSkip}
            className="absolute bottom-[max(18px,env(safe-area-inset-bottom))] right-5 rounded-full px-4 py-3 text-[0.66rem] uppercase tracking-[0.3em] text-nevoa/30 transition hover:text-nevoa/70"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 1.5 }}
          >
            pular
          </motion.button>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
