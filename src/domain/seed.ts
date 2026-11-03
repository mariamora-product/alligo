import { applyAction } from './machine';
import type { Case, CaseAction, CaseLocation, Contact, Coverage, Incident, Policy, Role, Vehicle } from './types';

/**
 * Demo data. Everything here is fictional and labelled as such in the UI:
 * one insurer («Mutua Solana»), invented people, realistic-looking plates and
 * simulated providers. Seed cases are built by replaying actions through the
 * real state machine, so their timelines obey the same rules as live cases.
 */

export const STANDARD_COVERAGE: Coverage = { towKm: 150, taxi: true, replacementCarDays: 3, fromKm0: true };
const BASIC_COVERAGE: Coverage = { towKm: 50, taxi: false, replacementCarDays: 0, fromKm0: false };

export const DEMO_DRIVER = {
  policy: { insurer: 'Mutua Solana', number: 'MS-2024-4821', holder: 'María Martín', validUntil: '2027-03-31', coverage: STANDARD_COVERAGE } satisfies Policy,
  vehicle: { plate: '4821 LKM', make: 'SEAT', model: 'León', color: 'Gris', year: 2019, photo: 'vehicles/seat-leon.jpg' } satisfies Vehicle,
  contact: { name: 'María Martín', phone: '648 215 309' } satisfies Contact,
};

export { PROVIDERS } from './providers';

export const EXAMPLE_DRAFT = {
  location: {
    address: 'A-45, km 147, sentido Málaga · Antequera (Málaga)',
    reference: 'Arcén derecho, pasada el área de servicio',
    source: 'geolocation',
    coords: { lat: 37.0412, lng: -4.5873 },
  } satisfies CaseLocation,
  incident: {
    type: 'averia',
    canContinue: 'no',
    description: 'Se ha encendido el testigo del motor y el coche se ha parado. No arranca.',
    occupants: 3,
    children: 1,
    ownSeats: false,
  } satisfies Incident,
};

interface SeedSpec {
  minutesAgo: number;
  vehicle: Vehicle;
  contact: Contact;
  location: CaseLocation;
  incident: Incident;
  photos: string[];
  /** Actions replayed after submit, each with minutes after submission. */
  steps: Array<[CaseAction, Role, number]>;
}

const p = (name: string, plate: string, make: string, model: string, color: string, year: number) => ({
  vehicle: { plate, make, model, color, year },
  contact: { name, phone: `6${plate.slice(0, 2)} 41${plate.slice(2, 3)} ${plate.slice(0, 3)}` },
});

