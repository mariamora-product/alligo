import { describe, expect, it } from 'vitest';
import { applyAction, availableActions, canApply, canEditPhotos, TRANSITIONS } from './machine';
import { EXAMPLE_DRAFT, generateSeed, newDraft } from './seed';
import type { Case, CaseAction, CaseStatus, Role } from './types';

const T0 = new Date('2026-11-03T10:00:00Z');
const later = (min: number) => new Date(T0.getTime() + min * 60_000);

function draft(over: Partial<Case> = {}): Case {
  return newDraft('AG-9001', 'key-1', T0, { location: EXAMPLE_DRAFT.location, incident: EXAMPLE_DRAFT.incident, ...over });
}

function run(c: Case, steps: Array<[CaseAction, Role]>): Case {
  return steps.reduce((acc, [a, r], i) => {
    const res = applyAction(acc, a, r, later(i + 1));
    if (!res.ok) throw new Error(res.error);
    return res.value;
  }, c);
}

const assign: CaseAction = { type: 'assign', providerId: 'PR-1', providerName: 'North Madrid Towing', etaMinutes: 30 };

describe('state machine', () => {
  it('runs the acceptance path: submit → review → clarification → answer → assign → en route → arrived → completed', () => {
    const c = run(draft(), [
      [{ type: 'submit' }, 'conductor'],
      [{ type: 'start_review' }, 'gestor'],
      [{ type: 'request_information', message: 'Are there more people in the car?' }, 'gestor'],
      [{ type: 'answer_information', answer: 'No, voy sola.' }, 'conductor'],
      [assign, 'gestor'],
      [{ type: 'mark_en_route' }, 'gestor'],
      [{ type: 'mark_on_scene' }, 'gestor'],
      [{ type: 'complete' }, 'gestor'],
    ]);
    expect(c.status).toBe('completed');
    expect(c.clarifications).toHaveLength(1);
    expect(c.clarifications[0].answer).toBe('No, voy sola.');
    expect(c.assignment?.providerName).toBe('North Madrid Towing');
    // Every change is logged with the role that made it, in order.
    expect(c.timeline.map((e) => [e.role, e.to])).toEqual([
      ['conductor', 'submitted'], ['gestor', 'reviewing'], ['gestor', 'needs_information'],
      ['conductor', 'reviewing'], ['gestor', 'assigned'], ['gestor', 'en_route'], ['gestor', 'on_scene'], ['gestor', 'completed'],
    ]);
    expect(new Set(c.timeline.map((e) => e.at)).size).toBe(c.timeline.length);
  });

  it('cannot complete a draft or skip states', () => {
    const d = draft();
    expect(canApply(d, 'complete', 'gestor')).toBe(false);
    const r = applyAction(d, { type: 'complete' }, 'gestor', T0);
    expect(r.ok).toBe(false);
    const submitted = run(d, [[{ type: 'submit' }, 'conductor']]);
    expect(applyAction(submitted, assign, 'gestor', T0).ok).toBe(false); // must review first
    expect(applyAction(submitted, { type: 'mark_en_route' }, 'gestor', T0).ok).toBe(false);
  });

  it('a draft never reaches the console as «submitted» without the driver sending it', () => {
    const d = draft();
    expect(d.status).toBe('draft');
    expect(availableActions(d, 'gestor')).toEqual([]);
  });

  it('rejects actions from the wrong role', () => {
    const submitted = run(draft(), [[{ type: 'submit' }, 'conductor']]);
    expect(applyAction(submitted, { type: 'start_review' }, 'conductor', T0).ok).toBe(false);
    expect(applyAction(draft(), { type: 'submit' }, 'gestor', T0).ok).toBe(false);
  });

  it('assigns a provider only once (double click does not dispatch twice)', () => {
    const reviewing = run(draft(), [[{ type: 'submit' }, 'conductor'], [{ type: 'start_review' }, 'gestor']]);
    const first = applyAction(reviewing, assign, 'gestor', later(5));
    expect(first.ok).toBe(true);
    if (!first.ok) return;
    const second = applyAction(first.value, { ...assign, providerId: 'PR-2', providerName: 'Otro' }, 'gestor', later(6));
    expect(second.ok).toBe(false);
    expect(first.value.timeline.filter((e) => e.kind === 'assigned')).toHaveLength(1);
  });

  it('allows assigning without an ETA and validates the ETA range', () => {
    const reviewing = run(draft(), [[{ type: 'submit' }, 'conductor'], [{ type: 'start_review' }, 'gestor']]);
    const noEta = applyAction(reviewing, { ...assign, etaMinutes: null }, 'gestor', later(3));
    expect(noEta.ok && noEta.value.assignment?.eta).toBeUndefined();
    expect(applyAction(reviewing, { ...assign, etaMinutes: 1 }, 'gestor', later(3)).ok).toBe(false);
    const withEta = applyAction(reviewing, assign, 'gestor', later(3));
    expect(withEta.ok && withEta.value.assignment?.eta).toBe(later(33).toISOString());
  });

  it('assigning help does not require photos', () => {
    const c = run(draft({ photos: [] }), [[{ type: 'submit' }, 'conductor'], [{ type: 'start_review' }, 'gestor'], [assign, 'gestor']]);
    expect(c.status).toBe('assigned');
    expect(c.photos).toHaveLength(0);
  });

  it('requires a concrete clarification message and an answer', () => {
    const reviewing = run(draft(), [[{ type: 'submit' }, 'conductor'], [{ type: 'start_review' }, 'gestor']]);
    expect(applyAction(reviewing, { type: 'request_information', message: '  ' }, 'gestor', T0).ok).toBe(false);
    const asked = run(reviewing, [[{ type: 'request_information', message: 'Which direction were you driving?' }, 'gestor']]);
    expect(applyAction(asked, { type: 'answer_information', answer: '' }, 'conductor', T0).ok).toBe(false);
  });

  it('cannot submit an incomplete draft', () => {
    const empty = newDraft('AG-1', 'k', T0);
    const r = applyAction(empty, { type: 'submit' }, 'conductor', T0);
    expect(r.ok).toBe(false);
  });

  it('photos can be edited until the case is completed', () => {
    expect(canEditPhotos(draft())).toBe(true);
    expect(canEditPhotos({ ...draft(), status: 'completed' })).toBe(false);
  });

  it('every transition target is reachable and completed is final', () => {
    const targets = new Set(Object.values(TRANSITIONS).map((t) => t.to));
    const all: CaseStatus[] = ['submitted', 'reviewing', 'needs_information', 'assigned', 'en_route', 'on_scene', 'completed'];
    all.forEach((s) => expect(targets.has(s)).toBe(true));
    expect(Object.values(TRANSITIONS).some((t) => t.from.includes('completed'))).toBe(false);
  });
});

