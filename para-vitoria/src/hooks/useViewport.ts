import { useEffect, useState } from 'react';

/** Retrato quando a tela é mais alta que larga (celulares). */
export function usePortrait() {
  const get = () => (typeof window === 'undefined' ? false : window.innerWidth / window.innerHeight < 0.8);
  const [p, setP] = useState(get);
  useEffect(() => {
    const on = () => setP(get());
    window.addEventListener('resize', on);
    return () => window.removeEventListener('resize', on);
  }, []);
  return p;
}
