import { useState, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';
import { flores, type Especie, type InfoFlor } from '../../data/flores';
import { personalizacao } from '../../data/personalizacao';
import { Daisy, GrapeHyacinth, Lavender, Lily, Sunflower, Tulip } from '../Flower/species';
import { EditableText, SectionHeading } from '../Text/AnimatedText';
import { petals } from '../PetalSystem/petalController';

/*
 * Cada flor já está formada. Ao tocar, ela recebe uma rajada de vento
 * e "refloresce" a partir do botão (as animações de cabeça são
 * reexecutadas com atraso negativo, sem refazer caule e folhas).
 */
const PLANT: Record<Especie, (k: number, active: boolean) => ReactNode> = {
  lirio: (k, a) => <Lily key={k} x={0} y={0} s={1.05} seed={301} lean={6} d={a ? -3 : 0} />,
  tulipa: (k, a) => (
    <g key={k}>
      <Tulip x={-26} y={0} s={1.15} seed={302} color="red" lean={-10} h={180} d={a ? -3.2 : 0} />
      <Tulip x={28} y={0} s={1.0} seed={312} color="pink" lean={12} h={160} d={a ? -2.8 : 0} />
    </g>
  ),
  margarida: (k, a) => (
    <g key={k}>
      <Daisy x={-20} y={0} s={1.5} seed={303} lean={-12} h={150} d={a ? -3 : 0} />
      <Daisy x={30} y={0} s={1.2} seed={313} lean={14} h={120} d={a ? -2.7 : 0} />
    </g>
  ),
  girassol: (k, a) => <Sunflower key={k} x={0} y={0} s={0.95} seed={304} lean={10} h={300} d={a ? -3.6 : 0} />,
  lavanda: (k, a) => <Lavender key={k} x={0} y={0} s={1.35} seed={305} stems={6} d={a ? -2.4 : 0} />,
  jacinto: (k, a) => (
    <g key={k}>
      <GrapeHyacinth x={-24} y={0} s={1.7} seed={306} h={100} lean={-6} d={a ? -2.9 : 0} />
      <GrapeHyacinth x={26} y={0} s={1.5} seed={316} h={90} lean={8} d={a ? -2.6 : 0} />
    </g>
  ),
};

/* deslocamentos para quebrar a "fileira" e criar uma composição orgânica */
const OFFSET = ['sm:-translate-y-4', 'translate-y-6 sm:translate-y-10', '-translate-y-2 sm:translate-y-2', 'sm:-translate-y-8', 'translate-y-5 sm:translate-y-6', '-translate-y-1 sm:translate-y-0'];

function FlowerCell({ f, i, onPick, selected }: { f: InfoFlor; i: number; onPick: (f: InfoFlor) => void; selected: boolean }) {
  const [key, setKey] = useState(0);
  const tap = (e: React.MouseEvent<HTMLButtonElement>) => {
    setKey((k) => k + 1);
    const r = e.currentTarget.getBoundingClientRect();
    petals.burst(r.left + r.width / 2, r.top + r.height * 0.3, 12);
    onPick(f);
  };
  return (
    <motion.button
      onClick={tap}
      aria-label={`${f.nome}: tocar para ver o bilhete`}
      aria-pressed={selected}
      className={`group relative flex w-1/3 flex-col items-center sm:w-1/6 ${OFFSET[i]}`}
      initial={{ opacity: 0, y: 40 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.3 }}
      transition={{ duration: 1.3, delay: i * 0.12, ease: [0.22, 1, 0.36, 1] }}
      whileTap={{ scale: 0.97 }}
    >
      <span className="pointer-events-none absolute bottom-6 left-1/2 h-24 w-28 -translate-x-1/2 rounded-full opacity-0 blur-2xl transition-opacity duration-700 group-hover:opacity-60" style={{ background: f.cor, opacity: selected ? 0.4 : undefined }} />
      <svg viewBox="-105 -345 210 355" className="relative h-[200px] w-full overflow-visible sm:h-[280px]" aria-hidden="true">
        <g className={key ? 'pv-grow pv-rebloom pv-windy' : ''} key={key}>
          {PLANT[f.especie](key, key > 0)}
        </g>
      </svg>
      <span className={`mt-1 font-serif text-lg transition-colors ${selected ? 'text-nevoa' : 'text-nevoa/60 group-hover:text-nevoa/90'}`}>{f.nome}</span>
      <span className={`mt-1 h-px w-6 bg-ouro transition-transform duration-500 ${selected ? 'scale-x-100' : 'scale-x-0'}`} />
    </motion.button>
  );
}

export function InteractiveGarden() {
  const j = personalizacao.jardim;
  const [sel, setSel] = useState<InfoFlor | null>(null);
  return (
    <section id="jardim" data-section="Jardim" className="relative overflow-hidden px-4 py-28 sm:py-36">
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-2/3 bg-[radial-gradient(ellipse_70%_60%_at_50%_100%,rgba(112,23,45,.35),transparent_70%)]" />
      <SectionHeading eyebrow={j.sobretitulo} title={j.titulo} />
      <p className="mt-5 text-center text-sm text-nevoa/50">{j.dica}</p>

      <div className="relative mx-auto mt-14 flex max-w-6xl flex-wrap items-end justify-center gap-y-6">
        {flores.map((f, i) => (
          <FlowerCell key={f.especie} f={f} i={i} onPick={setSel} selected={sel?.especie === f.especie} />
        ))}
        <div className="pointer-events-none absolute inset-x-6 bottom-[52px] h-px bg-gradient-to-r from-transparent via-[#3a5a36]/60 to-transparent" />
      </div>

      <div className="relative mx-auto mt-10 min-h-[170px] max-w-md">
        <AnimatePresence mode="wait">
          {sel ? (
            <motion.div
              key={sel.especie}
              role="status"
              className="relative rounded-3xl border border-white/10 bg-noite2/80 p-6 text-center shadow-[0_20px_60px_rgba(0,0,0,.45)] backdrop-blur-md"
              initial={{ opacity: 0, y: 18, scale: 0.97, filter: 'blur(6px)' }}
              animate={{ opacity: 1, y: 0, scale: 1, filter: 'blur(0px)' }}
              exit={{ opacity: 0, y: -10, filter: 'blur(6px)' }}
              transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
            >
              <button className="btn-ghost absolute right-2 top-2 text-nevoa/40" onClick={() => setSel(null)} aria-label="Fechar bilhete"><X size={16} /></button>
              <p className="eyebrow" style={{ color: sel.cor === '#F5EDF0' ? undefined : sel.cor }}>{sel.nomeCientifico}</p>
              <h3 className="title-serif mt-2 text-4xl">{sel.nome}</h3>
              <p className="mt-3 text-sm leading-relaxed text-nevoa/60">{sel.nota}</p>
              <p className="mt-4 font-serif text-xl italic text-nevoa/90"><EditableText text={sel.bilhete} /></p>
            </motion.div>
          ) : (
            <motion.p key="hint" className="pt-10 text-center font-serif text-lg italic text-nevoa/35" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              seis flores, escolhidas por ela
            </motion.p>
          )}
        </AnimatePresence>
      </div>
    </section>
  );
}
