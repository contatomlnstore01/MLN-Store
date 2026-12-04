import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';
import { personalizacao } from '../../data/personalizacao';
import { EditableText, SectionHeading } from '../Text/AnimatedText';
import { petals } from '../PetalSystem/petalController';

type Carta = (typeof personalizacao.cartas.lista)[number];
type Stage = 'closed' | 'opening' | 'open';
const EASE = [0.22, 1, 0.36, 1] as const;

function WaxSeal({ n }: { n: number }) {
  return (
    <svg viewBox="-30 -30 60 60" className="h-full w-full" aria-hidden="true">
      <defs>
        <radialGradient id={`wax${n}`} cx="0.38" cy="0.32">
          <stop offset="0" stopColor="#d2475f" />
          <stop offset="0.55" stopColor="#9e263e" />
          <stop offset="1" stopColor="#5c0f22" />
        </radialGradient>
      </defs>
      <path d="M0 -27 C9 -29 15 -24 20 -19 C27 -14 29 -6 27 2 C29 10 25 18 18 22 C12 28 4 29 -3 27 C-11 29 -19 24 -23 17 C-28 10 -29 1 -26 -6 C-27 -15 -20 -23 -12 -25 C-8 -27 -4 -27 0 -27Z" fill={`url(#wax${n})`} />
      <circle r="17" fill="none" stroke="#5c0f22" strokeOpacity=".6" strokeWidth="1.4" />
      <circle r="17" fill="none" stroke="#f0a3b1" strokeOpacity=".25" strokeWidth=".6" transform="translate(-.6 -.6)" />
      {/* lírio estilizado em relevo */}
      <g stroke="#c5a66a" strokeWidth="1.1" fill="none" strokeLinecap="round" opacity=".9">
        <path d="M0 9 L0 -2" />
        <path d="M0 -2 C-2 -7 -1 -11 0 -13 C1 -11 2 -7 0 -2" />
        <path d="M0 -2 C-4 -4 -8 -4 -10 -7 C-7 -8 -3 -7 0 -2" />
        <path d="M0 -2 C4 -4 8 -4 10 -7 C7 -8 3 -7 0 -2" />
        <path d="M0 5 C-3 3 -5 4 -6 6 M0 5 C3 3 5 4 6 6" />
      </g>
    </svg>
  );
}

