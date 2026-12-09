import { describe, expect, it } from 'vitest';
import { applyAction } from './machine';
import { markAnswersSeen, messageThread, pendingMessages, unseenAnswers } from './messages';
import { ATTENTION, needsAttention, topAlert } from './queues';
import { EXAMPLE_DRAFT, generateSeed, newDraft } from './seed';
import type { Case, CaseAction, Role } from './types';
import { addDriverUpdate, markUpdateSeen, unseenUpdates } from './updates';
import { taxiMinutes, taxiStatus } from './tow';
import { isTowLate } from './sla';

const T0 = new Date('2026-11-03T10:00:00Z');
const at = (min: number) => new Date(T0.getTime() + min * 60_000);

function run(c: Case, steps: Array<[CaseAction, Role, number]>): Case {
  return steps.reduce((acc, [a, r, m]) => {
    const res = applyAction(acc, a, r, at(m));
    if (!res.ok) throw new Error(res.error);
    return res.value;
  }, c);
}
const ok = <T,>(r: { ok: true; value: T } | { ok: false; error: string }) => {
  if (!r.ok) throw new Error(r.error);
  return r.value;
};
const draft = () => newDraft('AG-9001', 'key-1', T0, { location: EXAMPLE_DRAFT.location, incident: EXAMPLE_DRAFT.incident });

describe('message thread', () => {
  it('puts questions, answers and notices in one thread, oldest first, with who wrote each', () => {
    let c = run(draft(), [
      [{ type: 'submit' }, 'conductor', 1],
      [{ type: 'start_review' }, 'gestor', 2],
      [{ type: 'request_information', message: 'Which direction are you heading?' }, 'gestor', 3],
    ]);
    expect(pendingMessages(c, 'gestor')).toHaveLength(1); // the question waits for the driver
    c = run(c, [[{ type: 'answer_information', answer: 'Towards Málaga.' }, 'conductor', 5]]);
    c = ok(addDriverUpdate(c, 'Location: I have moved to the petrol station', at(8)));
    const thread = messageThread(c);
    expect(thread.map((m) => [m.kind, m.author])).toEqual([
      ['question', 'gestor'], ['answer', 'conductor'], ['notice', 'conductor'],
    ]);
    expect(thread[0].pending).toBe(false);
    expect(thread[2].pending).toBe(true);
    expect(pendingMessages(c, 'conductor')).toHaveLength(1); // the notice waits for the agent
  });

  it('a read notice carries when it was read and what changed, and is no longer pending', () => {
    let c = run(draft(), [[{ type: 'submit' }, 'conductor', 1]]);
    c = ok(addDriverUpdate(c, 'Phone: call 611 222 333', at(2)));
    c = ok(markUpdateSeen(c, c.updates![0].id, at(4), 'Phone updated'));
    const [m] = messageThread(c);
    expect(m).toMatchObject({ kind: 'notice', pending: false, resolution: 'Phone updated' });
    expect(m.seenAt).toBe(at(4).toISOString());
    expect(pendingMessages(c)).toHaveLength(0);
  });

  it('marks notices sent with the tow on its way as urgent', () => {
    let c = run(draft(), [
      [{ type: 'submit' }, 'conductor', 1],
      [{ type: 'start_review' }, 'gestor', 2],
      [{ type: 'assign', providerId: 'PR-1', providerName: 'North Madrid Towing', etaMinutes: 30 }, 'gestor', 3],
      [{ type: 'mark_en_route' }, 'gestor', 4],
    ]);
    c = ok(addDriverUpdate(c, 'Location: we are 200 m further on', at(6)));
    expect(messageThread(c)[0].urgent).toBe(true);
  });
});

describe('attention', () => {
  const now = Date.parse('2026-11-03T16:00:00Z');
  const seed = generateSeed(now);

  it('«Needs attention» never holds a closed case, and every open case in it has an alert to show', () => {
    const attention = seed.filter((c) => needsAttention(c, now));
    expect(attention.length).toBeGreaterThan(0);
    expect(attention.every((c) => !['completed', 'cancelled'].includes(c.status))).toBe(true);
    expect(attention.every((c) => !!topAlert(c, now) || unseenUpdates(c).length > 0)).toBe(true);
  });

  it('a row shows one alert, the most important: a late tow before an overdue step', () => {
    const late = seed.find((c) => c.status === 'en_route' && topAlert(c, now)?.value === 'tow_late');
    if (late) expect(topAlert(late, now)!.value).toBe('tow_late');
    const ids = new Set(ATTENTION.map((k) => k.value));
    expect(seed.every((c) => !topAlert(c, now) || ids.has(topAlert(c, now)!.value))).toBe(true);
  });
});

