import { useRef } from 'react';
import { motion, useScroll, useSpring } from 'framer-motion';
import { personalizacao } from '../../data/personalizacao';
import { EditableText, SectionHeading } from '../Text/AnimatedText';

const EASE = [0.22, 1, 0.36, 1] as const;

export function Timeline() {
  const tl = personalizacao.linhaDoTempo;
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start 75%', 'end 60%'] });
  const fill = useSpring(scrollYProgress, { stiffness: 90, damping: 30 });

  return (
    <section id="linha" data-section="História" className="relative px-6 py-28 sm:py-36">
      <SectionHeading eyebrow={tl.sobretitulo} title={tl.titulo} />
      <div ref={ref} className="relative mx-auto mt-20 max-w-4xl">
        <div className="absolute bottom-0 left-[11px] top-0 w-px bg-white/10 md:left-1/2" />
        <motion.div className="absolute bottom-0 left-[11px] top-0 w-px origin-top bg-gradient-to-b from-ouro via-rubi to-bordo md:left-1/2" style={{ scaleY: fill }} />
        <ol className="space-y-16 sm:space-y-24">
          {tl.momentos.map((m, i) => {
            const right = i % 2 === 1;
            return (
              <li key={i} className={`relative grid grid-cols-[22px_1fr] gap-6 md:grid-cols-2 md:gap-16`}>
                <motion.span
                  className="absolute left-[11px] top-2 z-10 h-3 w-3 -translate-x-1/2 rounded-full border border-ouro bg-noite md:left-1/2"
                  initial={{ scale: 0.4, backgroundColor: '#080608' }}
                  whileInView={{ scale: 1, backgroundColor: '#c5a66a', boxShadow: '0 0 18px 3px rgba(197,166,106,.55)' }}
                  viewport={{ once: true, amount: 1, margin: '0px 0px -30% 0px' }}
                  transition={{ duration: 0.8 }}
                />
                <div className="md:hidden" />
                <motion.div
                  className={`${right ? 'md:col-start-2' : 'md:col-start-1 md:text-right'}`}
                  initial={{ opacity: 0, x: right ? 40 : -40, filter: 'blur(6px)' }}
                  whileInView={{ opacity: 1, x: 0, filter: 'blur(0px)' }}
                  viewport={{ once: true, amount: 0.5 }}
                  transition={{ duration: 1.2, ease: EASE }}
                >
                  <p className="eyebrow"><EditableText text={m.data} /></p>
                  <h3 className="title-serif mt-2 text-[clamp(1.8rem,5vw,2.4rem)] text-nevoa"><EditableText text={m.titulo} /></h3>
                  <p className="mt-3 text-[0.98rem] leading-relaxed text-nevoa/60"><EditableText text={m.texto} /></p>
                  {m.foto ? (
                    <img src={m.foto} alt={m.titulo} loading="lazy" decoding="async" className={`mt-5 aspect-[4/3] w-full max-w-sm rounded-2xl border border-white/10 object-cover ${right ? '' : 'md:ml-auto'}`} />
                  ) : null}
                </motion.div>
              </li>
            );
          })}
        </ol>
        <p className="mt-20 text-center font-serif text-lg italic text-nevoa/35">e o que ainda vamos escrever</p>
      </div>
    </section>
  );
}