function Envelope({ carta, n, onRead, read, wasRead }: { carta: Carta; n: number; onRead: () => void; read: boolean; wasRead: boolean }) {
  const [stage, setStage] = useState<Stage>('closed');

  const open = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (stage !== 'closed') return;
    setStage('opening');
    const r = e.currentTarget.getBoundingClientRect();
    window.setTimeout(() => petals.burst(r.left + r.width / 2, r.top + r.height * 0.3, 8), 900);
    window.setTimeout(() => { setStage('open'); onRead(); }, 1900);
  };
  // quando o leitor fecha a carta, o envelope volta a se fechar
  useEffect(() => {
    if (stage === 'open' && !read) setStage('closed');
  }, [read, stage]);
  const opening = stage !== 'closed';

  return (
    <motion.button
      onClick={open}
      aria-label={`Abrir ${carta.rotulo}: ${carta.titulo}`}
      className="group relative w-full max-w-[330px] text-left"
      initial={{ opacity: 0, y: 50, rotate: n % 2 ? 2 : -2 }}
      whileInView={{ opacity: 1, y: 0, rotate: n === 1 ? 0 : n % 2 ? 1.5 : -1.5 }}
      viewport={{ once: true, amount: 0.4 }}
      transition={{ duration: 1.2, delay: n * 0.15, ease: EASE }}
      whileHover={opening ? undefined : { y: -6, rotate: 0 }}
      whileTap={opening ? undefined : { scale: 0.98 }}
    >
      <div className="relative aspect-[1.55] w-full" style={{ perspective: 900 }}>
        {/* fundo interno */}
        <div className="absolute inset-0 rounded-[10px] bg-[#2c0812] shadow-[0_24px_50px_rgba(0,0,0,.55)]" />
        {/* carta que sai do envelope */}
        <motion.div
          className="paper absolute inset-x-[7%] top-[6%] h-[84%] rounded-[4px] p-4 shadow-md"
          animate={opening ? { y: '-58%' } : { y: '0%' }}
          transition={{ duration: 0.9, delay: opening ? 1.0 : 0, ease: EASE }}
          style={{ zIndex: 2 }}
        >
          <div className="h-1.5 w-1/2 rounded bg-bordo/20" />
          <div className="mt-2 h-1.5 w-4/5 rounded bg-bordo/10" />
          <div className="mt-2 h-1.5 w-3/5 rounded bg-bordo/10" />
        </motion.div>
        {/* bolso frontal */}
        <div className="envelope-body absolute inset-0 rounded-[10px]" style={{ clipPath: 'polygon(0 34%, 50% 66%, 100% 34%, 100% 100%, 0 100%)', zIndex: 3 }}>
          <div className="absolute inset-[7px] rounded-[7px] border border-ouro/25" style={{ clipPath: 'polygon(0 34%, 50% 66%, 100% 34%, 100% 100%, 0 100%)' }} />
          <div className="absolute bottom-[9%] left-[7%]">
            <p className="text-[0.6rem] uppercase tracking-[0.3em] text-ouro/80">{carta.rotulo}</p>
            <p className="mt-1 font-serif text-[1.15rem] leading-tight text-nevoa/90">{carta.titulo}</p>
          </div>
          {wasRead && !opening && <span className="absolute bottom-[10%] right-[7%] text-[0.6rem] uppercase tracking-[0.25em] text-ouro/60">lida</span>}
        </div>
        {/* aba superior */}
        <motion.div
          className="absolute inset-x-0 top-0 h-[64%] origin-top"
          animate={opening ? { rotateX: 180, zIndex: 1 } : { rotateX: 0, zIndex: 4 }}
          transition={{ rotateX: { duration: 0.85, delay: opening ? 0.35 : 0.2, ease: [0.45, 0.05, 0.3, 1] }, zIndex: { delay: opening ? 0.75 : 0.5 } }}
          style={{ transformStyle: 'preserve-3d' }}
        >
          <div className="absolute inset-0" style={{ clipPath: 'polygon(0 0, 100% 0, 50% 100%)', background: 'linear-gradient(180deg,#8a2039,#5a1226)', backfaceVisibility: 'hidden', borderRadius: '10px 10px 0 0' }}>
            <div className="absolute inset-[6px] border-t border-ouro/30" />
          </div>
          <div className="absolute inset-0" style={{ clipPath: 'polygon(0 0, 100% 0, 50% 100%)', background: 'linear-gradient(0deg,#3d0a18,#2a0710)', transform: 'rotateX(180deg)', backfaceVisibility: 'hidden' }} />
        </motion.div>
        {/* selo de cera */}
        <motion.div
          className="absolute left-1/2 top-[64%] h-[30%] w-auto -translate-x-1/2 -translate-y-1/2"
          style={{ zIndex: 5, aspectRatio: '1' }}
          animate={opening ? { scale: [1, 1.18, 0.6], rotate: [0, -8, 24], opacity: [1, 1, 0], y: ['-50%', '-50%', '-10%'] } : { scale: 1, rotate: 0, opacity: 1, y: '-50%' }}
          transition={{ duration: 0.7, ease: 'easeInOut', times: [0, 0.4, 1], delay: opening ? 0 : 0.9 }}
        >
          <div className="h-full w-full drop-shadow-[0_4px_8px_rgba(0,0,0,.5)] transition-transform duration-500 group-hover:rotate-6">
            <WaxSeal n={n} />
          </div>
        </motion.div>
      </div>
    </motion.button>
  );
}

