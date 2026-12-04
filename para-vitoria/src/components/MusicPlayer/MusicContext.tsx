import { createContext, useContext, type ReactNode } from 'react';
import { useMusicPlayer, type MusicApi } from '../../hooks/useMusicPlayer';
import { playlist } from '../../data/playlist';
import { personalizacao } from '../../data/personalizacao';

const Ctx = createContext<MusicApi | null>(null);

export function MusicProvider({ children }: { children: ReactNode }) {
  const api = useMusicPlayer(playlist, personalizacao.visual.volumeInicial);
  return <Ctx.Provider value={api}>{children}</Ctx.Provider>;
}

export function useMusic() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useMusic fora do MusicProvider');
  return v;
}