describe('seed', () => {
  it('has 8–12 fictional, valid cases with no drafts', () => {
    const seed = generateSeed(T0.getTime());
    expect(seed.length).toBeGreaterThanOrEqual(8);
    expect(seed.length).toBeLessThanOrEqual(12);
    expect(seed.every((c) => c.status !== 'draft')).toBe(true);
    expect(seed.every((c) => c.policy.insurer === 'Solana Mutual' && /^\d{4} [A-Z]{3}$/.test(c.vehicle.plate))).toBe(true);
    expect(new Set(seed.map((c) => c.id)).size).toBe(seed.length);
    // A spread of states, so the inbox shows real decisions.
    expect(new Set(seed.map((c) => c.status)).size).toBeGreaterThanOrEqual(5);
  });
});

describe('service targets', () => {
  it('gives the next step a deadline from when the current status started, and none while waiting on the driver', async () => {
    const { nextStepDeadline, isOverdue } = await import('./sla');
    const submitted = run(draft(), [[{ type: 'submit' }, 'conductor']]);
    const d = nextStepDeadline(submitted)!;
    expect(d.step).toBe('reviewing');
    expect(d.dueAt).toBe(Date.parse(submitted.submittedAt!) + 5 * 60_000);
    expect(isOverdue(submitted, d.dueAt - 1)).toBe(false);
    expect(isOverdue(submitted, d.dueAt + 1)).toBe(true);
    const asked = run(submitted, [[{ type: 'start_review' }, 'gestor'], [{ type: 'request_information', message: 'Which direction are you going?' }, 'gestor']]);
    expect(nextStepDeadline(asked)).toBeNull();
  });
});

