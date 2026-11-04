import type { Coverage, Policy } from './types';

/** Short, plain lines of what the assistance includes: what people ask at the roadside. */
export function coverageLines(c: Coverage): string[] {
  return [
    `Towing up to ${c.towKm} km`,
    c.taxi ? 'Taxi for you and your passengers' : 'No taxi for passengers',
    c.replacementCarDays > 0 ? `Replacement car for up to ${c.replacementCarDays} days` : 'No replacement car',
    c.fromKm0 ? 'From your doorstep, 24/7' : 'From 25 km from home, 24/7',
  ];
}

export const coverageIncluded = (c: Coverage) => [true, c.taxi, c.replacementCarDays > 0, true];

/** Cover runs until the end of validUntil (Madrid time is close enough for a date-only field). */
export function policyActive(p: Policy, now = Date.now()) {
  return now <= new Date(`${p.validUntil}T23:59:59`).getTime();
}

const fmt = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Madrid' });
export const fmtPolicyDate = (d: string) => fmt.format(new Date(`${d}T12:00:00`));
