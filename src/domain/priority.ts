import { isTowLate, nextStepDeadline } from './sla';
import type { Case } from './types';
import { unseenUpdates } from './updates';

/**
 * How grave the situation is, before any deadline: 0 someone was hurt (she called 112 first), 1 an accident,
 * children in the car or a motorbike (a rider on the hard shoulder), 2 everything else.
 * An assumption to agree with the insurer, like the SLA targets.
 */
export function gravity(c: Case): 0 | 1 | 2 {
  if (c.incident.emergencyCalled) return 0;
  if (c.incident.type === 'accidente' || (c.incident.children ?? 0) > 0 || c.vehicle.type === 'motorbike') return 1;
  return 2;
}

/**
 * Within the same gravity, «Most urgent first», with a rule a manager can explain in one sentence:
 * 1. Unread urgent notices (the driver changed something while the tow is on its way).
 * 2. Cases waiting on us, by the deadline of their next step: overdue ones come first.
 * 3. Cases waiting on the driver (a question is pending).
 * 4. Closed cases.
 * Ties go to the oldest request.
 */
export function urgencyKey(c: Case): [number, number] {
  const submitted = Date.parse(c.submittedAt ?? c.createdAt);
  if (c.status === 'completed' || c.status === 'cancelled') return [3, submitted];
  if (unseenUpdates(c).some((u) => u.urgent)) return [0, submitted];
  const d = nextStepDeadline(c);
  if (d) return [1, d.dueAt];
  // On its way: the arrival time is the deadline that matters (a late tow rises to the top).
  if (c.status === 'en_route' && c.assignment?.eta) return [1, Date.parse(c.assignment.eta)];
  return [2, submitted];
}

/** Someone on the road is affected right now: an unread urgent notice or a tow that is late (the red alerts). */
const affectedNow = (c: Case, now: number) => unseenUpdates(c).some((u) => u.urgent) || isTowLate(c, now);

/**
 * The inbox order, in one sentence: gravity first (someone hurt, then accidents, children or motorbikes), then
 * whoever is affected right now (red alerts), then how late we are. Closed cases last.
 */
export function byUrgency(a: Case, b: Case, now = Date.now()) {
  const closed = (c: Case) => (c.status === 'completed' || c.status === 'cancelled' ? 1 : 0);
  const [ta, va] = urgencyKey(a);
  const [tb, vb] = urgencyKey(b);
  return closed(a) - closed(b)
    || gravity(a) - gravity(b)
    || (affectedNow(a, now) ? 0 : 1) - (affectedNow(b, now) ? 0 : 1)
    || ta - tb || va - vb
    || Date.parse(a.submittedAt ?? a.createdAt) - Date.parse(b.submittedAt ?? b.createdAt);
}

/** How the inbox and the case name it. */
export const HURT_LABEL = 'Hurt or in danger · 112 called';
