import { motion } from 'framer-motion';
import { ChevronDown } from 'lucide-react';
import { personalizacao } from '../../data/personalizacao';
import { WordReveal } from '../Text/AnimatedText';
import { Daisy, GrapeHyacinth, Lavender, Lily, Sunflower, Tulip } from '../Flower/species';

const EASE = [0.22, 1, 0.36, 1] as const;

/** Primeira seção revelada após a abertura. */
export function Hero() {
  const b = personalizacao.boasVindas;
  return (
    <section id="inicio" data-section="Início" className="relative flex min-h-[100svh] flex-col items-center justify-center overflow-hidden px-6 pb-28 pt-24 text-center">
      <div className="light-pool pointer-events-none absolute left-1/2 top-[58%] h-[120vmax] w-[120vmax] -translate-x-1/2 -translate-y-1/2" />
      {/* moldura floral lateral, já formada, só respirando */}
      <motion.svg viewBox="0 0 1000 400" preserveAspectRatio="xMidYMax slice" className="pointer-events-none absolute inset-x-0 bottom-0 h-[38vh] w-full opacity-70" initial={{ opacity: 0, y: 40 }} animate={{ opacity: 0.7, y: 0 }} transition={{ duration: 2.4, ease: EASE, delay: 0.4 }} aria-hidden="true">
        <g transform="translate(0 -600)">
          <Sunflower x={60} y={1000} s={0.9} seed={201} lean={22} />
          <Lavender x={150} y={1000} s={0.9} seed={202} stems={4} lite />
          <Tulip x={230} y={1000} s={0.8} seed={203} color="pink" />
          <GrapeHyacinth x={290} y={1000} s={1} seed={204} />
          <Daisy x={720} y={1000} s={0.9} seed={205} />
          <Tulip x={790} y={1000} s={0.85} seed={206} color="red" lean={-8} />
          <Lily x={870} y={1000} s={0.75} seed={207} lean={-18} />
          <Lavender x={955} y={1000} s={0.85} seed={208} stems={4} lite />
        </g>
      </motion.svg>
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-noite to-transparent" />

      <div className="relative z-10 max-w-2xl">
        <motion.p className="eyebrow" initial={{ opacity: 0, letterSpacing: '0.7em' }} animate={{ opacity: 1, letterSpacing: '0.32em' }} transition={{ duration: 2, ease: EASE, delay: 0.6 }}>
          {b.sobretitulo}
        </motion.p>
        <WordReveal as="h2" text={b.titulo} delay={0.9} stagger={0.12} className="title-serif mt-5 text-[clamp(2.7rem,10vw,5.6rem)] text-nevoa" />
        <motion.p className="mx-auto mt-6 max-w-[38ch] text-[0.98rem] leading-relaxed text-nevoa/65 sm:text-[1.05rem]" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 1.6, delay: 1.8, ease: EASE }}>
          {b.texto}
        </motion.p>
      </div>
      <motion.a href="#declaracao" className="absolute bottom-[calc(96px+env(safe-area-inset-bottom))] z-10 flex flex-col items-center gap-2 text-[0.65rem] uppercase tracking-[0.3em] text-nevoa/45 transition hover:text-nevoa/80" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 3, duration: 1.5 }}>
        role para continuar
        <motion.span animate={{ y: [0, 6, 0] }} transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}>
          <ChevronDown size={18} />
        </motion.span>
      </motion.a>
    </section>
  );
}