describe('tow tracking', () => {
  it('counts down to the ETA and moves the truck from its base to the driver', async () => {
    const { towStatus, distanceKm } = await import('./tow');
    const enRoute = run(draft(), [
      [{ type: 'submit' }, 'conductor'],
      [{ type: 'start_review' }, 'gestor'],
      [{ type: 'assign', providerId: 'PR-1', providerName: 'North Madrid Towing', etaMinutes: 30 }, 'gestor'],
      [{ type: 'mark_en_route' }, 'gestor'],
    ]);
    const left = Date.parse(enRoute.timeline.find((e) => e.to === 'en_route')!.at);
    const eta = Date.parse(enRoute.assignment!.eta!);
    const half = towStatus(enRoute, left + (eta - left) / 2);
    expect(half.phase).toBe('en_route');
    expect(half.progress).toBeCloseTo(0.5, 2);
    expect(half.minutesLeft).toBe(Math.ceil((eta - left) / 2 / 60_000));
    // Halfway along the road (which bends), so half of the road's length is left.
    const roadKm = half.route!.slice(1).reduce((s, p, i) => s + distanceKm(half.route![i], p), 0);
    expect(half.kmLeft!).toBeCloseTo(roadKm / 2, 1);
    expect(roadKm).toBeGreaterThan(distanceKm(half.start!, half.driver!));
    expect(towStatus(enRoute, eta + 1000).phase).toBe('arriving');
  });
});

describe('occupants', () => {
  it('suggests a taxi with children or more people than the tow cab carries', async () => {
    const { taxiSuggested } = await import('./occupants');
    const inc = (o: Partial<Case['incident']>) => ({ incident: { type: 'averia' as const, canContinue: 'no' as const, description: 'x', ...o } });
    expect(taxiSuggested(inc({})).suggested).toBe(false);
    expect(taxiSuggested(inc({ occupants: 2 })).suggested).toBe(false);
    expect(taxiSuggested(inc({ occupants: 3 })).suggested).toBe(true);
    expect(taxiSuggested(inc({ occupants: 2, children: 1 })).suggested).toBe(true);
    expect(taxiSuggested(inc({ occupants: 2, children: 1 })).reason).toMatch(/1 child seat/);
  });

  it('describes the taxi by the child seats it has to bring', async () => {
    const { taxiLabel, seatsNeeded } = await import('./occupants');
    const inc = (o: Partial<Case['incident']>) => ({ incident: { type: 'averia' as const, canContinue: 'no' as const, description: 'x', ...o } });
    expect(taxiLabel(inc({ occupants: 4 }))).toBe('Taxi');
    expect(taxiLabel(inc({ occupants: 4, children: 2 }))).toBe('Taxi with 2 child seats');
    expect(taxiLabel(inc({ occupants: 4, children: 2, ownSeats: true }))).toBe('Taxi (they bring their own seats)');
    expect(seatsNeeded(inc({ children: 2, ownSeats: true }))).toBe(0);
  });

  it('records the taxi in the assignment and the timeline', () => {
    const c = run(draft(), [
      [{ type: 'submit' }, 'conductor'],
      [{ type: 'start_review' }, 'gestor'],
      [{ type: 'assign', providerId: 'PR-1', providerName: 'North Madrid Towing', taxi: true }, 'gestor'],
    ]);
    expect(c.assignment?.taxi).toBe(true);
    expect(c.timeline.at(-1)?.text).toMatch(/taxi/);
  });
});