const SPECS: SeedSpec[] = [
  {
    minutesAgo: 6, ...p('Andrés Gil', '7310 KTB', 'Renault', 'Clio', 'Blanco', 2017),
    location: { address: 'A-6, km 23, sentido Madrid', reference: 'Arcén derecho, pasado el puente', source: 'manual' },
    incident: { type: 'averia', canContinue: 'no', description: 'Pinchazo en la rueda trasera, no tengo rueda de repuesto.' },
    photos: ['rueda'], steps: [],
  },
  {
    minutesAgo: 14, ...p('Marta Ruiz', '1187 JRM', 'Toyota', 'Corolla', 'Azul', 2021),
    location: { address: 'Avenida de la Albufera 210, Madrid', reference: 'Frente al número 210', source: 'manual' },
    incident: { type: 'accidente', canContinue: 'no_se', description: 'Golpe por alcance en un semáforo. Nadie herido.', occupants: 3, children: 1, ownSeats: false },
    photos: [], steps: [],
  },
  {
    minutesAgo: 22, ...p('Jorge Peña', '5562 HZF', 'Volkswagen', 'Golf', 'Negro', 2016),
    location: { address: 'A-4, km 52, sentido Córdoba', reference: 'Arcén derecho, pasado el cartel de Aranjuez', source: 'manual' },
    incident: { type: 'averia', canContinue: 'no', description: 'Sale humo del capó y huele a quemado.', occupants: 4 },
    photos: ['capo'], steps: [[{ type: 'start_review' }, 'gestor', 4]],
  },
  {
    minutesAgo: 35, ...p('Elena Soto', '9034 LCN', 'Peugeot', '208', 'Rojo', 2020),
    location: { address: 'Calle de Bravo Murillo 300, Madrid', reference: 'Aparcado en doble fila', source: 'manual' },
    incident: { type: 'otro', canContinue: 'si', description: 'Me he dejado las llaves dentro del coche.' },
    photos: [],
    steps: [
      [{ type: 'start_review' }, 'gestor', 5],
      [{ type: 'request_information', message: '¿El coche está abierto o cerrado? ¿Tienes una copia de la llave en casa?' }, 'gestor', 7],
    ],
  },
  {
    minutesAgo: 48, ...p('Raúl Ortega', '2245 MPD', 'Ford', 'Focus', 'Plata', 2015),
    location: { address: 'Carretera M-607, km 18', reference: 'Área de descanso', source: 'manual' },
    incident: { type: 'averia', canContinue: 'no', description: 'Batería descargada, no arranca.' },
    photos: ['bateria'],
    steps: [
      [{ type: 'start_review' }, 'gestor', 3],
      [{ type: 'assign', providerId: 'PR-1', providerName: 'Grúas Norte Madrid', etaMinutes: 40 }, 'gestor', 9],
    ],
  },
  {
    minutesAgo: 63, ...p('Nuria Campos', '6678 KWS', 'Kia', 'Ceed', 'Blanco', 2022),
    location: { address: 'Paseo de la Castellana 95, Madrid', reference: 'Carril bus', source: 'manual' },
    incident: { type: 'accidente', canContinue: 'no', description: 'Choque lateral al incorporarme. El otro conductor tiene parte.', occupants: 2 },
    photos: ['lateral', 'frontal'],
    steps: [
      [{ type: 'start_review' }, 'gestor', 4],
      [{ type: 'assign', providerId: 'PR-2', providerName: 'Asistencia Centro 24 h' }, 'gestor', 10],
    ],
  },
  {
    minutesAgo: 81, ...p('Iván Lara', '3391 JDX', 'Dacia', 'Sandero', 'Gris', 2018),
    location: { address: 'A-3, km 12, sentido Valencia', reference: '', source: 'manual' },
    incident: { type: 'averia', canContinue: 'no', description: 'El embrague no responde.' },
    photos: [],
    steps: [
      [{ type: 'start_review' }, 'gestor', 6],
      [{ type: 'assign', providerId: 'PR-3', providerName: 'Remolques del Sur', etaMinutes: 35 }, 'gestor', 12],
      [{ type: 'mark_en_route' }, 'gestor', 20],
    ],
  },
  {
    minutesAgo: 140, ...p('Carmen Vidal', '8120 LBR', 'Hyundai', 'i30', 'Azul', 2019),
    location: { address: 'Calle de Arturo Soria 120, Madrid', reference: 'Garaje comunitario, plaza 14', source: 'manual' },
    incident: { type: 'averia', canContinue: 'no', description: 'Rueda pinchada en el garaje.' },
    photos: [],
    steps: [
      [{ type: 'start_review' }, 'gestor', 5],
      [{ type: 'request_information', message: '¿Qué altura máxima tiene la entrada del garaje?' }, 'gestor', 8],
      [{ type: 'answer_information', answer: '1,90 m según el cartel.' }, 'conductor', 15],
      [{ type: 'assign', providerId: 'PR-2', providerName: 'Asistencia Centro 24 h', etaMinutes: 30 }, 'gestor', 18],
      [{ type: 'mark_en_route' }, 'gestor', 25],
      [{ type: 'complete' }, 'gestor', 70],
    ],
  },
  {
    minutesAgo: 205, ...p('Pablo Herrera', '4456 HVG', 'Opel', 'Corsa', 'Negro', 2014),
    location: { address: 'Carretera de Colmenar M-607, km 31', reference: '', source: 'manual' },
    incident: { type: 'otro', canContinue: 'no', description: 'Me he quedado sin combustible.' },
    photos: [],
    steps: [
      [{ type: 'start_review' }, 'gestor', 3],
      [{ type: 'assign', providerId: 'PR-1', providerName: 'Grúas Norte Madrid', etaMinutes: 45 }, 'gestor', 7],
      [{ type: 'mark_en_route' }, 'gestor', 15],
      [{ type: 'complete' }, 'gestor', 62],
    ],
  },
  {
    minutesAgo: 290, ...p('Sara Molina', '7702 MFT', 'Citroën', 'C3', 'Verde', 2023),
    location: { address: 'Calle de Embajadores 180, Madrid', reference: '', source: 'manual' },
    incident: { type: 'accidente', canContinue: 'si', description: 'Rozadura con una columna del parking. Solo daños leves.' },
    photos: [],
    steps: [
      [{ type: 'start_review' }, 'gestor', 10],
      [{ type: 'assign', providerId: 'PR-2', providerName: 'Asistencia Centro 24 h', etaMinutes: 50 }, 'gestor', 16],
      [{ type: 'mark_en_route' }, 'gestor', 22],
      [{ type: 'complete' }, 'gestor', 80],
    ],
  },
];

