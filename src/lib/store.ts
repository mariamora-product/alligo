import { useSyncExternalStore } from 'react';

/**
 * Tiny dependency-free store (same API as SRC) on top of useSyncExternalStore,
 * with versioned localStorage persistence.
 *
 * Addition for allígo: cross-tab sync. When another tab (or the split-view
 * iframes) writes the same key, the browser fires a `storage` event here and
 * the store reloads, so driver and manager see each other's changes live.
 */
export interface Store<T> {
  get: () => T;
  set: (partial: Partial<T> | ((s: T) => Partial<T>)) => void;
  subscribe: (fn: () => void) => () => void;
  replace: (next: T) => void;
}

interface Persist<T> { key: string; version: number; pick: (s: T) => Partial<T> }

/**
 * The demo's cases and the driver's own requests are dated from when the demo started, and saved in the browser, so
 * their clocks keep running between visits: a day later a tow read «23 h 53 min late». After this long the demo starts
 * over by itself, so no one (a recruiter opening the link the next day) sees times that couldn't happen.
 */
export const DEMO_MAX_AGE_MS = 3 * 60 * 60_000;
const BORN_KEY = 'alligo-born';
/** The saved state that ages with the demo's clock. Settings (Scenarios, the signed-in agent) are kept. */
const AGING_KEYS = ['alligo-cases', 'alligo-driver'];

/**
 * Checked once, when the page loads and before any store reads: if the demo is too old its aging state is removed at
 * once, so a second page loading at the same moment (the phone frame and its parent) can't read the old copy.
 */
(function expireOldDemo() {
  try {
    const born = Number(localStorage.getItem(BORN_KEY));
    if (born && Date.now() - born < DEMO_MAX_AGE_MS) return;
    AGING_KEYS.forEach((k) => localStorage.removeItem(k));
    localStorage.setItem(BORN_KEY, String(Date.now()));
  } catch { /* storage unavailable: nothing is saved, so nothing can be old */ }
})();

/** The demo starts again now (Scenarios › reset): its age counts from here. */
export function renewDemo() {
  try { localStorage.setItem(BORN_KEY, String(Date.now())); } catch { /* in memory only */ }
}

function read<T>(persist: Persist<T>): Partial<T> | null {
  try {
    const raw = localStorage.getItem(persist.key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { v: number; data: Partial<T> };
    return parsed.v === persist.version ? parsed.data : null;
  } catch {
    return null; // corrupt or unavailable storage → fresh state
  }
}

export function createStore<T extends object>(init: () => T, persist?: Persist<T>): Store<T> {
  let state = init();
  if (persist) {
    const saved = read(persist);
    if (saved) state = { ...state, ...saved };
  }
  const subs = new Set<() => void>();
  const notify = () => subs.forEach((f) => f());
  const save = () => {
    if (!persist) return;
    try {
      localStorage.setItem(persist.key, JSON.stringify({ v: persist.version, data: persist.pick(state) }));
    } catch {
      /* quota / private mode: keep working in memory (documented limit) */
    }
  };

  if (persist && typeof window !== 'undefined') {
    window.addEventListener('storage', (e) => {
      if (e.key !== persist.key) return;
      const saved = read(persist);
      state = saved ? { ...init(), ...saved } : init();
      notify();
    });
  }

  return {
    get: () => state,
    set: (partial) => {
      const p = typeof partial === 'function' ? partial(state) : partial;
      state = { ...state, ...p };
      save();
      notify();
    },
    replace: (next) => {
      state = next;
      save();
      notify();
    },
    subscribe: (fn) => {
      subs.add(fn);
      return () => subs.delete(fn);
    },
  };
}

export function useStore<T, U>(store: Store<T>, selector: (s: T) => U): U {
  return useSyncExternalStore(store.subscribe, () => selector(store.get()));
}
