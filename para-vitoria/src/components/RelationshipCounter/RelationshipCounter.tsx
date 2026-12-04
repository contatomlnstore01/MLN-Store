import { AnimatePresence, motion } from 'framer-motion';
import { personalizacao } from '../../data/personalizacao';
import { useRelationshipCounter } from '../../hooks/useRelationshipCounter';
import { SectionHeading } from '../Text/AnimatedText';

function Unit({ value, label, pad = 2 }: { value: number; label: string; pad?: number }) {
  const str = String(value).padStart(pad, '0');
  return (
    <div className="relative flex flex-col items-center rounded-2xl border border-white/[.07] bg-gradient-to-b from-white/[.04] to-transparent px-2 py-5 sm:px-6 sm:py-8">
      <div className="flex overflow-hidden font-serif text-[clamp(2.2rem,9vw,4.6rem)] leading-none tabular-nums text-nevoa">
        {str.split('').map((ch, i) => (
          <span key={i} className="relative inline-block w-[0.56em] text-center">
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.span
                key={ch + '-' + i}
                className="inline-block"
                initial={{ y: '-70%', opacity: 0, filter: 'blur(4px)' }}
                animate={{ y: '0%', opacity: 1, filter: 'blur(0px)' }}
                exit={{ y: '70%', opacity: 0, filter: 'blur(4px)' }}
                transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
              >
                {ch}
              </motion.span>
            </AnimatePresence>
          </span>
        ))}
      </div>
      <span className="mt-3 text-[0.62rem] uppercase tracking-[0.3em] text-ouro/80">{label}</span>
    </div>
  );
}

export function RelationshipCounter() {
  const c = personalizacao.contador;
  const e = useRelationshipCounter(personalizacao.dataInicio, personalizacao.fusoHorario);
  return (
    <section id="contador" data-section="Tempo" className="relative overflow-hidden px-5 py-28 sm:py-36">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_60%_50%_at_50%_55%,rgba(69,13,29,.5),transparent_70%)]" />
      <div className="relative">
        <SectionHeading eyebrow={c.sobretitulo} title={c.titulo} />
        {e.future && <p className="mt-6 text-center text-sm text-nevoa/55">Contagem regressiva até o início</p>}
        <motion.div className="mx-auto mt-14 grid max-w-3xl grid-cols-4 gap-2 sm:gap-4" initial={{ opacity: 0, y: 30 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: 0.4 }} transition={{ duration: 1.2, ease: [0.22, 1, 0.36, 1] }}>
          <Unit value={e.days} label="dias" pad={1} />
          <Unit value={e.hours} label="horas" />
          <Unit value={e.minutes} label="min" />
          <Unit value={e.seconds} label="seg" />
        </motion.div>
        <p className="mt-8 text-center text-[0.72rem] tracking-wider text-nevoa/35">
          desde a meia-noite de 29/05/2026 · horário de Brasília · atualizado em tempo real
        </p>
      </div>
    </section>
  );
}
