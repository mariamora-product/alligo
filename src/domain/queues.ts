import { FINAL_STATUSES } from './machine';
import { policyActive } from './policy';
import { isOverdue, isTowLate } from './sla';
import type { Case, CaseStatus } from './types';
import { unseenUpdates } from './updates';

/**
 * What the inbox filters on: statuses and alerts. (Queues, Jira's saved views, were tried and taken out: with one
 * kind of agent and a few dozen cases they repeated the filter under other names. See DESIGN_DECISIONS 16c.)
 */
export const OPEN_STATUSES: CaseStatus[] = ['submitted', 'reviewing', 'needs_information', 'assigned', 'en_route', 'on_scene'];
export const ALL_STATUSES: CaseStatus[] = [...OPEN_STATUSES, 'completed', 'cancelled'];

export type AttnKind = 'urgent' | 'unread' | 'tow_late' | 'overdue' | 'policy' | 'no_eta';

/** A tow assigned or on its way with no arrival time: the driver is waiting without one. */
export const noEta = (c: Case) => (c.status === 'assigned' || c.status === 'en_route') && !c.assignment?.eta;

export const ATTENTION: Array<{ value: AttnKind; label: string; match: (c: Case, now: number) => boolean }> = [
  { value: 'urgent', label: 'Urgent notice', match: (c) => unseenUpdates(c).some((u) => u.urgent) },
  { value: 'unread', label: 'Unread notice', match: (c) => unseenUpdates(c).some((u) => !u.urgent) },
  { value: 'tow_late', label: 'Tow running late', match: (c, now) => isTowLate(c, now) },
  { value: 'overdue', label: 'Overdue', match: (c, now) => isOverdue(c, now) && !isTowLate(c, now) },
  { value: 'no_eta', label: 'No arrival time', match: (c) => noEta(c) },
  { value: 'policy', label: 'Policy expired', match: (c) => !FINAL_STATUSES.includes(c.status) && !!c.policy.coverage && !policyActive(c.policy) },
];

/** Something is wrong with an open case: an alert in the Attention column, or a notice nobody has read. */
export const needsAttention = (c: Case, now: number) =>
  !FINAL_STATUSES.includes(c.status) && ATTENTION.some((k) => k.match(c, now));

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