function LetterModal({ carta, onClose }: { carta: Carta; onClose: () => void }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', k);
    document.body.classList.add('locked');
    return () => { window.removeEventListener('keydown', k); document.body.classList.remove('locked'); };
  }, [onClose]);
  return (
    <motion.div className="fixed inset-0 z-[70] grid place-items-center p-4" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.5 }} role="dialog" aria-modal="true" aria-label={carta.titulo}>
      <div className="absolute inset-0 bg-noite/80 backdrop-blur-sm" onClick={onClose} />
      <motion.article
        className="paper relative max-h-[84svh] w-full max-w-lg overflow-y-auto rounded-md px-7 pb-8 pt-12 shadow-[0_40px_120px_rgba(0,0,0,.7)] sm:px-12"
        initial={{ scale: 0.55, y: 120, rotateX: 25, opacity: 0 }}
        animate={{ scale: 1, y: 0, rotateX: 0, opacity: 1 }}
        exit={{ scale: 0.8, y: 60, opacity: 0 }}
        transition={{ duration: 0.9, ease: EASE }}
        style={{ transformPerspective: 1000 }}
      >
        <button onClick={onClose} aria-label="Fechar carta" className="absolute right-3 top-3 grid h-11 w-11 place-items-center rounded-full text-bordo/70 transition hover:bg-bordo/10 active:scale-90"><X size={20} /></button>
        <motion.div initial="h" animate="s" transition={{ staggerChildren: 0.18, delayChildren: 0.5 }}>
          {[
            <p key="r" className="text-[0.62rem] uppercase tracking-[0.32em] text-bordo/70">{carta.rotulo}</p>,
            <h3 key="t" className="title-serif mt-2 text-[2.2rem] leading-tight text-[#3a0d19]">{carta.titulo}</h3>,
            <div key="l" className="my-6 h-px w-16 bg-gradient-to-r from-ouro to-transparent" />,
            ...carta.paragrafos.map((p, i) => (
              <p key={`p${i}`} className="mb-5 font-serif text-[1.28rem] leading-relaxed text-[#2a1218] [&_.placeholder-note]:text-[#8a6a2c] [&_.mark]:text-[#70172d] [&_.mark]:[text-shadow:none]">
                <EditableText text={p} />
              </p>
            )),
            <p key="a" className="mt-8 text-right font-serif text-2xl italic text-bordo">{carta.assinatura}</p>,
          ].map((el, i) => (
            <motion.div key={i} variants={{ h: { opacity: 0, y: 12, filter: 'blur(4px)' }, s: { opacity: 1, y: 0, filter: 'blur(0px)', transition: { duration: 0.9, ease: EASE } } }}>{el}</motion.div>
          ))}
        </motion.div>
        <div className="mt-8 flex justify-center">
          <button onClick={onClose} className="rounded-full border border-bordo/30 px-6 py-3 text-xs uppercase tracking-[0.25em] text-bordo transition hover:bg-bordo hover:text-nevoa active:scale-95">Guardar carta</button>
        </div>
      </motion.article>
    </motion.div>
  );
}

export function LoveLetters() {
  const c = personalizacao.cartas;
  const [reading, setReading] = useState<number | null>(null);
  const [done, setDone] = useState<number[]>([]);
  return (
    <section id="cartas" data-section="Cartas" className="relative px-6 py-28 sm:py-36">
      <SectionHeading eyebrow={c.sobretitulo} title={c.titulo} />
      <p className="mt-5 text-center text-sm text-nevoa/50">{c.dica}</p>
      <div className="mx-auto mt-16 grid max-w-5xl place-items-center gap-14 sm:gap-10 md:grid-cols-3">
        {c.lista.map((carta, i) => (
          <Envelope key={i} n={i} carta={carta} read={reading === i} wasRead={done.includes(i)} onRead={() => { setReading(i); setDone((d) => (d.includes(i) ? d : [...d, i])); }} />
        ))}
      </div>
      <AnimatePresence>{reading !== null && <LetterModal carta={c.lista[reading]} onClose={() => setReading(null)} />}</AnimatePresence>
    </section>
  );
}
