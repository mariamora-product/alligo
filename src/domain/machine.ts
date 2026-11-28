import { taxiLabel } from './occupants';
import type { Case, CaseAction, CaseActionType, CaseStatus, Result, Role, TimelineEvent } from './types';
import { STATUS_COPY } from './labels';
import { hasErrors, validateDraft } from './validation';
import { crewFor } from './providers';
import { CANCEL_REASONS, REOPEN_WINDOW_MIN } from './cancellation';

/**
 * The case state machine. One table defines every legal transition, which role
 * may trigger it, and what it requires. The UI asks `availableActions()` what to
 * render, and every write goes through `applyAction()`, so an invalid change is
 * rejected even if a button were rendered by mistake.
 */
export const TRANSITIONS: Record<CaseActionType, { from: CaseStatus[]; to: CaseStatus; role: Role | Role[] }> = {
  submit: { from: ['draft'], to: 'submitted', role: 'conductor' },
  start_review: { from: ['submitted'], to: 'reviewing', role: 'gestor' },
  request_information: { from: ['reviewing'], to: 'needs_information', role: 'gestor' },
  answer_information: { from: ['needs_information'], to: 'reviewing', role: 'conductor' },
  assign: { from: ['reviewing'], to: 'assigned', role: 'gestor' },
  mark_en_route: { from: ['assigned'], to: 'en_route', role: 'gestor' },
  // Arrival is marked on the provider's side (in production, when the truck enters a radius around the driver;
  // here, the agent after the provider's call). The service can only be completed once the tow has arrived.
  mark_on_scene: { from: ['en_route'], to: 'on_scene', role: 'gestor' },
  complete: { from: ['on_scene'], to: 'completed', role: 'gestor' },
  // Either side can stop a request that no longer makes sense.
  withdraw: { from: ['submitted', 'reviewing', 'needs_information', 'assigned', 'en_route', 'on_scene'], to: 'cancelled', role: 'conductor' },
  cancel: { from: ['submitted', 'reviewing', 'needs_information', 'assigned', 'en_route', 'on_scene'], to: 'cancelled', role: 'gestor' },
  // Cancelled by mistake: either side can bring it back for a few minutes, without starting again.
  // It returns to review (a tow that was stood down has to be assigned again).
  reopen: { from: ['cancelled'], to: 'reviewing', role: ['conductor', 'gestor'] },
};

const roleOk = (t: { role: Role | Role[] }, role: Role) => (Array.isArray(t.role) ? t.role.includes(role) : t.role === role);

/** Still inside the window in which a cancelled case can be reopened. */
export function canReopen(c: Case, now = Date.now()) {
  return c.status === 'cancelled' && !!c.cancellation && now - Date.parse(c.cancellation.at) <= REOPEN_WINDOW_MIN * 60_000;
}

export const FINAL_STATUSES: CaseStatus[] = ['completed', 'cancelled'];

export const MAX_MESSAGE = 500;

export function canApply(c: Case, type: CaseActionType, role: Role): boolean {
  const t = TRANSITIONS[type];
  if (!roleOk(t, role) || !t.from.includes(c.status)) return false;
  if (type === 'reopen' && !canReopen(c)) return false;
  // A case can only ever be assigned once (no double dispatch on a double click).
  if (type === 'assign' && c.assignment) return false;
  return true;
}

export function availableActions(c: Case, role: Role): CaseActionType[] {
  return (Object.keys(TRANSITIONS) as CaseActionType[]).filter((t) => canApply(c, t, role));
}

let evtSeq = 0;
export const eventId = (at: string) => `EV-${Date.parse(at).toString(36)}-${(evtSeq++).toString(36)}`;

function event(at: string, role: Role, e: Omit<TimelineEvent, 'id' | 'at' | 'role'>): TimelineEvent {
  return { id: eventId(at), at, role, ...e };
}

function statusEvent(at: string, role: Role, from: CaseStatus, to: CaseStatus, text?: string): TimelineEvent {
  return event(at, role, { kind: 'status', from, to, text: text ?? STATUS_COPY[to].manager });
}