describe('driver updates after sending', () => {
  it('reach the manager without changing the status, and are urgent once the tow is on its way', async () => {
    const { addDriverUpdate, markUpdateSeen, unseenUpdates } = await import('./updates');
    const sent = run(draft(), [[{ type: 'submit' }, 'conductor']]);
    const r = addDriverUpdate(sent, 'I’ve moved: I’m at exit 12', T0);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.value.status).toBe('submitted');
    expect(r.value.updates?.[0].urgent).toBe(false);
    expect(unseenUpdates(r.value)).toHaveLength(1);
    const seen = markUpdateSeen(r.value, r.value.updates![0].id, T0);
    expect(seen.ok && unseenUpdates(seen.value)).toHaveLength(0);

    const onTheWay = { ...sent, status: 'en_route' as const };
    const u = addDriverUpdate(onTheWay, 'The car starts now', T0);
    expect(u.ok && u.value.updates?.[0].urgent).toBe(true);
    expect(addDriverUpdate({ ...sent, status: 'completed' }, 'algo', T0).ok).toBe(false);
    expect(addDriverUpdate(sent, ' ', T0).ok).toBe(false);
  });
});

describe('most urgent first', () => {
  it('puts urgent notices first, then overdue and nearest deadlines, then cases waiting on the driver, then closed ones', async () => {
    const { byUrgency } = await import('./priority');
    const { addDriverUpdate } = await import('./updates');
    const at = (m: number) => new Date(T0.getTime() + m * 60_000);
    const sentAt = (m: number) => {
      const c = draft();
      const r = applyAction(c, { type: 'submit' }, 'conductor', at(m));
      if (!r.ok) throw new Error(r.error);
      return r.value;
    };
    const oldNew = sentAt(0);          // received at 0: review due at 5
    const freshNew = sentAt(20);       // received at 20: review due at 25
    const waiting = { ...sentAt(-30), status: 'needs_information' as const };
    const closed = { ...sentAt(-60), status: 'completed' as const };
    const enRoute = { ...sentAt(-90), status: 'en_route' as const };
    const urgent = addDriverUpdate(enRoute, 'I’ve moved', at(30));
    if (!urgent.ok) throw new Error(urgent.error);
    const sorted = [closed, waiting, freshNew, urgent.value, oldNew].sort(byUrgency);
    expect(sorted.map((c) => c.status)).toEqual(['en_route', 'submitted', 'submitted', 'needs_information', 'completed']);
    expect(sorted[1]).toBe(oldNew);
  });

  it('ranks by gravity first: someone hurt, then accidents, children or motorbikes, then the rest; red alerts before overdue', async () => {
    const { byUrgency, gravity } = await import('./priority');
    const at = (m: number) => new Date(T0.getTime() + m * 60_000);
    const sent = (m: number, patch: Partial<Case['incident']> = {}, vehicle?: Partial<Case['vehicle']>) => {
      const c = draft();
      const d = { ...c, incident: { ...c.incident, children: 0, ...patch }, vehicle: { ...c.vehicle, type: 'car' as const, ...vehicle } };
      const r = applyAction(d, { type: 'submit' }, 'conductor', at(m));
      if (!r.ok) throw new Error(r.error);
      return r.value;
    };
    const breakdownOld = sent(-60, { type: 'averia' });                      // very overdue
    const accident = sent(0, { type: 'accidente' });
    const motorbike = sent(1, { type: 'averia' }, { type: 'motorbike' });
    const hurt = sent(10, { type: 'accidente', emergencyCalled: true });     // newest, still first
    expect([gravity(hurt), gravity(accident), gravity(motorbike), gravity(breakdownOld)]).toEqual([0, 1, 1, 2]);
    const now = at(15).getTime();
    const sorted = [breakdownOld, motorbike, accident, hurt].sort((a, b) => byUrgency(a, b, now));
    expect(sorted).toEqual([hurt, accident, motorbike, breakdownOld]);

    // Same gravity: a late tow (red) goes before a step overdue for longer (ochre).
    const overdue = sent(-120, { type: 'averia' });
    const lateTow = { ...sent(-30, { type: 'averia' }), status: 'en_route' as const,
      assignment: { providerId: 'PR-1', providerName: 'North Madrid Towing', assignedAt: at(-25).toISOString(), eta: at(-5).toISOString() } } as Case;
    expect([overdue, lateTow].sort((a, b) => byUrgency(a, b, now))[0]).toBe(lateTow);
  });
});

