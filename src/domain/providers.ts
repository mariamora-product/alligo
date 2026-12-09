import type { Case, Crew, Provider } from './types';

/**
 * Tow providers in the insurer's network and their crews. All fictional.
 * When a provider is assigned, the crew is picked deterministically per case,
 * so the same case always shows the same driver and truck.
 */
export const PROVIDERS: Provider[] = [
  { id: 'PR-1', name: 'North Madrid Towing', phone: '900 100 201', simulated: true },
  { id: 'PR-2', name: 'Central 24h Assistance', phone: '900 100 202', simulated: true },
  { id: 'PR-3', name: 'South Recovery', phone: '900 100 203', simulated: true },
];

const CREWS: Record<string, Crew[]> = {
  'PR-1': [
    { driverName: 'Antonio R.', truckPlate: '7421 KXB', truckType: 'Flatbed tow truck' },
    { driverName: 'Sergio M.', truckPlate: '3308 LGC', truckType: 'Flatbed tow truck' },
  ],
  'PR-2': [
    { driverName: 'Lorena P.', truckPlate: '5190 KTD', truckType: 'Mobile repair van' },
    { driverName: 'Óscar V.', truckPlate: '2264 LFR', truckType: 'Flatbed tow truck' },
  ],
  'PR-3': [
    { driverName: 'Manuel G.', truckPlate: '8815 KSN', truckType: 'Flatbed tow truck' },
    { driverName: 'Rocío T.', truckPlate: '4402 LHJ', truckType: 'Wheel-lift tow truck' },
  ],
};

/**
 * The crew a provider sends for this case: one whose vehicle fits what the case needs. A mobile repair van only when
 * it could be fixed on the spot; a motorbike or a van goes on a flatbed. Stable per case among the crews that fit.
 */
export function crewFor(providerId: string, c: Pick<Case, 'id' | 'incident' | 'vehicle'>): Crew | undefined {
  const list = CREWS[providerId];
  if (!list) return undefined;
  const needsTow = c.incident.canContinue !== 'si';
  const fits = list.filter((k) => (needsTow ? k.truckType !== 'Mobile repair van' : true)
    && (c.vehicle.type === 'motorbike' || c.vehicle.type === 'van' ? k.truckType === 'Flatbed tow truck' || k.truckType === 'Mobile repair van' && !needsTow : true));
  const pool = fits.length ? fits : list;
  const n = [...c.id].reduce((s, ch) => s + ch.charCodeAt(0), 0);
  return pool[n % pool.length];
}

/** Calls go through the insurer's line (numbers are masked, as in ride-hailing apps). Fictional, unassigned-looking number. */
export const INSURER_PHONE = '900 000 000';
/** Masked relay line to the assigned crew: the driver never sees the crew's personal number. */
export const CREW_RELAY_PHONE = '900 000 111';
export const telHref = (n: string) => `tel:${n.replace(/\s/g, '')}`;

/** The insurer's taxi partners (fictional), with their booking line. */
export const TAXI_COMPANIES = [
  { name: 'Radio Taxi Sur', phone: '900 200 301' },
  { name: 'Tele Taxi Centro', phone: '900 200 302' },
  { name: 'Taxi Norte Servicios', phone: '900 200 303' },
];
/** The partner suggested for a case: stable per case, like the tow crew. */
export function taxiCompany(caseId: string) {
  const n = [...caseId].reduce((s, ch) => s + ch.charCodeAt(0), 0);
  return TAXI_COMPANIES[n % TAXI_COMPANIES.length].name;
}
export const taxiPhone = (name?: string) => TAXI_COMPANIES.find((t) => t.name === name)?.phone;
/** Masked relay line to the taxi driver, like the tow's. */
export const TAXI_RELAY_PHONE = '900 000 222';

/**
 * What each provider answers when asked for an arrival time. In the real product
 * this comes from the provider's API; here it is a stable estimate per case, so
 * the same case always shows the same numbers.
 */
const BASE_MIN: Record<string, number> = { 'PR-1': 20, 'PR-2': 30, 'PR-3': 40 };
export function providerEstimate(providerId: string, caseId: string): number | undefined {
  const base = BASE_MIN[providerId];
  if (base == null) return undefined;
  const n = [...`${caseId}${providerId}`].reduce((s, ch) => s + ch.charCodeAt(0), 0);
  return base + (n % 3) * 5;
}
