import { createStore, useStore } from '../lib/store';

/**
 * Presentation-only switches. Kept apart from product state so demo controls
 * never mix with product actions. Persisted so a failure armed in the console
 * tab also applies in the driver's tab.
 */
export interface DemoState {
  failNextSubmit: boolean;
  failNextPhoto: boolean;
  latencyMs: number;
  /** Presentation: behave as if the phone had no data coverage. */
  offline: boolean;
}

export const demoStore = createStore<DemoState>(() => ({ failNextSubmit: false, failNextPhoto: false, latencyMs: 700, offline: false }), {
  key: 'alligo-demo',
  version: 4,
  pick: (s) => s,
});

export const useDemo = <U,>(sel: (s: DemoState) => U) => useStore(demoStore, sel);

/** Consume a one-shot failure flag. Returns true if the operation should fail. */
export function consume(flag: 'failNextSubmit' | 'failNextPhoto'): boolean {
  if (!demoStore.get()[flag]) return false;
  demoStore.set({ [flag]: false } as Partial<DemoState>);
  return true;
}
