import { applyAction } from './machine';
import type { Case, CaseAction, CaseLocation, Contact, Coverage, Incident, Policy, Role, Vehicle, VehicleType } from './types';

/**
 * Demo data. Everything here is fictional and labelled as such in the UI:
 * one insurer («Solana Mutual»), invented people, realistic-looking plates and
 * simulated providers. Seed cases are built by replaying actions through the
 * real state machine, so their timelines obey the same rules as live cases.
 */

export const STANDARD_COVERAGE: Coverage = { towKm: 150, taxi: true, replacementCarDays: 3, fromKm0: true };
const BASIC_COVERAGE: Coverage = { towKm: 50, taxi: false, replacementCarDays: 0, fromKm0: false };

export const DEMO_DRIVER = {
  policy: { insurer: 'Solana Mutual', number: 'MS-2024-4821', holder: 'María Martín', validUntil: '2027-03-31', coverage: STANDARD_COVERAGE } satisfies Policy,
  vehicle: { type: 'car', plate: '4821 LKM', make: 'SEAT', model: 'León', color: 'Grey', year: 2019, photo: 'vehicles/seat-leon.jpg' } satisfies Vehicle,
  contact: { name: 'María Martín', phone: '600 000 000' } satisfies Contact,
  /** Fictional. Where the post-service survey goes. */
  email: 'maria.martin@example.com',
};

export { PROVIDERS } from './providers';

