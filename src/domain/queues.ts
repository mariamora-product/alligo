import { FINAL_STATUSES } from './machine';
import { policyActive } from './policy';
import { isOverdue, isTowLate } from './sla';
import type { Case, CaseStatus } from './types';
import { unseenUpdates } from './updates';

/**
 * Queues, as in Jira Service Management: saved views of the same cases, each answering one question an agent
 * asks during a shift. They are not folders: a case can be in several («Not reviewed» and «Needs attention»).
 * The Filter panel narrows whatever the queue shows.
 */
export const OPEN_STATUSES: CaseStatus[] = ['submitted', 'reviewing', 'needs_information', 'assigned', 'en_route'];
export const ALL_STATUSES: CaseStatus[] = [...OPEN_STATUSES, 'completed', 'cancelled'];

export type AttnKind = 'urgent' | 'tow_late' | 'overdue' | 'policy' | 'no_eta';

/** A tow assigned or on its way with no arrival time: the driver is waiting without one. */
export const noEta = (c: Case) => (c.status === 'assigned' || c.status === 'en_route') && !c.assignment?.eta;

export const ATTENTION: Array<{ value: AttnKind; label: string; match: (c: Case, now: number) => boolean }> = [
  { value: 'urgent', label: 'Urgent notice', match: (c) => unseenUpdates(c).some((u) => u.urgent) },
  { value: 'tow_late', label: 'Tow running late', match: (c, now) => isTowLate(c, now) },
  { value: 'overdue', label: 'Overdue', match: (c, now) => isOverdue(c, now) && !isTowLate(c, now) },
  { value: 'no_eta', label: 'No arrival time', match: (c) => noEta(c) },
  { value: 'policy', label: 'Policy expired', match: (c) => !FINAL_STATUSES.includes(c.status) && !!c.policy.coverage && !policyActive(c.policy) },
];

/** Something is wrong with an open case: an alert in the Attention column, or a notice nobody has read. */
export const needsAttention = (c: Case, now: number) =>
  !FINAL_STATUSES.includes(c.status) && (unseenUpdates(c).length > 0 || ATTENTION.some((k) => k.match(c, now)));

/** When an open case was closed (completed or cancelled), for «Closed today». */
export function closedAt(c: Case): string | undefined {
  if (c.status === 'cancelled') return c.cancellation?.at;
  if (c.status === 'completed') return [...c.timeline].reverse().find((e) => e.to === 'completed')?.at;
  return undefined;
}

const day = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Madrid', year: 'numeric', month: '2-digit', day: '2-digit' });
const sameMadridDay = (a: number, b: number) => day.format(a) === day.format(b);

export type QueueId = 'open' | 'attention' | 'unreviewed' | 'waiting' | 'closed_today' | 'all';

export const QUEUES: Array<{ id: QueueId; label: string; empty: string; match: (c: Case, now: number) => boolean }> = [
  { id: 'open', label: 'All open', empty: 'No open requests.', match: (c) => OPEN_STATUSES.includes(c.status) },
  { id: 'attention', label: 'Needs attention', empty: 'Nothing needs attention right now.', match: needsAttention },
  { id: 'unreviewed', label: 'Not reviewed', empty: 'Every request has been reviewed.', match: (c) => c.status === 'submitted' },
  { id: 'waiting', label: 'Waiting on the driver', empty: 'No questions waiting for an answer.', match: (c) => c.status === 'needs_information' },
  { id: 'closed_today', label: 'Closed today', empty: 'Nothing closed today yet.', match: (c, now) => { const at = closedAt(c); return !!at && sameMadridDay(Date.parse(at), now); } },
  { id: 'all', label: 'All requests', empty: 'No requests yet.', match: (c) => c.status !== 'draft' },
];

export const queueById = (id: QueueId) => QUEUES.find((q) => q.id === id)!;

/** The statuses a queue can contain, for the board's columns and the Filter panel. */
export function queueStatuses(id: QueueId): CaseStatus[] {
  if (id === 'closed_today') return ['completed', 'cancelled'];
  if (id === 'all') return ALL_STATUSES;
  if (id === 'unreviewed') return ['submitted'];
  if (id === 'waiting') return ['needs_information'];
  return OPEN_STATUSES;
}

/**
 * The one alert a row shows, when it has several: the inbox says the most important thing and the case says the
 * rest. Order: an urgent notice (the driver changed something with the tow on its way), a late tow, an overdue
 * step, an expired policy (decides whether help is covered), then a missing arrival time.
 */
const ALERT_ORDER: AttnKind[] = ['urgent', 'tow_late', 'overdue', 'policy', 'no_eta'];
export function topAlert(c: Case, now: number) {
  for (const k of ALERT_ORDER) {
    const a = ATTENTION.find((x) => x.value === k)!;
    if (a.match(c, now)) return a;
  }
  return undefined;
}
