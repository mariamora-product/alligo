import { useMemo } from 'react';
import type { Policy } from '../domain/types';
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
  /** Presentation: María's policy has lapsed. */
  policyExpired: boolean;
}

export const demoStore = createStore<DemoState>(() => ({ failNextSubmit: false, failNextPhoto: false, latencyMs: 700, offline: false, policyExpired: false }), {
  key: 'alligo-demo',
  version: 5,
  pick: (s) => s,
});

export const useDemo = <U,>(sel: (s: DemoState) => U) => useStore(demoStore, sel);

/** Consume a one-shot failure flag. Returns true if the operation should fail. */
export function consume(flag: 'failNextSubmit' | 'failNextPhoto'): boolean {
  if (!demoStore.get()[flag]) return false;
  demoStore.set({ [flag]: false } as Partial<DemoState>);
  return true;
}

/** María's policy as the app sees it now (the «Póliza vencida» scenario moves its end date into the past). */
export function driverPolicy(policy: Policy): Policy {
  return demoStore.get().policyExpired ? { ...policy, validUntil: '2026-10-31' } : policy;
}
/** Select the flag (a stable boolean), then derive: a selector returning a new object would re-render forever. */
export function useDriverPolicy(policy: Policy): Policy {
  const expired = useDemo((s) => s.policyExpired);
  return useMemo(() => (expired ? { ...policy, validUntil: '2026-10-31' } : policy), [expired, policy]);
}
