import { EXAMPLE_DRAFT, newDraft, STANDARD_COVERAGE } from '../domain/seed';
import type { Case, CaseAction } from '../domain/types';
import { repo } from './cases';
import { demoStore } from './demo';
import { driverStore, uid } from './driver';

/**
 * Presentation scenarios. They go through the same repository and state
 * machine as the product, so what they create is indistinguishable from
 * real use. Armed failures and latency are paused while they run.
 */
async function quietly<T>(fn: () => Promise<T>): Promise<T> {
  const saved = demoStore.get();
  demoStore.set({ latencyMs: 0, failNextSubmit: false, offline: false });
  try {
    return await fn();
  } finally {
    demoStore.set({ latencyMs: saved.latencyMs, failNextSubmit: saved.failNextSubmit, offline: saved.offline });
  }
}

const INCOMING = [
  {
    vehicle: { plate: '5306 LHR', make: 'Toyota', model: 'Yaris', color: 'Blanco', year: 2022 },
    contact: { name: 'Daniel Prieto', phone: '653 410 776' },
    location: { address: 'M-40, km 12, sentido A Coruña', reference: 'Arcén derecho, junto al cartel de salida 12', source: 'manual' as const },
    incident: { type: 'averia' as const, canContinue: 'no' as const, description: 'Se ha encendido el testigo de temperatura y ha salido humo. He parado en el arcén.', occupants: 4, children: 2, ownSeats: false },
  },
  {
    vehicle: { plate: '2719 KZD', make: 'Volkswagen', model: 'Polo', color: 'Azul', year: 2018 },
    contact: { name: 'Alba Serrano', phone: '617 288 403' },
    location: { address: 'Calle de Serrano 41, Madrid', reference: 'Frente a la farmacia', source: 'manual' as const },
    incident: { type: 'accidente' as const, canContinue: 'no_se' as const, description: 'Golpe por detrás en un paso de peatones. Estamos bien, el maletero no cierra.' },
  },
  {
    vehicle: { plate: '8842 LBN', make: 'Renault', model: 'Captur', color: 'Gris', year: 2021 },
    contact: { name: 'Hugo Benítez', phone: '690 125 348' },
    location: { address: 'A-2, km 30, sentido Guadalajara', reference: 'Pasada el área de servicio', source: 'manual' as const },
    incident: { type: 'averia' as const, canContinue: 'no' as const, description: 'Rueda delantera reventada. No tengo rueda de repuesto.' },
  },
];
let incomingIdx = 0;

/** A new request arrives in the console, as if another driver had just sent it. */
export function incomingRequest(): Promise<Case> {
  const spec = INCOMING[incomingIdx++ % INCOMING.length];
  const draft = newDraft('BORRADOR', uid(), new Date(), {
    ...spec,
    policy: { insurer: 'Mutua Solana', number: `MS-2024-${spec.vehicle.plate.slice(0, 4)}`, holder: spec.contact.name, validUntil: '2027-05-31', coverage: STANDARD_COVERAGE },
  });
  return quietly(() => repo.submit(draft));
}

/** María has already sent her request and the manager is waiting for one more detail. */
export function incidentInProgress(): Promise<Case> {
  return quietly(async () => {
    const draft = newDraft('BORRADOR', uid(), new Date(Date.now() - 6 * 60_000), {
      location: { ...EXAMPLE_DRAFT.location },
      incident: { ...EXAMPLE_DRAFT.incident },
    });
    let c = await repo.submit(draft);
    for (const action of [
      { type: 'start_review' as const },
      { type: 'request_information' as const, message: '¿Estás en el arcén o dentro de un carril de circulación?' },
    ]) {
      const r = await repo.apply(c.id, action, 'gestor');
      if (r.ok) c = r.value;
    }
    driverStore.set((s) => ({ myCaseIds: s.myCaseIds.includes(c.id) ? s.myCaseIds : [c.id, ...s.myCaseIds] }));
    return c;
  });
}