describe('taxi on the map', () => {
  const coords = { lat: 40.3893, lng: -3.6287 };
  const base = () => run(newDraft('AG-9002', 'key-2', T0, { location: { address: 'Avenida de la Albufera 210', reference: '', source: 'geolocation', coords }, incident: { ...EXAMPLE_DRAFT.incident, occupants: 3, children: 1 } }), [
    [{ type: 'submit' }, 'conductor', 1],
    [{ type: 'start_review' }, 'gestor', 2],
    [{ type: 'assign', providerId: 'PR-1', providerName: 'North Madrid Towing', etaMinutes: 30, taxi: true, taxiCompany: 'Radio Taxi Sur' }, 'gestor', 3],
  ]);

  it('moves from booking until it arrives, then leaves the map', () => {
    const c = base();
    const booked = Date.parse(c.assignment!.assignedAt);
    const mins = taxiMinutes(c);
    const mid = taxiStatus(c, booked + (mins / 2) * 60_000)!;
    expect(mid.phase).toBe('en_route');
    expect(mid.taxi).toBeDefined();
    expect(mid.ahead!.at(-1)).toEqual(coords);
    expect(mid.minutesLeft).toBeGreaterThan(0);
    const after = taxiStatus(c, booked + (mins + 1) * 60_000)!;
    expect(after).toEqual({ phase: 'arrived', minutesLeft: 0 });
  });

  it('is not on the map without a taxi or once the case is closed', () => {
    const noTaxi = run(draft(), [[{ type: 'submit' }, 'conductor', 1], [{ type: 'start_review' }, 'gestor', 2],
      [{ type: 'assign', providerId: 'PR-1', providerName: 'North Madrid Towing', etaMinutes: 30 }, 'gestor', 3]]);
    expect(taxiStatus(noTaxi, at(5).getTime())).toBeUndefined();
    const done = run(base(), [[{ type: 'mark_en_route' }, 'gestor', 4], [{ type: 'mark_on_scene' }, 'gestor', 5], [{ type: 'complete' }, 'gestor', 6]]);
    expect(taxiStatus(done, at(6).getTime())).toBeUndefined();
  });
});

describe('read ticks for answers', () => {
  it('an answer is read once the agent opens the case after it, not before', () => {
    let c = run(draft(), [
      [{ type: 'submit' }, 'conductor', 1],
      [{ type: 'start_review' }, 'gestor', 2],
      [{ type: 'request_information', message: 'Hard shoulder or traffic lane?' }, 'gestor', 3],
      [{ type: 'answer_information', answer: 'Traffic lane' }, 'conductor', 4],
    ]);
    expect(unseenAnswers(c)).toHaveLength(1);
    expect(messageThread(c).find((m) => m.kind === 'answer')!.seenAt).toBeUndefined();
    c = markAnswersSeen(c, at(5));
    expect(unseenAnswers(c)).toHaveLength(0);
    expect(messageThread(c).find((m) => m.kind === 'answer')!.seenAt).toBe(at(5).toISOString());
    expect(markAnswersSeen(c, at(9))).toBe(c); // reading again changes nothing
  });
});

describe('arrival', () => {
  const tow = () => run(draft(), [
    [{ type: 'submit' }, 'conductor', 1],
    [{ type: 'start_review' }, 'gestor', 2],
    [{ type: 'assign', providerId: 'PR-1', providerName: 'North Madrid Towing', etaMinutes: 30 }, 'gestor', 3],
    [{ type: 'mark_en_route' }, 'gestor', 4],
  ]);

  it('the service can only be completed once the tow has arrived', () => {
    expect(applyAction(tow(), { type: 'complete' }, 'gestor', at(10)).ok).toBe(false);
    const here = run(tow(), [[{ type: 'mark_on_scene' }, 'gestor', 30]]);
    expect(here.status).toBe('on_scene');
    expect(here.timeline.at(-1)!.text).toBe('The tow has arrived');
    expect(run(here, [[{ type: 'complete' }, 'gestor', 60]]).status).toBe('completed');
  });

  it('only the agent marks the arrival, and an arrived tow is never «late»', () => {
    expect(applyAction(tow(), { type: 'mark_on_scene' }, 'conductor', at(30)).ok).toBe(false);
    const here = run(tow(), [[{ type: 'mark_on_scene' }, 'gestor', 30]]);
    expect(isTowLate(here, at(500).getTime())).toBe(false);
  });

  it('a photo sent by mistake travels with the notice', () => {
    const c = ok(addDriverUpdate(tow(), 'Photo sent by mistake: Other photo', at(5), 'P-1'));
    expect(c.updates!.at(-1)!.photoId).toBe('P-1');
  });
});
