import { nextStepDeadline } from './sla';
import type { Case } from './types';
import { unseenUpdates } from './updates';

/**
 * «Most urgent first», with a rule a manager can explain in one sentence:
 * 1. Unread urgent notices (the driver changed something while the tow is on its way).
 * 2. Cases waiting on us, by the deadline of their next step: overdue ones come first.
 * 3. Cases waiting on the driver (a question is pending).
 * 4. Closed cases.
 * Ties go to the oldest request.
 */
export function urgencyKey(c: Case): [number, number] {
  const submitted = Date.parse(c.submittedAt ?? c.createdAt);
  if (c.status === 'completed') return [3, submitted];
  if (unseenUpdates(c).some((u) => u.urgent)) return [0, submitted];
  const d = nextStepDeadline(c);
  if (d) return [1, d.dueAt];
  return [2, submitted];
}

export function byUrgency(a: Case, b: Case) {
  const [ta, va] = urgencyKey(a);
  const [tb, vb] = urgencyKey(b);
  return ta - tb || va - vb || Date.parse(a.submittedAt ?? a.createdAt) - Date.parse(b.submittedAt ?? b.createdAt);
}
