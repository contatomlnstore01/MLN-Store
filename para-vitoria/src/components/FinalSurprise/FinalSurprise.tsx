import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useInView } from 'framer-motion';
import { ArrowUp, Sparkles } from 'lucide-react';
import { personalizacao } from '../../data/personalizacao';
import { Daisy, GrapeHyacinth, Lavender, Lily, Sunflower, Tulip } from '../Flower/species';
import { LetterReveal, WordReveal } from '../Text/AnimatedText';
import { petals } from '../PetalSystem/petalController';

/*
 * Encerramento: escurece → luz vermelha → partículas → flores nascem
 * → pétalas aumentam → mensagem introdutória → botão → declaração final.
 */
type Step = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7;
const EASE = [0.22, 1, 0.36, 1] as const;

export function FinalSurprise({ onActive }: { onActive: (a: boolean) => void }) {
  const s = personalizacao.surpresa;
  const ref = useRef<HTMLElement>(null);
  const inView = useInView(ref, { amount: 0.55 });
  const [step, setStep] = useState<Step>(0);
  const started = useRef(false);

  useEffect(() => {
    onActive(inView);
    if (!inView) {
      if (started.current) petals.set({ petals: 10, motes: 10, wind: 1, gust: 0 });
      return;
    }
    if (!started.current) {
      started.current = true;
      const seq: [Step, number][] = [[1, 0], [2, 900], [3, 1800], [4, 2600], [5, 4200], [6, 5600], [7, 7000]];
      seq.forEach(([st, ms]) => window.setTimeout(() => setStep((cur) => (cur >= st ? cur : st)), ms));
    }
  }, [inView, onActive]);

  // intensidade da atmosfera acompanha a sequência
  useEffect(() => {
    if (!inView) return;
    if (step >= 3) petals.set({ motes: 34, petals: 6, wind: 0.8, gust: 0 });
    if (step >= 5) petals.set({ petals: 26, wind: 1.2 });
  }, [step, inView]);

  const [revealed, setRevealed] = useState(false);
  const reveal = (e: React.MouseEvent<HTMLButtonElement>) => {
    setRevealed(true);
    const r = e.currentTarget.getBoundingClientRect();
    petals.burst(r.left + r.width / 2, r.top, 40);
    petals.set({ petals: 90, motes: 40, wind: 1.8, gust: 0.35 });
    window.setTimeout(() => petals.set({ petals: 42, gust: 0.1, wind: 1.2 }), 5000);
  };
  useEffect(() => {
    if (revealed && inView) petals.set({ petals: 42, motes: 36 });
  }, [revealed, inView]);

  const toTop = () => {
    document.getElementById('inicio')?.scrollIntoView({ behavior: 'smooth' });
  };
  const lines = s.mensagem;

  return (
    <section ref={ref} id="surpresa" data-section="Surpresa" className="relative flex min-h-[100svh] flex-col items-center justify-center overflow-hidden px-6 pb-40 pt-28 text-center">
      {/* 1. escurecer */}
      <motion.div className="pointer-events-none absolute inset-0 bg-black" initial={{ opacity: 0 }} animate={{ opacity: step >= 1 ? 0.65 : 0 }} transition={{ duration: 1.8 }} />
      {/* 2. luz vermelha crescente */}
      <motion.div
        className="pointer-events-none absolute left-1/2 top-[62%] h-[140vmax] w-[140vmax] -translate-x-1/2 -translate-y-1/2 rounded-full"
        style={{ background: 'radial-gradient(circle, rgba(158,38,62,.55), rgba(112,23,45,.28) 30%, rgba(69,13,29,.1) 50%, transparent 65%)' }}
        initial={{ opacity: 0, scale: 0.5 }}
        animate={{ opacity: step >= 2 ? (revealed ? 1 : 0.85) : 0, scale: step >= 2 ? (revealed ? 1.15 : 1) : 0.5 }}
        transition={{ duration: 3, ease: 'easeInOut' }}
      />
      {/* 4. flores surgem */}
      {step >= 4 && (
        <svg viewBox="0 600 1000 400" preserveAspectRatio="xMidYMax slice" className="pv-grow pointer-events-none absolute inset-x-0 bottom-0 h-[46vh] w-full" aria-hidden="true">
          <Sunflower x={70} y={1004} s={0.95} d={0.2} seed={401} lean={20} />
          <Lavender x={160} y={1004} s={0.95} d={0.6} seed={402} stems={4} lite />
          <Tulip x={240} y={1004} s={0.9} d={0.4} seed={403} color="red" />
          <GrapeHyacinth x={300} y={1004} s={1.2} d={0.8} seed={404} />
          <Daisy x={355} y={1004} s={1} d={1} seed={405} />
          <Lily x={420} y={1004} s={0.8} d={0} seed={406} lean={-10} />
          <Lily x={585} y={1004} s={0.85} d={0.3} seed={407} lean={12} />
          <Daisy x={645} y={1004} s={1} d={0.9} seed={408} />
          <GrapeHyacinth x={700} y={1004} s={1.2} d={0.7} seed={409} />
          <Tulip x={760} y={1004} s={0.9} d={0.5} seed={410} color="pink" />
          <Lavender x={840} y={1004} s={0.95} d={0.4} seed={411} stems={4} lite />
          <Sunflower x={930} y={1004} s={0.95} d={0.1} seed={412} lean={-20} />
        </svg>
      )}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-noite to-transparent" />

      <div className="relative z-10 flex max-w-2xl flex-col items-center">
        <AnimatePresence mode="wait">
          {!revealed ? (
            <motion.div key="pre" exit={{ opacity: 0, y: -16, filter: 'blur(8px)' }} transition={{ duration: 0.9 }} className="flex flex-col items-center">
              {step >= 6 && <WordReveal text={s.introducao} className="title-serif text-[clamp(1.9rem,7vw,3.4rem)] text-nevoa" stagger={0.1} />}
              {step >= 7 && (
                <motion.button className="btn-rose mt-10" onClick={reveal} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 1.2, ease: EASE }} whileTap={{ scale: 0.94 }}>
                  <Sparkles size={16} className="text-ouro" />
                  {s.botao}
                </motion.button>
              )}
              {step < 6 && <div className="h-24" />}
            </motion.div>
          ) : (
            <motion.div key="msg" className="flex flex-col items-center" initial="h" animate="s" transition={{ staggerChildren: 1.1, delayChildren: 0.4 }}>
              {lines.map((l, i) => {
                const last = i === lines.length - 1;
                return (
                  <motion.div key={i} variants={{ h: { opacity: 0 }, s: { opacity: 1 } }} className="mb-6">
                    <WordReveal
                      text={l}
                      delay={0.4 + i * 1.1}
                      stagger={0.07}
                      className={`title-serif ${last ? 'text-[clamp(2rem,7.5vw,3.8rem)] text-nevoa drop-shadow-[0_0_30px_rgba(158,38,62,.6)]' : 'text-[clamp(1.4rem,5vw,2.2rem)] text-nevoa/85'}`}
                    />
                  </motion.div>
                );
              })}
              <motion.p className="mt-6 font-serif text-[clamp(1.6rem,5vw,2.4rem)] italic text-ouro" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.8 + lines.length * 1.1, duration: 1.4 }}>
                <LetterReveal text={s.assinatura} delay={0.8 + lines.length * 1.1} stagger={0.05} />
              </motion.p>
              <motion.button onClick={toTop} className="mt-14 inline-flex items-center gap-2 rounded-full px-5 py-3 text-[0.7rem] uppercase tracking-[0.28em] text-nevoa/50 transition hover:text-nevoa active:scale-95" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 2.5 + lines.length * 1.1, duration: 1.2 }}>
                <ArrowUp size={14} /> voltar ao início
              </motion.button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </section>
  );
}