export const EXAMPLE_DRAFT = {
  location: {
    address: 'A-45, km 147, towards Málaga · Antequera (Málaga)',
    reference: 'Right hard shoulder, past the service area',
    source: 'geolocation',
    coords: { lat: 37.0412, lng: -4.5873 },
  } satisfies CaseLocation,
  incident: {
    type: 'averia',
    canContinue: 'no',
    description: 'The engine warning light came on and the car stopped. It won’t start.',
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

const p = (name: string, plate: string, make: string, model: string, color: string, year: number, type: VehicleType = 'car') => ({
  vehicle: { type, plate, make, model, color, year },
  contact: { name, phone: `6${plate.slice(0, 2)} 41${plate.slice(2, 3)} ${plate.slice(0, 3)}` },
});

const SPECS: SeedSpec[] = [
  {
    minutesAgo: 6, ...p('Andrés Gil', '7310 KTB', 'Kawasaki', 'Z650', 'Black', 2021, 'motorbike'),
    location: { address: 'A-6, km 23, towards Madrid', reference: 'Right hard shoulder, past the bridge', source: 'geolocation', coords: { lat: 40.5283, lng: -3.8991 } },
    incident: { type: 'averia', canContinue: 'no', description: 'Flat rear tyre and no spare wheel.' },
    photos: ['rueda'], steps: [],
  },
  {
    minutesAgo: 14, ...p('Marta Ruiz', '1187 JRM', 'Toyota', 'Corolla', 'Blue', 2021),
    location: { address: 'Avenida de la Albufera 210, Madrid', reference: 'Opposite number 210', source: 'geolocation', coords: { lat: 40.3893, lng: -3.6287 } },
    incident: { type: 'accidente', canContinue: 'no_se', description: 'Rear-ended at traffic lights. Nobody hurt.', occupants: 3, children: 1, ownSeats: false },
    photos: [], steps: [],
  },
  {
    minutesAgo: 22, ...p('Jorge Peña', '5562 HZF', 'Volkswagen', 'Transporter', 'White', 2016, 'van'),
    location: { address: 'A-4, km 52, towards Córdoba', reference: 'Right hard shoulder, past the Aranjuez sign', source: 'geolocation', coords: { lat: 40.0487, lng: -3.6214 } },
    incident: { type: 'averia', canContinue: 'no', description: 'Smoke coming from the bonnet and a burning smell.', occupants: 4 },
    photos: ['capo'], steps: [[{ type: 'start_review' }, 'gestor', 4]],
  },
  {
    minutesAgo: 35, ...p('Elena Soto', '9034 LCN', 'Peugeot', '208', 'Red', 2020),
    location: { address: 'Calle de Bravo Murillo 300, Madrid', reference: 'Double-parked', source: 'manual' },
    incident: { type: 'otro', canContinue: 'si', description: 'I’ve locked my keys in the car.' },
    photos: [],
    steps: [
      [{ type: 'start_review' }, 'gestor', 5],
      [{ type: 'request_information', message: 'Is the car locked? Do you have a spare key at home?' }, 'gestor', 7],
    ],
  },
  {
    minutesAgo: 48, ...p('Raúl Ortega', '2245 MPD', 'Ford', 'Focus', 'Silver', 2015),
    location: { address: 'Carretera M-607, km 18', reference: 'Rest area', source: 'geolocation', coords: { lat: 40.5912, lng: -3.7118 } },
    incident: { type: 'averia', canContinue: 'no', description: 'Flat battery, it won’t start.' },
    photos: ['bateria'],
    steps: [
      [{ type: 'start_review' }, 'gestor', 3],
      [{ type: 'assign', providerId: 'PR-1', providerName: 'North Madrid Towing', etaMinutes: 40 }, 'gestor', 9],
    ],
  },
  {
    minutesAgo: 63, ...p('Nuria Campos', '6678 KWS', 'Kia', 'Ceed', 'White', 2022),
    location: { address: 'Paseo de la Castellana 95, Madrid', reference: 'Bus lane', source: 'geolocation', coords: { lat: 40.4485, lng: -3.6918 } },
    incident: { type: 'accidente', canContinue: 'no', description: 'Side collision while merging. My passenger hurt his neck; the ambulance has been and gone.', occupants: 2, emergencyCalled: true },
    photos: ['lateral', 'frontal'],
    steps: [
      [{ type: 'start_review' }, 'gestor', 4],
      [{ type: 'assign', providerId: 'PR-2', providerName: 'Central 24h Assistance' }, 'gestor', 10],
    ],
  },
  {
    minutesAgo: 81, ...p('Iván Lara', '3391 JDX', 'Dacia', 'Sandero', 'Grey', 2018),
    location: { address: 'A-3, km 12, towards Valencia', reference: '', source: 'geolocation', coords: { lat: 40.3741, lng: -3.5846 } },
    incident: { type: 'averia', canContinue: 'no', description: 'The clutch isn’t responding.' },
    photos: [],
    steps: [
      [{ type: 'start_review' }, 'gestor', 6],
      [{ type: 'assign', providerId: 'PR-3', providerName: 'South Recovery', etaMinutes: 35 }, 'gestor', 12],
      [{ type: 'mark_en_route' }, 'gestor', 20],
    ],
  },
  {
    minutesAgo: 140, ...p('Carmen Vidal', '8120 LBR', 'Honda', 'PCX 125', 'Blue', 2019, 'motorbike'),
    location: { address: 'Calle de Arturo Soria 120, Madrid', reference: 'Residents’ car park, space 14', source: 'geolocation', coords: { lat: 40.4502, lng: -3.6531 } },
    incident: { type: 'averia', canContinue: 'no', description: 'Flat tyre in the car park.' },
    photos: [],
    steps: [
      [{ type: 'start_review' }, 'gestor', 5],
      [{ type: 'request_information', message: 'What’s the height limit at the car park entrance?' }, 'gestor', 8],
      [{ type: 'answer_information', answer: '1.90 m according to the sign.' }, 'conductor', 15],
      [{ type: 'assign', providerId: 'PR-2', providerName: 'Central 24h Assistance', etaMinutes: 30 }, 'gestor', 18],
      [{ type: 'mark_en_route' }, 'gestor', 25],
      [{ type: 'mark_on_scene' }, 'gestor', 45],
      [{ type: 'complete' }, 'gestor', 70],
    ],
  },
  {
    minutesAgo: 205, ...p('Pablo Herrera', '4456 HVG', 'Ford', 'Transit Custom', 'Black', 2014, 'van'),
    location: { address: 'Carretera de Colmenar M-607, km 31', reference: '', source: 'manual' },
    incident: { type: 'otro', canContinue: 'no', description: 'I’ve run out of fuel.' },
    photos: [],
    steps: [
      [{ type: 'start_review' }, 'gestor', 3],
      [{ type: 'assign', providerId: 'PR-1', providerName: 'North Madrid Towing', etaMinutes: 45 }, 'gestor', 7],
      [{ type: 'mark_en_route' }, 'gestor', 15],
      [{ type: 'mark_on_scene' }, 'gestor', 37],
      [{ type: 'complete' }, 'gestor', 62],
    ],
  },
  {
    minutesAgo: 290, ...p('Sara Molina', '7702 MFT', 'Yamaha', 'MT-07', 'Green', 2023, 'motorbike'),
    location: { address: 'Calle de Embajadores 180, Madrid', reference: '', source: 'manual' },
    incident: { type: 'accidente', canContinue: 'si', description: 'Scraped a pillar in the car park. Only minor damage.' },
    photos: [],
    steps: [
      [{ type: 'start_review' }, 'gestor', 10],
      [{ type: 'assign', providerId: 'PR-2', providerName: 'Central 24h Assistance', etaMinutes: 50 }, 'gestor', 16],
      [{ type: 'mark_en_route' }, 'gestor', 22],
      [{ type: 'mark_on_scene' }, 'gestor', 55],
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
        insurer: 'Solana Mutual', number: `MS-2024-${spec.vehicle.plate.slice(0, 4)}`, holder: spec.contact.name,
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
    // The agent opened the case a minute after each answer (two blue ticks on the driver's side).
    c = { ...c, clarifications: c.clarifications.map((q) => (q.answeredAt ? { ...q, answerSeenAt: new Date(Date.parse(q.answeredAt) + 60_000).toISOString() } : q)) };
    return c;
  });
}
