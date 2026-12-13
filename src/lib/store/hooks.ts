import { useEffect, useState, useSyncExternalStore } from 'react';

interface Store {
  subscribe: (fn: () => void) => () => void;
  getVersion: () => number;
}

/** subscribe/getVersion を持つストアの変化で再描画する */
export function useStore(store: Store) {
  return useSyncExternalStore(store.subscribe, store.getVersion, store.getVersion);
}

/**
 * 一定の間隔で再描画する。センサーは毎秒60〜200回届くので、
 * 届くたびに setState せず、表示側が間引いて読む。
 */
export function useTicker(fps = 20) {
  const [, setTick] = useState(0);
  useEffect(() => {
    let raf = 0;
    let last = 0;
    const interval = 1000 / fps;
    const loop = (t: number) => {
      if (t - last >= interval) {
        last = t;
        setTick((n) => (n + 1) % 1_000_000);
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [fps]);
}

/** location.hash による簡単なルーティング */
export function useHashRoute() {
  const get = () => window.location.hash.replace(/^#/, '') || '/';
  const [route, setRoute] = useState(get);
  useEffect(() => {
    const on = () => {
      setRoute(get());
      window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  return route;
}
