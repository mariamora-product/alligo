import { eventId, FINAL_STATUSES, MAX_MESSAGE } from './machine';
import type { Case, CasePatch, DriverUpdate, Result } from './types';

/**
 * After sending, the driver can't edit the request: the manager may already
 * have sent a tow to that location, and a silent change would be dangerous.
 * Instead she sends a short update. It reaches the manager as a notice and
 * stays in the timeline; the manager decides what to change. Status never moves.
 */
export const QUICK_UPDATES = ['Me he movido de sitio', 'Somos más personas', 'El coche ya arranca'] as const;

export function canSendUpdate(c: Case) {
  return c.status !== 'draft' && !FINAL_STATUSES.includes(c.status);
}

export const unseenUpdates = (c: Case) => (c.updates ?? []).filter((u) => !u.seenAt);

export function addDriverUpdate(c: Case, text: string, now = new Date()): Result<Case> {
  const t = text.trim();
  if (!canSendUpdate(c)) return { ok: false, error: 'Esta solicitud ya está cerrada.' };
  if (t.length < 3) return { ok: false, error: 'Cuéntanos qué ha cambiado.' };
  if (t.length > MAX_MESSAGE) return { ok: false, error: `Usa como máximo ${MAX_MESSAGE} caracteres.` };
  const at = now.toISOString();
  const u: DriverUpdate = { id: `UP-${Date.parse(at).toString(36)}-${(c.updates?.length ?? 0) + 1}`, at, text: t, urgent: c.status === 'en_route' };
  return {
    ok: true,
    value: {
      ...c, updatedAt: at, updates: [...(c.updates ?? []), u],
      timeline: [...c.timeline, { id: eventId(at), at, role: 'conductor', kind: 'driver_update', text: `Aviso${u.urgent ? ' urgente' : ''}: «${t}»` }],
    },
  };
}

export function markUpdateSeen(c: Case, updateId: string, now = new Date(), resolution?: string): Result<Case> {
  const u = c.updates?.find((x) => x.id === updateId);
  if (!u) return { ok: false, error: 'No encontramos ese aviso.' };
  if (u.seenAt) return { ok: true, value: c };
  const at = now.toISOString();
  return {
    ok: true,
    value: {
      ...c, updatedAt: at,
      updates: c.updates!.map((x) => (x.id === updateId ? { ...x, seenAt: at, resolution } : x)),
      timeline: [...c.timeline, { id: eventId(at), at, role: 'gestor', kind: 'driver_update_seen', text: 'Aviso revisado' }],
    },
  };
}

/**
 * The manager corrects the request (new place, more people) after a notice or a call.
 * Only real changes are applied and listed; the status never moves. A new address
 * drops the old coordinates: the map must not point to where the car no longer is.
 */
export function correctCase(c: Case, patch: CasePatch, now = new Date()): Result<{ case: Case; summary: string }> {
  if (!canSendUpdate(c)) return { ok: false, error: 'Esta solicitud ya está cerrada.' };
  const changes: string[] = [];
  let location = c.location;
  let incident = c.incident;
  const address = patch.address?.trim();
  const reference = patch.reference?.trim();
  if (address !== undefined && address !== c.location.address) {
    if (address.length < 3) return { ok: false, error: 'Escribe la nueva dirección o punto kilométrico.' };
    location = { address, reference: reference ?? c.location.reference, source: 'gestor' };
    changes.push('ubicación');
  } else if (reference !== undefined && reference !== c.location.reference) {
    location = { ...location, reference };
    changes.push('referencia');
  }
  const occupants = patch.occupants ?? c.incident.occupants ?? 1;
  const children = Math.min(patch.children ?? c.incident.children ?? 0, Math.max(0, occupants - 1));
  if (occupants !== (c.incident.occupants ?? 1) || children !== (c.incident.children ?? 0)) {
    if (occupants < 1 || occupants > 9) return { ok: false, error: 'Indica entre 1 y 9 personas.' };
    incident = { ...incident, occupants, children };
    changes.push('personas');
  }
  if (!changes.length) return { ok: false, error: 'No has cambiado ningún dato.' };
  const at = now.toISOString();
  // All three nouns are feminine: «Ubicación actualizada», «Ubicación y personas actualizadas».
  const list = changes.length > 1 ? `${changes.slice(0, -1).join(', ')} y ${changes.at(-1)}` : changes[0];
  const summary = `${list.replace(/^./, (m) => m.toUpperCase())} ${changes.length > 1 || changes[0] === 'personas' ? 'actualizadas' : 'actualizada'}`;
  const parts = [
    changes.includes('ubicación') && `ubicación: ${location.address}`,
    changes.includes('referencia') && `referencia: ${location.reference || '—'}`,
    changes.includes('personas') && `personas: ${occupants}${children ? `, ${children} con sillita` : ''}`,
  ].filter(Boolean);
  return {
    ok: true,
    value: {
      summary,
      case: {
        ...c, location, incident, updatedAt: at,
        timeline: [...c.timeline, { id: eventId(at), at, role: 'gestor', kind: 'corrected', text: `Datos corregidos · ${parts.join(' · ')}` }],
      },
    },
  };
}

/**
 * The tow is running late: the manager sets a new arrival time. Telling the driver a
 * real new time is better than a countdown stuck at zero. Status never moves.
 */
export function reviseEta(c: Case, minutes: number, now = new Date()): Result<Case> {
  if (c.status !== 'assigned' && c.status !== 'en_route') return { ok: false, error: 'Solo se puede cambiar la hora con la grúa asignada.' };
  if (!Number.isInteger(minutes) || minutes < 5 || minutes > 240) return { ok: false, error: 'Escribe un número entero entre 5 y 240.' };
  const at = now.toISOString();
  const eta = new Date(now.getTime() + minutes * 60_000).toISOString();
  const delayed = !c.assignment!.eta || Date.parse(eta) > Date.parse(c.assignment!.eta);
  return {
    ok: true,
    value: {
      ...c, updatedAt: at,
      assignment: { ...c.assignment!, eta, delayed: c.assignment!.delayed || delayed },
      timeline: [...c.timeline, { id: eventId(at), at, role: 'gestor', kind: 'note', text: `Nueva hora estimada: en ${minutes} min${delayed ? ' (retraso)' : ''}` }],
    },
  };
}

/** No provider can take it now: say so to the driver instead of leaving her in silence. */
export function markSearching(c: Case, note: string, now = new Date()): Result<Case> {
  if (c.status !== 'reviewing') return { ok: false, error: 'Solo mientras revisas la solicitud.' };
  if (c.searching) return { ok: true, value: c };
  const at = now.toISOString();
  const text = note.trim();
  return {
    ok: true,
    value: {
      ...c, updatedAt: at, searching: { since: at, note: text || undefined },
      timeline: [...c.timeline, { id: eventId(at), at, role: 'gestor', kind: 'note', text: `Sin proveedor disponible: seguimos buscando${text ? ` · ${text}` : ''}` }],
    },
  };
}
