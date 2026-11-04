import { taxiLabel } from './occupants';
import type { Case, CaseAction, CaseActionType, CaseStatus, Result, Role, TimelineEvent } from './types';
import { STATUS_COPY } from './labels';
import { hasErrors, validateDraft } from './validation';
import { crewFor } from './providers';

/**
 * The case state machine. One table defines every legal transition, which role
 * may trigger it, and what it requires. The UI asks `availableActions()` what to
 * render, and every write goes through `applyAction()`, so an invalid change is
 * rejected even if a button were rendered by mistake.
 */
export const TRANSITIONS: Record<CaseActionType, { from: CaseStatus[]; to: CaseStatus; role: Role }> = {
  submit: { from: ['draft'], to: 'submitted', role: 'conductor' },
  start_review: { from: ['submitted'], to: 'reviewing', role: 'gestor' },
  request_information: { from: ['reviewing'], to: 'needs_information', role: 'gestor' },
  answer_information: { from: ['needs_information'], to: 'reviewing', role: 'conductor' },
  assign: { from: ['reviewing'], to: 'assigned', role: 'gestor' },
  mark_en_route: { from: ['assigned'], to: 'en_route', role: 'gestor' },
  complete: { from: ['en_route'], to: 'completed', role: 'gestor' },
  // Either side can stop a request that no longer makes sense; once closed, nothing reopens it.
  withdraw: { from: ['submitted', 'reviewing', 'needs_information', 'assigned', 'en_route'], to: 'cancelled', role: 'conductor' },
  cancel: { from: ['submitted', 'reviewing', 'needs_information', 'assigned', 'en_route'], to: 'cancelled', role: 'gestor' },
};

export const FINAL_STATUSES: CaseStatus[] = ['completed', 'cancelled'];

export const MAX_MESSAGE = 500;

export function canApply(c: Case, type: CaseActionType, role: Role): boolean {
  const t = TRANSITIONS[type];
  if (t.role !== role || !t.from.includes(c.status)) return false;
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
  if (t.role !== role) return { ok: false, error: `Esta acción no corresponde al rol ${role}.` };
  if (!t.from.includes(c.status)) {
    return { ok: false, error: `No se puede pasar de «${STATUS_COPY[c.status].manager}» a «${STATUS_COPY[t.to].manager}».` };
  }

  const at = now.toISOString();
  const base: Case = { ...c, status: t.to, updatedAt: at };
  const timeline = [...c.timeline];

  switch (action.type) {
    case 'submit': {
      if (hasErrors(validateDraft(c))) return { ok: false, error: 'Faltan datos obligatorios en la solicitud.' };
      timeline.push(statusEvent(at, role, c.status, t.to, 'Solicitud enviada'));
      return { ok: true, value: { ...base, submittedAt: at, timeline } };
    }
    case 'start_review': {
      timeline.push(statusEvent(at, role, c.status, t.to, 'Revisión iniciada'));
      return { ok: true, value: { ...base, timeline } };
    }
    case 'request_information': {
      const message = action.message.trim();
      if (message.length < 5) return { ok: false, error: 'Escribe qué dato necesitas (mínimo 5 caracteres).' };
      if (message.length > MAX_MESSAGE) return { ok: false, error: `El mensaje no puede superar ${MAX_MESSAGE} caracteres.` };
      const clar = { id: `CL-${c.clarifications.length + 1}`, message, requestedAt: at };
      timeline.push(event(at, role, { kind: 'clarification_requested', text: `Aclaración solicitada: «${message}»`, from: c.status, to: t.to }));
      return { ok: true, value: { ...base, clarifications: [...c.clarifications, clar], timeline } };
    }
    case 'answer_information': {
      const answer = action.answer.trim();
      if (answer.length < 2) return { ok: false, error: 'Escribe una respuesta antes de enviarla.' };
      if (answer.length > MAX_MESSAGE) return { ok: false, error: `La respuesta no puede superar ${MAX_MESSAGE} caracteres.` };
      const open = [...c.clarifications].reverse().find((x) => !x.answeredAt);
      if (!open) return { ok: false, error: 'No hay ninguna aclaración pendiente.' };
      const clarifications = c.clarifications.map((x) => (x.id === open.id ? { ...x, answer, answeredAt: at } : x));
      timeline.push(event(at, role, { kind: 'clarification_answered', text: `Respuesta: «${answer}»`, from: c.status, to: t.to }));
      return { ok: true, value: { ...base, clarifications, timeline } };
    }
    case 'assign': {
      if (c.assignment) return { ok: false, error: 'Este expediente ya tiene un proveedor asignado.' };
      if (!action.providerId) return { ok: false, error: 'Elige un proveedor.' };
      const mins = action.etaMinutes;
      if (mins != null && (!Number.isFinite(mins) || mins < 5 || mins > 240)) {
        return { ok: false, error: 'La estimación debe estar entre 5 y 240 minutos.' };
      }
      const eta = mins != null ? new Date(now.getTime() + mins * 60_000).toISOString() : undefined;
      const assignment = { providerId: action.providerId, providerName: action.providerName, assignedAt: at, eta, taxi: !!action.taxi, crew: crewFor(action.providerId, c.id) };
      timeline.push(event(at, role, {
        kind: 'assigned', from: c.status, to: t.to,
        text: `Asignado a ${action.providerName}${mins != null ? ` · llegada estimada en ${mins} min` : ' · sin estimación'}${action.taxi ? ` · ${taxiLabel(c).toLowerCase()} para los ocupantes` : ''}`,
      }));
      return { ok: true, value: { ...base, assignment, timeline, searching: undefined } };
    }
    case 'mark_en_route': {
      timeline.push(statusEvent(at, role, c.status, t.to, 'Asistencia en camino'));
      return { ok: true, value: { ...base, timeline } };
    }
    case 'complete': {
      timeline.push(statusEvent(at, role, c.status, t.to, 'Atención completada'));
      return { ok: true, value: { ...base, timeline } };
    }
    case 'withdraw':
    case 'cancel': {
      const reason = action.reason.trim();
      if (reason.length < 2) return { ok: false, error: 'Indica el motivo.' };
      if (reason.length > MAX_MESSAGE) return { ok: false, error: `Usa como máximo ${MAX_MESSAGE} caracteres.` };
      const who = action.type === 'withdraw' ? 'La conductora ya no necesita ayuda' : 'Cancelada por el gestor';
      timeline.push(statusEvent(at, role, c.status, t.to, `${who}: «${reason}»`));
      return {
        ok: true,
        value: { ...base, timeline, searching: undefined, cancellation: { by: role, reason, at, afterAssignment: !!c.assignment } },
      };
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