/** Pure: returns a new Case or a reason the action is not allowed. */
export function applyAction(c: Case, action: CaseAction, role: Role, now: Date = new Date()): Result<Case> {
  const t = TRANSITIONS[action.type];
  if (!roleOk(t, role)) return { ok: false, error: `This action doesn’t belong to the ${role} role.` };
  if (!t.from.includes(c.status)) {
    return { ok: false, error: `Can’t go from “${STATUS_COPY[c.status].manager}” to “${STATUS_COPY[t.to].manager}”.` };
  }

  const at = now.toISOString();
  const base: Case = { ...c, status: t.to, updatedAt: at };
  const timeline = [...c.timeline];

  switch (action.type) {
    case 'submit': {
      if (hasErrors(validateDraft(c))) return { ok: false, error: 'The request is missing required details.' };
      timeline.push(statusEvent(at, role, c.status, t.to, 'Request sent'));
      return { ok: true, value: { ...base, submittedAt: at, timeline } };
    }
    case 'start_review': {
      timeline.push(statusEvent(at, role, c.status, t.to, 'Review started'));
      return { ok: true, value: { ...base, timeline } };
    }
    case 'request_information': {
      const message = action.message.trim();
      if (message.length < 5) return { ok: false, error: 'Write what you need to know (5 characters minimum).' };
      if (message.length > MAX_MESSAGE) return { ok: false, error: `El mensaje no puede superar ${MAX_MESSAGE} caracteres.` };
      const clar = { id: `CL-${c.clarifications.length + 1}`, message, requestedAt: at };
      timeline.push(event(at, role, { kind: 'clarification_requested', text: `Question sent: “${message}”`, from: c.status, to: t.to }));
      return { ok: true, value: { ...base, clarifications: [...c.clarifications, clar], timeline } };
    }
    case 'answer_information': {
      const answer = action.answer.trim();
      if (answer.length < 2) return { ok: false, error: 'Write an answer before sending it.' };
      if (answer.length > MAX_MESSAGE) return { ok: false, error: `La respuesta no puede superar ${MAX_MESSAGE} caracteres.` };
      const open = [...c.clarifications].reverse().find((x) => !x.answeredAt);
      if (!open) return { ok: false, error: 'There is no open question.' };
      const clarifications = c.clarifications.map((x) => (x.id === open.id ? { ...x, answer, answeredAt: at } : x));
      timeline.push(event(at, role, { kind: 'clarification_answered', text: `Answer: “${answer}”`, from: c.status, to: t.to }));
      return { ok: true, value: { ...base, clarifications, timeline } };
    }
    case 'assign': {
      if (c.assignment) return { ok: false, error: 'This case already has a provider assigned.' };
      if (!action.providerId) return { ok: false, error: 'Choose a provider.' };
      const mins = action.etaMinutes;
      if (mins != null && (!Number.isFinite(mins) || mins < 5 || mins > 240)) {
        return { ok: false, error: 'The estimate must be between 5 and 240 minutes.' };
      }
      const eta = mins != null ? new Date(now.getTime() + mins * 60_000).toISOString() : undefined;
      const assignment = { providerId: action.providerId, providerName: action.providerName, assignedAt: at, eta, taxi: !!action.taxi, ...(action.taxi && action.taxiCompany ? { taxiCompany: action.taxiCompany } : {}), crew: crewFor(action.providerId, c.id) };
      timeline.push(event(at, role, {
        kind: 'assigned', from: c.status, to: t.to,
        text: `Assigned to ${action.providerName}${mins != null ? ` · estimated arrival in ${mins} min` : ' · no estimate'}${action.taxi ? ` · ${taxiLabel(c).toLowerCase()}${action.taxiCompany ? ` (${action.taxiCompany})` : ''} for the passengers` : ''}`,
      }));
      return { ok: true, value: { ...base, assignment, timeline, searching: undefined } };
    }
    case 'mark_en_route': {
      timeline.push(statusEvent(at, role, c.status, t.to, 'Help on the way'));
      return { ok: true, value: { ...base, timeline } };
    }
    case 'mark_on_scene': {
      timeline.push(statusEvent(at, role, c.status, t.to, 'The tow has arrived'));
      return { ok: true, value: { ...base, timeline } };
    }
    case 'complete': {
      timeline.push(statusEvent(at, role, c.status, t.to, 'Service completed'));
      return { ok: true, value: { ...base, timeline } };
    }
    case 'withdraw':
    case 'cancel': {
      const reason = action.reason.trim();
      if (reason.length < 2) return { ok: false, error: 'Give a reason.' };
      if (reason.length > MAX_MESSAGE) return { ok: false, error: `Use ${MAX_MESSAGE} characters at most.` };
      // The agent cancelling with one of the driver's own reasons is acting on her request (a call or a notice),
      // not deciding for her. The record says so, in case it is ever disputed.
      const onBehalf = action.type === 'cancel' && !!action.code && CANCEL_REASONS[action.code].group === 'driver';
      const first = c.contact.name.split(' ')[0];
      const who = action.type === 'withdraw' ? 'The driver no longer needs help'
        : onBehalf ? `Cancelled by the agent at ${first}’s request` : 'Cancelled by the agent';
      timeline.push(statusEvent(at, role, c.status, t.to, `${who}: “${reason}”`));
      return {
        ok: true,
        value: { ...base, timeline, searching: undefined, cancellation: { by: role, reason, code: action.code, at, afterAssignment: !!c.assignment, fromStatus: c.status, ...(onBehalf ? { onBehalf } : {}) } },
      };
    }
    case 'reopen': {
      if (!canReopen(c, now.getTime())) return { ok: false, error: `It can only be reopened in the first ${REOPEN_WINDOW_MIN} minutes after cancelling.` };
      // Never reviewed: back to the queue as new. Otherwise to review; a tow that was stood down is no longer assigned.
      const to: CaseStatus = c.cancellation?.fromStatus === 'submitted' ? 'submitted' : 'reviewing';
      const by = role === 'conductor' ? 'by the driver' : 'by the agent';
      timeline.push(statusEvent(at, role, c.status, to, `Request reopened ${by}${c.assignment ? ' · assign a provider again' : ''}`));
      return { ok: true, value: { ...base, status: to, timeline, cancellation: undefined, assignment: undefined } };
    }
  }
}

/** Adding or removing photos never changes the case status. */
export function canEditPhotos(c: Case): boolean {
  return !FINAL_STATUSES.includes(c.status);
}

export function openClarification(c: Case) {
  return [...c.clarifications].reverse().find((x) => !x.answeredAt);
}
