import type { Case, Role } from './types';

/**
 * Why a request was stopped. One shared list, so the driver app and the console
 * produce data that can be compared. Grouped by who decides: the driver, the
 * insurer, or the service itself (it could not be done). Research behind the
 * groups: DESIGN_DECISIONS, «Cancellation reasons».
 */
export type CancelCode =
  | 'works_again' | 'helped_elsewhere' | 'too_long' | 'by_mistake'
  | 'sent_twice' | 'not_covered'
  | 'gone_on_arrival' | 'no_provider'
  | 'other';

export type CancelGroup = 'driver' | 'insurer' | 'service';

/**
 * Kept short on purpose: four answers a driver can tap without reading, and
 * «Another reason» for the rest. Rarer cases fold into the closest one
 * (moved by the police → someone else is helping; «I’ll sort it out later» → another reason).
 */
export const CANCEL_REASONS: Record<CancelCode, { group: CancelGroup | 'other'; driver?: string; agent: string }> = {
  works_again: { group: 'driver', driver: 'My car works again', agent: 'The car works again' },
  helped_elsewhere: { group: 'driver', driver: 'Someone else is helping me', agent: 'Someone else is helping' },
  too_long: { group: 'driver', driver: 'It’s taking too long', agent: 'Waiting too long' },
  by_mistake: { group: 'driver', driver: 'I sent it by mistake', agent: 'Sent by mistake' },
  sent_twice: { group: 'insurer', agent: 'The same request was sent twice' },
  not_covered: { group: 'insurer', agent: 'Not covered by the policy' },
  gone_on_arrival: { group: 'service', agent: 'The car wasn’t there when the tow arrived' },
  no_provider: { group: 'service', agent: 'No provider could do the job' },
  other: { group: 'other', driver: 'Another reason', agent: 'Other reason' },
};

export const DRIVER_CODES: CancelCode[] = ['works_again', 'helped_elsewhere', 'too_long', 'by_mistake', 'other'];

export const AGENT_GROUPS: Array<{ label: string; codes: CancelCode[] }> = [
  { label: 'The driver says', codes: ['works_again', 'helped_elsewhere', 'too_long', 'by_mistake'] },
  { label: 'Solana Mutual', codes: ['sent_twice', 'not_covered'] },
  { label: 'The tow couldn’t do it', codes: ['gone_on_arrival', 'no_provider'] },
];

/** A driver may skip the reason: stopping help must never be slowed down by a form. */
export const NO_REASON = 'No reason given';

/** How long after cancelling the request can still be reopened, without starting again. */
export const REOPEN_WINDOW_MIN = 10;

const mins = (from: string | undefined, to: number) => (from ? Math.max(0, Math.round((to - Date.parse(from)) / 60_000)) : undefined);

/**
 * What gets recorded with every cancellation, on both sides. With these fields
 * the reasons can be read against the wait: e.g. from which minute «too long» takes off.
 */
export function cancellationFacts(c: Case, by: Role, code: CancelCode | undefined, now = Date.now()) {
  return {
    caseId: c.id,
    reason: code ?? 'none',
    by: by === 'conductor' ? 'driver' : 'agent',
    channel: by === 'conductor' ? 'app' : 'console',
    status: c.status,
    minutesWaiting: mins(c.submittedAt ?? c.createdAt, now),
    minutesSinceAssigned: mins(c.assignment?.assignedAt, now),
    etaMinutesLeft: c.assignment?.eta ? Math.round((Date.parse(c.assignment.eta) - now) / 60_000) : undefined,
  };
}