export function caseNumber(n: number) {
  return `AG-${String(n).padStart(4, '0')}`;
}

export function newDraft(id: string, idempotencyKey: string, now: Date, over: Partial<Case> = {}): Case {
  const at = now.toISOString();
  return {
    id, idempotencyKey, status: 'draft', createdAt: at, updatedAt: at,
    policy: DEMO_DRIVER.policy, vehicle: DEMO_DRIVER.vehicle, contact: DEMO_DRIVER.contact,
    location: { address: '', reference: '', source: 'manual' },
    incident: { type: '', canContinue: '', description: '', occupants: 1, children: 0, ownSeats: false },
    photos: [], clarifications: [], timeline: [],
    ...over,
  };
}

const PHOTO_SRC: Record<string, { src: string; view: 'frontal' | 'lateral_der' | 'detalle' }> = {
  rueda: { src: 'demo-photos/rueda.jpg', view: 'detalle' },
  capo: { src: 'demo-photos/capo.jpg', view: 'frontal' },
  bateria: { src: 'demo-photos/bateria.jpg', view: 'detalle' },
  lateral: { src: 'demo-photos/lateral.jpg', view: 'lateral_der' },
  frontal: { src: 'demo-photos/frontal.jpg', view: 'frontal' },
};

/** Seed cases, numbered AG-0131 … AG-0140 (oldest first). The driver's next case is AG-0141. */
export const FIRST_LIVE_NUMBER = 141;

export function generateSeed(nowMs = Date.now()): Case[] {
  const sorted = [...SPECS].sort((a, b) => b.minutesAgo - a.minutesAgo);
  return sorted.map((spec, i) => {
    const id = caseNumber(FIRST_LIVE_NUMBER - sorted.length + i);
    const start = nowMs - spec.minutesAgo * 60_000;
    const at = (m: number) => new Date(start + m * 60_000);
    let c = newDraft(id, `seed-${id}`, new Date(start - 3 * 60_000), {
      vehicle: spec.vehicle, contact: spec.contact, location: spec.location, incident: spec.incident,
      policy: {
        insurer: 'Mutua Solana', number: `MS-2024-${spec.vehicle.plate.slice(0, 4)}`, holder: spec.contact.name,
        // A couple of seeded policies have basic cover, so the console shows the difference.
        validUntil: i % 4 === 1 ? '2027-01-15' : '2027-06-30',
        coverage: i % 5 === 2 ? BASIC_COVERAGE : STANDARD_COVERAGE,
      },
      seeded: true,
      photos: spec.photos.map((k, j) => ({
        id: `${id}-P${j + 1}`, view: PHOTO_SRC[k].view, src: PHOTO_SRC[k].src,
        addedAt: new Date(start - 60_000).toISOString(), addedBy: 'conductor' as Role,
      })),
    });
    const steps: Array<[CaseAction, Role, number]> = [[{ type: 'submit' }, 'conductor', 0], ...spec.steps];
    for (const [action, role, m] of steps) {
      const r = applyAction(c, action, role, at(m));
      if (!r.ok) throw new Error(`Seed ${id}: ${r.error}`);
      c = r.value;
    }
    return c;
  });
}
