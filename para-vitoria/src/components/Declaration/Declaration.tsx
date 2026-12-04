import { useEffect, useRef, useState } from 'react';
import { motion, useInView, useScroll, useTransform } from 'framer-motion';
import { personalizacao } from '../../data/personalizacao';
import { EditableText, SectionHeading, WordReveal } from '../Text/AnimatedText';
import { prefersReducedMotion } from '../../lib/device';

/** Efeito de digitação (opcional) — escreve o texto e depois aplica os destaques. */
function Typewriter({ text, className }: { text: string; className?: string }) {
  const ref = useRef<HTMLParagraphElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.6 });
  const plain = text.replace(/\*/g, '');
  const [n, setN] = useState(prefersReducedMotion() ? plain.length : 0);
  useEffect(() => {
    if (!inView || n >= plain.length) return;
    const ch = plain[n];
    const delay = /[.,;—!?]/.test(ch) ? 260 : 34 + Math.random() * 40;
    const id = window.setTimeout(() => setN((v) => v + 1), delay);
    return () => clearTimeout(id);
  }, [inView, n, plain]);
  const done = n >= plain.length;
  return (
    <p ref={ref} className={className} aria-label={plain}>
      {done ? <EditableText text={text} /> : <span aria-hidden="true">{plain.slice(0, n)}</span>}
      {!done && <span className="ml-0.5 inline-block h-[1em] w-px translate-y-[0.15em] animate-pulse bg-ouro" aria-hidden="true" />}
    </p>
  );
}

export function Declaration() {
  const d = personalizacao.declaracao;
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end start'] });
  const glowY = useTransform(scrollYProgress, [0, 1], ['-15%', '25%']);
  const glowO = useTransform(scrollYProgress, [0, 0.35, 0.7, 1], [0, 1, 1, 0]);

  return (
    <section ref={ref} id="declaracao" data-section="Declaração" className="relative overflow-hidden px-6 py-28 sm:py-40">
      <motion.div style={{ y: glowY, opacity: glowO }} className="pointer-events-none absolute left-1/2 top-1/4 h-[90vmin] w-[90vmin] -translate-x-1/2 rounded-full bg-[radial-gradient(circle,rgba(112,23,45,.55),rgba(69,13,29,.2)_45%,transparent_70%)] blur-2xl" />
      <div className="relative mx-auto max-w-2xl">
        <SectionHeading eyebrow={d.sobretitulo} title={d.titulo} />
        <div className="mt-16 space-y-9 text-center">
          {d.paragrafos.map((p, i) =>
            i === 0 && d.efeitoDigitacao ? (
              <Typewriter key={i} text={p} className="title-serif text-[clamp(1.45rem,5vw,2.1rem)] leading-snug text-nevoa/90" />
            ) : (
              <WordReveal key={i} inView text={p} stagger={0.035} className="title-serif text-[clamp(1.3rem,4.4vw,1.8rem)] leading-snug text-nevoa/80" />
            ),
          )}
        </div>
        <motion.p className="mt-14 text-center font-serif text-2xl italic text-ouro" initial={{ opacity: 0, y: 10 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: 1 }} transition={{ duration: 1.4, delay: 0.3 }}>
          {d.assinatura}
        </motion.p>
      </div>
    </section>
  );
}