describe('manager corrections', () => {
  it('apply only real changes, drop stale coordinates and keep the status', async () => {
    const { correctCase } = await import('./updates');
    const sent = run(draft({ location: { address: 'A-6 km 23', reference: '', source: 'geolocation', coords: { lat: 40, lng: -3 } } }), [[{ type: 'submit' }, 'conductor']]);
    const r = correctCase(sent, { address: 'A-6 km 24, salida 24', occupants: 5, children: 2 }, T0);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.value.case.status).toBe('submitted');
    expect(r.value.case.location.coords).toBeUndefined();
    expect(r.value.case.incident.occupants).toBe(5);
    expect(r.value.summary).toBe('Location and people updated');
    expect(correctCase(sent, { address: 'A-6 km 23' }, T0).ok).toBe(false);
  });
});

describe('rating', () => {
  it('is allowed once, only after completion', async () => {
    const { rateCase } = await import('./rating');
    const sent = run(draft(), [[{ type: 'submit' }, 'conductor']]);
    expect(rateCase(sent, 5, '', T0).ok).toBe(false);
    const done = { ...sent, status: 'completed' as const };
    const r = rateCase(done, 4, 'Quick and friendly', T0);
    expect(r.ok && r.value.rating?.score).toBe(4);
    if (r.ok) expect(rateCase(r.value, 5, '', T0).ok).toBe(false);
    expect(rateCase(done, 7, '', T0).ok).toBe(false);
  });
});

