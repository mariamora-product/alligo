import type { Case } from './types';

/**
 * A tow truck's cab usually carries the driver plus up to two passengers and
 * has no child seats. When more people travel, or there are children, the
 * manager should send a taxi as well. The rule is a design assumption to be
 * checked with the insurer's providers.
 *
 * Children of 135 cm or less must use a child seat on interurban roads, also
 * in a taxi (Spanish traffic rules), and taxis don't have to carry them. So
 * the request records how many children need one and whether the family
 * brings its own.
 */
export const TOW_CAB_PASSENGERS = 2;

type WithIncident = Pick<Case, 'incident'>;

export const occupantsOf = (c: WithIncident) => c.incident.occupants ?? 1;
export const childrenOf = (c: WithIncident) => c.incident.children ?? 0;
/** Child seats the taxi has to bring. */
export const seatsNeeded = (c: WithIncident) => (c.incident.ownSeats ? 0 : childrenOf(c));

const kids = (k: number) => (k === 1 ? '1 niño' : `${k} niños`);
const seats = (k: number) => (k === 1 ? '1 sillita' : `${k} sillitas`);

export function taxiSuggested(c: WithIncident): { suggested: boolean; reason?: string } {
  const n = occupantsOf(c);
  const k = childrenOf(c);
  if (k > 0) {
    return {
      suggested: true,
      reason: c.incident.ownSeats
        ? `Viaja${k > 1 ? 'n' : ''} ${kids(k)} con sus sillitas: la grúa no puede llevarlos.`
        : `Viaja${k > 1 ? 'n' : ''} ${kids(k)} sin sillita: el taxi tiene que llevar ${seats(k)}.`,
    };
  }
  if (n > TOW_CAB_PASSENGERS) return { suggested: true, reason: `Viajan ${n} personas y la grúa solo puede llevar a ${TOW_CAB_PASSENGERS}.` };
  return { suggested: false };
}

/** How the taxi is described to the manager, the driver and in the timeline. */
export function taxiLabel(c: WithIncident) {
  const need = seatsNeeded(c);
  if (need > 0) return `Taxi con ${seats(need)}`;
  if (childrenOf(c) > 0) return 'Taxi (llevan sus sillitas)';
  return 'Taxi';
}

export function occupantsLabel(c: WithIncident) {
  const n = occupantsOf(c);
  const k = childrenOf(c);
  const base = `${n} ${n === 1 ? 'persona' : 'personas'}`;
  if (!k) return base;
  return `${base}, ${kids(k)} con sillita${c.incident.ownSeats ? ' (llevan las suyas)' : ''}`;
}
