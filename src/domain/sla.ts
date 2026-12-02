import type { Case, CaseStatus } from './types';

/**
 * Service targets per step, as the insurer would configure them. They are
 * shown to the driver as «usually within…» and to the manager as a deadline.
 * In this prototype the values are design assumptions, not measured data —
 * they should come from the insurer's real service levels (see DESIGN_DECISIONS).
 */
export const STEP_TARGET_MIN: Partial<Record<CaseStatus, number>> = {
  reviewing: 5,   // from «received» until a manager starts reviewing
  assigned: 15,   // from review start until a provider is assigned
  en_route: 10,   // from assignment until the provider leaves
};

/** The agent's name for each step with a deadline: the same words in the inbox and in the case. */
export const STEP_NAME: Partial<Record<CaseStatus, string>> = { reviewing: 'Review', assigned: 'Assignment', en_route: 'Set-off' };

export const TARGET_COPY: Partial<Record<CaseStatus, string>> = {
  reviewing: 'Usually within 5 min',
  assigned: 'Usually within 15 min',
  en_route: 'Usually within 10 min',
};

/** When the case entered its current status. */
export function enteredCurrentStatusAt(c: Case): string {
  const ev = [...c.timeline].reverse().find((e) => e.to === c.status);
  return ev?.at ?? c.submittedAt ?? c.updatedAt;
}

const NEXT: Partial<Record<CaseStatus, CaseStatus>> = {
  submitted: 'reviewing',
  reviewing: 'assigned',
  assigned: 'en_route',
};

/**
 * Deadline for the step the case is waiting on, if it has a target.
 * needs_information has none: the clock is with the driver.
 */
export function nextStepDeadline(c: Case): { step: CaseStatus; dueAt: number; targetMin: number } | null {
  const step = NEXT[c.status];
  if (!step) return null;
  const targetMin = STEP_TARGET_MIN[step];
  if (!targetMin) return null;
  // The review→assignment clock keeps running from the first review start, even after a clarification.
  const since = step === 'assigned' ? c.timeline.find((e) => e.to === 'reviewing')?.at ?? enteredCurrentStatusAt(c) : enteredCurrentStatusAt(c);
  return { step, dueAt: Date.parse(since) + targetMin * 60_000, targetMin };
}

/** Minutes after the estimated arrival during which the tow is «arriving», not yet «late». */
export const LATE_GRACE_MIN = 3;

/** The tow is on its way and its estimated arrival has clearly passed. */
export function isTowLate(c: Case, now = Date.now()) {
  return c.status === 'en_route' && !!c.assignment?.eta && now > Date.parse(c.assignment.eta) + LATE_GRACE_MIN * 60_000;
}

export function isOverdue(c: Case, now = Date.now()) {
  const d = nextStepDeadline(c);
  return (!!d && now > d.dueAt) || isTowLate(c, now);
}