describe('when things go wrong', () => {
  it('either side can cancel an open request, with a reason; a closed one stays closed', () => {
    const sent = run(draft(), [[{ type: 'submit' }, 'conductor']]);
    const w = applyAction(sent, { type: 'withdraw', reason: 'The car starts now' }, 'conductor', T0);
    expect(w.ok && w.value.status).toBe('cancelled');
    expect(w.ok && w.value.cancellation?.by).toBe('conductor');
    expect(applyAction(sent, { type: 'cancel', reason: ' ' }, 'gestor', T0).ok).toBe(false);
    expect(applyAction(sent, { type: 'withdraw', reason: 'x y' }, 'gestor', T0).ok).toBe(false);
    if (w.ok) expect(applyAction(w.value, { type: 'cancel', reason: 'Duplicada' }, 'gestor', T0).ok).toBe(false);
  });

  it('the driver can’t call off help that has already arrived; the agent still can', () => {
    const here = run(draft(), [[{ type: 'submit' }, 'conductor'], [{ type: 'start_review' }, 'gestor'], [assign, 'gestor'],
      [{ type: 'mark_en_route' }, 'gestor'], [{ type: 'mark_on_scene' }, 'gestor']]);
    expect(applyAction(here, { type: 'withdraw', reason: 'The car starts now' }, 'conductor', T0).ok).toBe(false);
    expect(applyAction(here, { type: 'cancel', reason: 'Duplicate request' }, 'gestor', T0).ok).toBe(true);
  });

  it('records the reason code and the status it was cancelled from', () => {
    const sent = run(draft(), [[{ type: 'submit' }, 'conductor']]);
    const w = applyAction(sent, { type: 'withdraw', reason: 'It’s taking too long', code: 'too_long' }, 'conductor', T0);
    expect(w.ok && w.value.cancellation?.code).toBe('too_long');
    expect(w.ok && w.value.cancellation?.fromStatus).toBe('submitted');
  });

  it('an agent cancelling with one of the driver’s reasons is recorded as done at her request', () => {
    const sent = run(draft(), [[{ type: 'submit' }, 'conductor']]);
    const asked = applyAction(sent, { type: 'cancel', reason: 'The car works again', code: 'works_again' }, 'gestor', T0);
    expect(asked.ok && asked.value.cancellation?.onBehalf).toBe(true);
    expect(asked.ok && asked.value.timeline.at(-1)?.text).toMatch(/at .+’s request/);
    const insurer = applyAction(sent, { type: 'cancel', reason: 'Not covered by the policy', code: 'not_covered' }, 'gestor', T0);
    expect(insurer.ok && insurer.value.cancellation?.onBehalf).toBeUndefined();
  });

  it('a cancelled request can be reopened by either side for 10 minutes, then it stays closed', () => {
    const sent = run(draft(), [[{ type: 'submit' }, 'conductor']]);
    const w = applyAction(sent, { type: 'withdraw', reason: 'I sent it by mistake', code: 'by_mistake' }, 'conductor', T0);
    if (!w.ok) throw new Error(w.error);
    // Never reviewed: it goes back to the queue as new.
    const back = applyAction(w.value, { type: 'reopen' }, 'conductor', later(5));
    expect(back.ok && back.value.status).toBe('submitted');
    expect(back.ok && back.value.cancellation).toBeUndefined();
    expect(applyAction(w.value, { type: 'reopen' }, 'gestor', later(9)).ok).toBe(true);
    expect(applyAction(w.value, { type: 'reopen' }, 'conductor', later(11)).ok).toBe(false);
  });

  it('reopening after a tow was assigned returns to review and asks to assign again', () => {
    const assigned = run(draft(), [[{ type: 'submit' }, 'conductor'], [{ type: 'start_review' }, 'gestor'], [assign, 'gestor']]);
    const at = later(10);
    const x = applyAction(assigned, { type: 'cancel', reason: 'Sent by mistake', code: 'by_mistake' }, 'gestor', at);
    if (!x.ok) throw new Error(x.error);
    const back = applyAction(x.value, { type: 'reopen' }, 'gestor', new Date(at.getTime() + 2 * 60_000));
    expect(back.ok && back.value.status).toBe('reviewing');
    expect(back.ok && back.value.assignment).toBeUndefined();
    expect(back.ok && back.value.timeline.at(-1)?.text).toMatch(/assign a provider again/);
  });

  it('a late tow is flagged after a short grace and a new arrival time marks it as delayed', async () => {
    const { isTowLate } = await import('./sla');
    const { reviseEta } = await import('./updates');
    const enRoute = run(draft(), [
      [{ type: 'submit' }, 'conductor'], [{ type: 'start_review' }, 'gestor'],
      [{ type: 'assign', providerId: 'PR-1', providerName: 'North Madrid Towing', etaMinutes: 20 }, 'gestor'],
      [{ type: 'mark_en_route' }, 'gestor'],
    ]);
    const eta = Date.parse(enRoute.assignment!.eta!);
    expect(isTowLate(enRoute, eta + 60_000)).toBe(false);
    expect(isTowLate(enRoute, eta + 5 * 60_000)).toBe(true);
    const r = reviseEta(enRoute, 15, new Date(eta + 5 * 60_000));
    expect(r.ok && r.value.assignment?.delayed).toBe(true);
    expect(r.ok && r.value.status).toBe('en_route');
  });

  it('«still looking» keeps the case in review and assigning clears it', async () => {
    const { markSearching } = await import('./updates');
    const reviewing = run(draft(), [[{ type: 'submit' }, 'conductor'], [{ type: 'start_review' }, 'gestor']]);
    const s = markSearching(reviewing, '', T0);
    expect(s.ok && s.value.searching).toBeTruthy();
    if (!s.ok) return;
    const a = applyAction(s.value, { type: 'assign', providerId: 'PR-1', providerName: 'North Madrid Towing' }, 'gestor', T0);
    expect(a.ok && a.value.searching).toBeUndefined();
  });
});
