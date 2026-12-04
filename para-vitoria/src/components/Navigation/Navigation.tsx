import { useEffect, useState } from 'react';
import { AnimatePresence, motion, useScroll, useSpring } from 'framer-motion';
import { ArrowUp, Menu, X } from 'lucide-react';

export interface NavItem { id: string; label: string }

/** Barra de progresso, pontos laterais (desktop), menu discreto (celular) e voltar ao topo. */
export function Navigation({ items, active }: { items: NavItem[]; active: string }) {
  const { scrollYProgress } = useScroll();
  const progress = useSpring(scrollYProgress, { stiffness: 120, damping: 30, restDelta: 0.001 });
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const on = () => setScrolled(window.scrollY > window.innerHeight * 0.8);
    on();
    window.addEventListener('scroll', on, { passive: true });
    return () => window.removeEventListener('scroll', on);
  }, []);

  const go = (id: string) => {
    setOpen(false);
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <>
      <motion.div className="fixed inset-x-0 top-0 z-50 h-[2px] origin-left bg-gradient-to-r from-bordo via-rubi to-ouro" style={{ scaleX: progress }} />

      {/* pontos laterais */}
      <nav aria-label="Seções" className="fixed right-4 top-1/2 z-40 hidden -translate-y-1/2 flex-col gap-3 lg:flex">
        {items.map((it) => {
          const on = it.id === active;
          return (
            <button key={it.id} onClick={() => go(it.id)} className="group flex items-center justify-end gap-3 py-1" aria-label={it.label} aria-current={on ? 'true' : undefined}>
              <span className={`text-[0.62rem] uppercase tracking-[0.25em] transition-all duration-500 ${on ? 'text-nevoa/80' : 'translate-x-2 text-nevoa/0 group-hover:translate-x-0 group-hover:text-nevoa/60'}`}>{it.label}</span>
              <span className={`block rounded-full transition-all duration-500 ${on ? 'h-2 w-2 bg-ouro shadow-[0_0_10px_#c5a66a]' : 'h-1.5 w-1.5 bg-nevoa/30 group-hover:bg-nevoa/70'}`} />
            </button>
          );
        })}
      </nav>

      {/* controles do topo */}
      <div className="fixed right-3 top-[max(10px,env(safe-area-inset-top))] z-50 flex gap-2 lg:hidden">
        <AnimatePresence>
          {scrolled && (
            <motion.button key="top" initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.8 }} onClick={() => go('inicio')} className="grid h-11 w-11 place-items-center rounded-full border border-white/10 bg-noite2/70 text-nevoa/80 backdrop-blur-md active:scale-90" aria-label="Voltar ao início">
              <ArrowUp size={17} />
            </motion.button>
          )}
        </AnimatePresence>
        <button onClick={() => setOpen(true)} className="grid h-11 w-11 place-items-center rounded-full border border-white/10 bg-noite2/70 text-nevoa/80 backdrop-blur-md active:scale-90" aria-label="Abrir navegação">
          <Menu size={17} />
        </button>
      </div>
      <AnimatePresence>
        {scrolled && (
          <motion.button key="top-d" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 10 }} onClick={() => go('inicio')} className="fixed left-5 top-5 z-50 hidden items-center gap-2 rounded-full border border-white/10 bg-noite2/60 px-4 py-2.5 text-[0.65rem] uppercase tracking-[0.25em] text-nevoa/60 backdrop-blur-md transition hover:text-nevoa active:scale-95 lg:inline-flex" aria-label="Voltar ao início">
            <ArrowUp size={13} /> início
          </motion.button>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {open && (
          <motion.div className="fixed inset-0 z-[65] lg:hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <div className="absolute inset-0 bg-noite/85 backdrop-blur-md" onClick={() => setOpen(false)} />
            <motion.nav aria-label="Seções" className="absolute inset-x-4 top-[max(12px,env(safe-area-inset-top))] rounded-3xl border border-white/10 bg-noite2/95 p-6" initial={{ y: -30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -20, opacity: 0 }} transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}>
              <div className="mb-4 flex items-center justify-between">
                <span className="eyebrow">Para Vitória</span>
                <button onClick={() => setOpen(false)} className="btn-ghost" aria-label="Fechar navegação"><X size={18} /></button>
              </div>
              <ol>
                {items.map((it, i) => (
                  <motion.li key={it.id} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.05 * i + 0.1 }}>
                    <button onClick={() => go(it.id)} className={`flex w-full items-baseline gap-4 border-b border-white/5 py-3.5 text-left ${it.id === active ? 'text-nevoa' : 'text-nevoa/55'}`}>
                      <span className="w-6 text-[0.65rem] tabular-nums text-ouro/70">{String(i + 1).padStart(2, '0')}</span>
                      <span className="font-serif text-2xl">{it.label}</span>
                    </button>
                  </motion.li>
                ))}
              </ol>
            </motion.nav>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
