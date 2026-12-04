import { useCallback, useEffect, useState } from 'react';
import { AnimatePresence } from 'framer-motion';
import { Intro } from './components/Intro/Intro';
import { Hero } from './components/Hero/Hero';
import { Declaration } from './components/Declaration/Declaration';
import { InteractiveGarden } from './components/InteractiveGarden/InteractiveGarden';
import { LoveLetters } from './components/LoveLetters/LoveLetters';
import { RelationshipCounter } from './components/RelationshipCounter/RelationshipCounter';
import { Timeline } from './components/Timeline/Timeline';
import { FinalSurprise } from './components/FinalSurprise/FinalSurprise';
import { MusicPlayer } from './components/MusicPlayer/MusicPlayer';
import { MusicProvider } from './components/MusicPlayer/MusicContext';
import { Navigation, type NavItem } from './components/Navigation/Navigation';
import { PetalSystem } from './components/PetalSystem/PetalSystem';
import { petals } from './components/PetalSystem/petalController';
import { FlowerDefs } from './components/Flower/FlowerDefs';
import { personalizacao } from './data/personalizacao';

const NAV: NavItem[] = [
  { id: 'inicio', label: 'Início' },
  { id: 'declaracao', label: 'Declaração' },
  { id: 'jardim', label: 'Jardim' },
  { id: 'cartas', label: 'Cartas' },
  { id: 'contador', label: 'Tempo' },
  { id: 'linha', label: 'História' },
  { id: 'surpresa', label: 'Surpresa' },
];

/** Intensidade de pétalas por seção (a surpresa controla a sua própria). */
const BASE = personalizacao.visual.petalasBase;
const ATMOS: Record<string, { petals: number; motes: number }> = {
  inicio: { petals: Math.round(BASE * 0.9), motes: 18 },
  declaracao: { petals: Math.round(BASE * 0.45), motes: 22 },
  jardim: { petals: Math.round(BASE * 0.6), motes: 10 },
  cartas: { petals: Math.round(BASE * 0.35), motes: 8 },
  contador: { petals: Math.round(BASE * 0.45), motes: 12 },
  linha: { petals: Math.round(BASE * 0.35), motes: 8 },
};

function Site() {
  const [entered, setEntered] = useState(false);
  const [active, setActive] = useState('inicio');
  const [finalActive, setFinalActive] = useState(false);

  // seção ativa → navegação e atmosfera
  useEffect(() => {
    if (!entered) return;
    document.documentElement.classList.add('smooth');
    const els = Array.from(document.querySelectorAll<HTMLElement>('section[id]'));
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => { if (e.isIntersecting) setActive(e.target.id); });
      },
      { rootMargin: '-45% 0px -50% 0px' },
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [entered]);

  useEffect(() => {
    if (!entered || finalActive) return;
    const a = ATMOS[active];
    if (a) petals.set({ ...a, wind: 1, gust: 0 });
  }, [active, entered, finalActive]);

  const onFinal = useCallback((a: boolean) => setFinalActive(a), []);

  return (
    <div className="grain relative">
      <FlowerDefs />
      <PetalSystem />
      <AnimatePresence>{!entered && <Intro key="intro" onDone={() => setEntered(true)} />}</AnimatePresence>
      {entered && (
        <>
          <Navigation items={NAV} active={active} />
          <main>
            <Hero />
            <Declaration />
            <InteractiveGarden />
            <LoveLetters />
            <RelationshipCounter />
            <Timeline />
            <FinalSurprise onActive={onFinal} />
          </main>
          <footer className="pb-36 pt-6 text-center text-[0.65rem] uppercase tracking-[0.3em] text-nevoa/25">
            feito por {personalizacao.autor}, para {personalizacao.nome}
          </footer>
        </>
      )}
      <MusicPlayer visible={entered} />
    </div>
  );
}

export default function App() {
  return (
    <MusicProvider>
      <Site />
    </MusicProvider>
  );
}
