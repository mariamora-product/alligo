import { describe, expect, it } from 'vitest';
import { applyAction } from './machine';
import { messageThread, pendingMessages } from './messages';
import { closedAt, needsAttention, QUEUES, queueById } from './queues';
import { EXAMPLE_DRAFT, generateSeed, newDraft } from './seed';
import type { Case, CaseAction, Role } from './types';
import { addDriverUpdate, markUpdateSeen } from './updates';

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

describe('queues', () => {
  const now = Date.parse('2026-11-03T16:00:00Z');
  const seed = generateSeed(now);
  const count = (id: Parameters<typeof queueById>[0]) => seed.filter((c) => queueById(id).match(c, now)).length;

  it('«All open» holds every case still in progress and «All requests» every sent case', () => {
    expect(count('open')).toBe(seed.filter((c) => !['completed', 'cancelled'].includes(c.status)).length);
    expect(count('all')).toBe(seed.length);
  });

  it('«Not reviewed» and «Waiting on the driver» match their status', () => {
    expect(count('unreviewed')).toBe(seed.filter((c) => c.status === 'submitted').length);
    expect(count('waiting')).toBe(seed.filter((c) => c.status === 'needs_information').length);
  });

  it('«Needs attention» never holds a closed case', () => {
    const attention = seed.filter((c) => needsAttention(c, now));
    expect(attention.length).toBeGreaterThan(0);
    expect(attention.every((c) => !['completed', 'cancelled'].includes(c.status))).toBe(true);
  });

  it('«Closed today» uses when the case closed, in Madrid time', () => {
    const closed = seed.filter((c) => c.status === 'completed');
    expect(closed.every((c) => !!closedAt(c))).toBe(true);
    expect(count('closed_today')).toBe(closed.length); // the seed closes them a few hours before «now»
    const tomorrow = Date.parse('2026-11-04T16:00:00Z');
    expect(seed.filter((c) => queueById('closed_today').match(c, tomorrow))).toHaveLength(0);
  });

  it('every queue has a label and an empty message', () => {
    expect(QUEUES.every((q) => q.label && q.empty)).toBe(true);
  });
});
