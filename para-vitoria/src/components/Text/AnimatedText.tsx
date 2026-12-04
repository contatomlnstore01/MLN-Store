import { motion, type Variants } from 'framer-motion';
import { Fragment, type ReactNode } from 'react';

const EASE = [0.22, 1, 0.36, 1] as const;

/** Converte *palavra* em destaque. */
export function richText(text: string, keyPrefix = 'r'): ReactNode[] {
  const parts = text.split(/(\*[^*]+\*)/g).filter(Boolean);
  return parts.map((p, i) =>
    p.startsWith('*') && p.endsWith('*') ? (
      <span key={`${keyPrefix}${i}`} className="mark">{p.slice(1, -1)}</span>
    ) : (
      <Fragment key={`${keyPrefix}${i}`}>{p}</Fragment>
    ),
  );
}

/** Texto com marcação de placeholder [PEDRO: ...] visível e destaque *x*. */
export function EditableText({ text }: { text: string }) {
  const segs = text.split(/(\[PEDRO:[^\]]*\])/g).filter(Boolean);
  return (
    <>
      {segs.map((s, i) =>
        s.startsWith('[PEDRO:') ? (
          <span key={i} className="placeholder-note">{richText(s, `p${i}`)}</span>
        ) : (
          <Fragment key={i}>{richText(s, `t${i}`)}</Fragment>
        ),
      )}
    </>
  );
}

const wordV: Variants = {
  hidden: { opacity: 0, y: '0.45em', filter: 'blur(8px)' },
  show: { opacity: 1, y: 0, filter: 'blur(0px)', transition: { duration: 1.2, ease: EASE } },
};

/** Revela palavra por palavra (respeita *destaques*). */
export function WordReveal({ text, className, delay = 0, stagger = 0.08, inView = false, as = 'p' }: { text: string; className?: string; delay?: number; stagger?: number; inView?: boolean; as?: 'p' | 'h2' | 'h3' | 'span' }) {
  const tokens: { w: string; mark: boolean; ph: boolean }[] = [];
  let ph = false;
  text.split(/(\*[^*]+\*)/g).filter(Boolean).forEach((chunk) => {
    const mark = chunk.startsWith('*') && chunk.endsWith('*');
    const body = mark ? chunk.slice(1, -1) : chunk;
    body.split(/\s+/).filter(Boolean).forEach((w) => {
      if (w.startsWith('[PEDRO')) ph = true;
      tokens.push({ w, mark, ph });
      if (w.endsWith(']')) ph = false;
    });
  });
  const M = motion[as];
  const trigger = inView ? { whileInView: 'show', viewport: { once: true, amount: 0.4 } } : { animate: 'show' };
  return (
    <M className={className} initial="hidden" {...trigger} transition={{ staggerChildren: stagger, delayChildren: delay }}>
      {tokens.map((t, i) => (
        <Fragment key={i}>
          <motion.span variants={wordV} className={`inline-block ${t.mark ? 'mark' : ''} ${t.ph ? 'placeholder-note' : ''}`}>{t.w}</motion.span>
          {i < tokens.length - 1 && ' '}
        </Fragment>
      ))}
    </M>
  );
}

/** Letras surgindo com profundidade (usado no nome). */
export function LetterReveal({ text, className, delay = 0, stagger = 0.07 }: { text: string; className?: string; delay?: number; stagger?: number }) {
  return (
    <motion.span className={className} initial="hidden" animate="show" transition={{ staggerChildren: stagger, delayChildren: delay }} aria-label={text} style={{ perspective: 600 }}>
      {Array.from(text).map((ch, i) => (
        <motion.span
          key={i}
          aria-hidden="true"
          className="inline-block"
          style={{ transformOrigin: '50% 80%' }}
          variants={{
            hidden: { opacity: 0, y: '0.35em', rotateX: -70, filter: 'blur(10px)' },
            show: { opacity: 1, y: 0, rotateX: 0, filter: 'blur(0px)', transition: { duration: 1.6, ease: EASE } },
          }}
        >
          {ch === ' ' ? ' ' : ch}
        </motion.span>
      ))}
    </motion.span>
  );
}

export function SectionHeading({ eyebrow, title, className = '' }: { eyebrow: string; title: string; className?: string }) {
  return (
    <div className={`text-center ${className}`}>
      <motion.p className="eyebrow" initial={{ opacity: 0, letterSpacing: '0.6em' }} whileInView={{ opacity: 1, letterSpacing: '0.32em' }} viewport={{ once: true, amount: 0.6 }} transition={{ duration: 1.4, ease: EASE }}>
        {eyebrow}
      </motion.p>
      <WordReveal as="h2" inView text={title} className="title-serif mt-4 text-[clamp(2.4rem,8vw,4.6rem)] text-nevoa" stagger={0.1} />
      <motion.div className="mx-auto mt-6 h-px w-24 origin-center bg-gradient-to-r from-transparent via-ouro/70 to-transparent" initial={{ scaleX: 0 }} whileInView={{ scaleX: 1 }} viewport={{ once: true }} transition={{ duration: 1.6, delay: 0.4, ease: EASE }} />
    </div>
  );
}
