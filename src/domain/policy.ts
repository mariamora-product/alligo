import type { Coverage, Policy } from './types';

/** Short, plain lines of what the assistance includes: what people ask at the roadside. */
export function coverageLines(c: Coverage): string[] {
  return [
    `Grúa hasta ${c.towKm} km`,
    c.taxi ? 'Taxi para ti y tus acompañantes' : 'Sin taxi para acompañantes',
    c.replacementCarDays > 0 ? `Coche de sustitución hasta ${c.replacementCarDays} días` : 'Sin coche de sustitución',
    c.fromKm0 ? 'Desde el km 0, 24 h' : 'A partir de 25 km de tu domicilio, 24 h',
  ];
}

export const coverageIncluded = (c: Coverage) => [true, c.taxi, c.replacementCarDays > 0, true];

/** Cover runs until the end of validUntil (Madrid time is close enough for a date-only field). */
export function policyActive(p: Policy, now = Date.now()) {
  return now <= new Date(`${p.validUntil}T23:59:59`).getTime();
}

const fmt = new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Madrid' });
export const fmtPolicyDate = (d: string) => fmt.format(new Date(`${d}T12:00:00`));
