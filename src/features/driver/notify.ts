import { helpNoun } from '../../domain/labels';
import { useEffect, useRef, useSyncExternalStore } from 'react';
import type { Case, CaseStatus } from '../../domain/types';
import { track } from '../../lib/analytics';
import { fmtTime } from '../../lib/time';
import { useCases } from '../../state/cases';
import { useDriver } from '../../state/driver';
import { toast } from '../../ui/toast';

/**
 * Tells the driver when the manager changes her case: an in-app notice
 * always, and a system notification when she has allowed it and the app is
 * in the background. (A production app would use push notifications so they
 * also arrive with the app closed; this prototype has no server.)
 */
function message(c: Case): string | null {
  const a = c.assignment;
  const map: Partial<Record<CaseStatus, string>> = {
    reviewing: 'We’re reviewing your request.',
    needs_information: 'We need one more detail. Reply so we can carry on.',
    assigned: `${helpNoun(c) === 'tow' ? 'Tow' : 'Repair van'} assigned${a?.eta ? `: arriving around ${fmtTime(a.eta)}` : ''}.`,
    en_route: a?.crew ? `Your ${helpNoun(c)} is on its way: ${a.crew.truckType.toLowerCase()} ${a.crew.truckPlate}.` : `Your ${helpNoun(c)} is on its way.`,
    on_scene: a?.crew ? `Your ${helpNoun(c)} is here: ${a.crew.truckType.toLowerCase()} ${a.crew.truckPlate}.` : `Your ${helpNoun(c)} is here.`,
    completed: 'Service completed.',
    cancelled: 'Solana Mutual has cancelled your request.',
  };
  return map[c.status] ?? null;
}

export const notificationsSupported = () => typeof window !== 'undefined' && 'Notification' in window;

function permission(): NotificationPermission | 'unsupported' {
  try {
    return notificationsSupported() ? Notification.permission : 'unsupported';
  } catch {
    return 'unsupported';
  }
}

let permVersion = 0;
const permSubs = new Set<() => void>();
export function usePermission() {
  return useSyncExternalStore(
    (fn) => { permSubs.add(fn); return () => permSubs.delete(fn); },
    () => `${permission()}:${permVersion}`,
  ).split(':')[0] as NotificationPermission | 'unsupported';
}

export async function askPermission() {
  try {
    const r = await Notification.requestPermission();
    if (r === 'granted') track('notifications_enabled');
  } catch {
    /* blocked by the browser or the embedding frame */
  }
  permVersion++;
  permSubs.forEach((f) => f());
}

function systemNotify(c: Case, body: string) {
  if (permission() !== 'granted' || !document.hidden) return;
  try {
    const n = new Notification(`allígo · ${c.id}`, { body, icon: './brand/icon-192.png', tag: c.id });
    n.onclick = () => { window.focus(); window.location.hash = `/driver/case/${c.id}`; };
  } catch {
    /* some browsers only allow notifications from a service worker */
  }
}

type Snap = { status: CaseStatus; eta?: string; searching: boolean };
const snap = (c: Case): Snap => ({ status: c.status, eta: c.assignment?.eta, searching: !!c.searching });

export function useCaseUpdates() {
  const cases = useCases();
  const mine = useDriver((s) => s.myCaseIds);
  const prev = useRef<Map<string, Snap> | null>(null);
  useEffect(() => {
    const now = new Map(cases.filter((c) => mine.includes(c.id)).map((c) => [c.id, snap(c)]));
    const before = prev.current;
    prev.current = now;
    if (!before) return;
    for (const c of cases) {
      if (!mine.includes(c.id)) continue;
      const old = before.get(c.id);
      if (!old) continue;
      if (c.timeline.at(-1)?.role !== 'gestor') continue; // only what the manager did
      let body: string | null = null;
      if (old.status !== c.status) body = message(c);
      else if (c.searching && !old.searching) body = 'Still looking for a tow. We’ll let you know as soon as we have one.';
      else if (c.assignment?.eta && !old.eta && old.status === c.status) body = `Arrival time confirmed: your ${helpNoun(c)} arrives around ${fmtTime(c.assignment.eta)}.`;
      else if (c.assignment?.eta && old.eta && c.assignment.eta !== old.eta && c.assignment.delayed) {
        body = `Your ${helpNoun(c)} is running late: new arrival around ${fmtTime(c.assignment.eta)}.`;
      }
      if (!body) continue;
      toast(body, 'info');
      systemNotify(c, body);
    }
  }, [cases, mine]);
}