/** María's request, filled in and ready to send, with no photos. */
export function requestWithoutPhotos() {
  driverStore.set((s) => ({
    draft: { ...s.draft, location: { ...EXAMPLE_DRAFT.location }, incident: { ...EXAMPLE_DRAFT.incident }, photos: [] },
    safetyChecked: true,
  }));
}


/** María's tow is on its way and she sends an urgent notice: she had to move. */
export function urgentNotice(): Promise<Case> {
  return quietly(async () => {
    const draft = newDraft('BORRADOR', uid(), new Date(Date.now() - 25 * 60_000), {
      location: { ...EXAMPLE_DRAFT.location },
      incident: { ...EXAMPLE_DRAFT.incident },
    });
    let c = await repo.submit(draft);
    for (const action of [
      { type: 'start_review' as const },
      { type: 'assign' as const, providerId: 'PR-3', providerName: 'Remolques del Sur', etaMinutes: 30, taxi: true },
      { type: 'mark_en_route' as const },
    ]) {
      const r = await repo.apply(c.id, action, 'gestor');
      if (r.ok) c = r.value;
    }
    const r = await repo.addUpdate(c.id, 'Me he movido de sitio: era peligroso y estamos en la salida 148, junto a la gasolinera.');
    if (r.ok) c = r.value;
    driverStore.set((s) => ({ myCaseIds: s.myCaseIds.includes(c.id) ? s.myCaseIds : [c.id, ...s.myCaseIds] }));
    return c;
  });
}

/** María's request already moving through the console, ready for a scenario to bend it. */
async function mariasCase(minutesAgo: number, actions: CaseAction[]): Promise<Case> {
  const draft = newDraft('BORRADOR', uid(), new Date(Date.now() - minutesAgo * 60_000), {
    location: { ...EXAMPLE_DRAFT.location },
    incident: { ...EXAMPLE_DRAFT.incident },
  });
  let c = await repo.submit(draft);
  for (const action of actions) {
    const r = await repo.apply(c.id, action, 'gestor');
    if (r.ok) c = r.value;
  }
  driverStore.set((s) => ({ myCaseIds: s.myCaseIds.includes(c.id) ? s.myCaseIds : [c.id, ...s.myCaseIds] }));
  return c;
}

/** The tow left 30 minutes ago, was due 6 minutes ago and hasn't arrived. */
export function towRunningLate(): Promise<Case> {
  return quietly(async () => {
    const c = await mariasCase(40, [
      { type: 'start_review' },
      { type: 'assign', providerId: 'PR-2', providerName: 'Asistencia Centro 24 h', etaMinutes: 25, taxi: true },
      { type: 'mark_en_route' },
    ]);
    const ago = (m: number) => new Date(Date.now() - m * 60_000).toISOString();
    const shift: Record<string, string> = { assigned: ago(32), en_route: ago(30) };
    const late: Case = {
      ...c,
      assignment: { ...c.assignment!, assignedAt: ago(32), eta: ago(6) },
      timeline: c.timeline.map((e) => (e.to && shift[e.to] ? { ...e, at: shift[e.to] } : e)),
    };
    repo.importCase(late);
    return late;
  });
}

/** No provider can take it: the manager has said so and keeps looking. */
export function noProviderAvailable(): Promise<Case> {
  return quietly(async () => {
    const c = await mariasCase(8, [{ type: 'start_review' }]);
    const r = await repo.markSearching(c.id, '');
    return r.ok ? r.value : c;
  });
}

/** María's tow is assigned, then she says she no longer needs it. */
export function driverWithdraws(): Promise<Case> {
  return quietly(async () => {
    const c = await mariasCase(12, [
      { type: 'start_review' },
      { type: 'assign', providerId: 'PR-1', providerName: 'Grúas Norte Madrid', etaMinutes: 20, taxi: true },
    ]);
    const r = await repo.apply(c.id, { type: 'withdraw', reason: 'El coche ya arranca' }, 'conductor');
    return r.ok ? r.value : c;
  });
}
