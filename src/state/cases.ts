import { useSyncExternalStore } from 'react';
import { LocalCaseRepository, type CaseRepository } from './repository';

/** The one place that picks the adapter. Swap for an API-backed repository later. */
export const repo: CaseRepository = new LocalCaseRepository();

export function useCases() {
  return useSyncExternalStore(repo.subscribe.bind(repo), () => repo.list());
}

export function useCase(id: string | undefined) {
  return useSyncExternalStore(repo.subscribe.bind(repo), () => (id ? repo.get(id) : undefined));
}
