import type { Case } from './types';

/**
 * A tow truck's cab usually carries the driver plus up to two passengers and
 * has no child seats. When more people travel, or there are children, the
 * manager should send a taxi as well. The rule is a design assumption to be
 * checked with the insurer's providers.
 */
export const TOW_CAB_PASSENGERS = 2;

export const occupantsOf = (c: Pick<Case, 'incident'>) => c.incident.occupants ?? 1;

export function taxiSuggested(c: Pick<Case, 'incident'>): { suggested: boolean; reason?: string } {
  const n = occupantsOf(c);
  if (c.incident.withChildren) return { suggested: true, reason: 'Viajan niños y la grúa no lleva sillas infantiles.' };
  if (n > TOW_CAB_PASSENGERS) return { suggested: true, reason: `Viajan ${n} personas y la grúa solo puede llevar a ${TOW_CAB_PASSENGERS}.` };
  return { suggested: false };
}

export function occupantsLabel(c: Pick<Case, 'incident'>) {
  const n = occupantsOf(c);
  return `${n} ${n === 1 ? 'persona' : 'personas'}${c.incident.withChildren ? ', con niños' : ''}`;
}
