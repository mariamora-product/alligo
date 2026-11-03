import { useSyncExternalStore } from 'react';
import { demoStore } from '../state/demo';

/**
 * Connectivity as the app sees it: the browser's online flag, plus the
 * «Sin cobertura» scenario so the offline path can be shown on any device.
 */
export const isOnline = () => (typeof navigator === 'undefined' || navigator.onLine) && !demoStore.get().offline;

function subscribe(fn: () => void) {
  window.addEventListener('online', fn);
  window.addEventListener('offline', fn);
  const off = demoStore.subscribe(fn);
  return () => { window.removeEventListener('online', fn); window.removeEventListener('offline', fn); off(); };
}

export const useOnline = () => useSyncExternalStore(subscribe, isOnline);
