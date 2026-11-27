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
    vehicle: { plate: '5306 LHR', make: 'Toyota', model: 'Yaris', color: 'White', year: 2022 },
    contact: { name: 'Daniel Prieto', phone: '653 410 776' },
    location: { address: 'M-40, km 12, towards A Coruña', reference: 'Right hard shoulder, by the exit 12 sign', source: 'manual' as const },
    incident: { type: 'averia' as const, canContinue: 'no' as const, description: 'The temperature light came on and there was smoke. I’ve stopped on the hard shoulder.', occupants: 4, children: 2, ownSeats: false },
  },
  {
    vehicle: { plate: '2719 KZD', make: 'Volkswagen', model: 'Polo', color: 'Blue', year: 2018 },
    contact: { name: 'Alba Serrano', phone: '617 288 403' },
    location: { address: 'Calle de Serrano 41, Madrid', reference: 'Opposite the pharmacy', source: 'manual' as const },
    incident: { type: 'accidente' as const, canContinue: 'no_se' as const, description: 'Hit from behind at a zebra crossing. We’re fine, the boot won’t close.' },
  },
  {
    vehicle: { plate: '8842 LBN', make: 'Renault', model: 'Captur', color: 'Grey', year: 2021 },
    contact: { name: 'Hugo Benítez', phone: '690 125 348' },
    location: { address: 'A-2, km 30, towards Guadalajara', reference: 'Past the service area', source: 'manual' as const },
    incident: { type: 'averia' as const, canContinue: 'no' as const, description: 'Front tyre blown out. No spare wheel.' },
  },
];
let incomingIdx = 0;

/** A new request arrives in the console, as if another driver had just sent it. */
export function incomingRequest(): Promise<Case> {
  const spec = INCOMING[incomingIdx++ % INCOMING.length];
  const draft = newDraft('BORRADOR', uid(), new Date(), {
    ...spec,
    policy: { insurer: 'Solana Mutual', number: `MS-2024-${spec.vehicle.plate.slice(0, 4)}`, holder: spec.contact.name, validUntil: '2027-05-31', coverage: STANDARD_COVERAGE },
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
      { type: 'request_information' as const, message: 'Are you on the hard shoulder or in a traffic lane?' },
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
      { type: 'assign' as const, providerId: 'PR-3', providerName: 'South Recovery', etaMinutes: 30, taxi: true },
      { type: 'mark_en_route' as const },
    ]) {
      const r = await repo.apply(c.id, action, 'gestor');
      if (r.ok) c = r.value;
    }
    const r = await repo.addUpdate(c.id, 'I’ve moved: it was dangerous, we’re at exit 148 by the petrol station.');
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
      { type: 'assign', providerId: 'PR-2', providerName: 'Central 24h Assistance', etaMinutes: 25, taxi: true },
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

/** The tow left 8 minutes ago and arrives in about 2: on the map it is seen covering the last stretch. */
export function towAlmostThere(): Promise<Case> {
  return quietly(async () => {
    const c = await mariasCase(20, [
      { type: 'start_review' },
      { type: 'assign', providerId: 'PR-3', providerName: 'South Recovery', etaMinutes: 10, taxi: true },
      { type: 'mark_en_route' },
    ]);
    const ago = (m: number) => new Date(Date.now() - m * 60_000).toISOString();
    const shift: Record<string, string> = { assigned: ago(10), en_route: ago(8) };
    const soon: Case = {
      ...c,
      assignment: { ...c.assignment!, assignedAt: ago(10), eta: new Date(Date.now() + 2 * 60_000).toISOString() },
      timeline: c.timeline.map((e) => (e.to && shift[e.to] ? { ...e, at: shift[e.to] } : e)),
    };
    repo.importCase(soon);
    return soon;
  });
}

/** The tow is on its way but the provider gave no arrival time. */
export function towWithoutEta(): Promise<Case> {
  return quietly(async () => mariasCase(15, [
    { type: 'start_review' },
    { type: 'assign', providerId: 'PR-1', providerName: 'North Madrid Towing', etaMinutes: null, taxi: true },
    { type: 'mark_en_route' },
  ]));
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
      { type: 'assign', providerId: 'PR-1', providerName: 'North Madrid Towing', etaMinutes: 20, taxi: true },
    ]);
    const r = await repo.apply(c.id, { type: 'withdraw', reason: 'The car starts now' }, 'conductor');
    return r.ok ? r.value : c;
  });
}
