import { eventId, FINAL_STATUSES, MAX_MESSAGE } from './machine';
import type { Case, DriverUpdate, Result } from './types';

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

export function markUpdateSeen(c: Case, updateId: string, now = new Date()): Result<Case> {
  const u = c.updates?.find((x) => x.id === updateId);
  if (!u) return { ok: false, error: 'No encontramos ese aviso.' };
  if (u.seenAt) return { ok: true, value: c };
  const at = now.toISOString();
  return {
    ok: true,
    value: {
      ...c, updatedAt: at,
      updates: c.updates!.map((x) => (x.id === updateId ? { ...x, seenAt: at } : x)),
      timeline: [...c.timeline, { id: eventId(at), at, role: 'gestor', kind: 'driver_update_seen', text: 'Aviso revisado' }],
    },
  };
}
