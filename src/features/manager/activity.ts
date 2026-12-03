import { useEffect, useRef } from 'react';
import { INCIDENT_LABEL } from '../../domain/labels';
import type { Case } from '../../domain/types';
import { createStore, useStore } from '../../lib/store';
import { useCases } from '../../state/cases';
import { toast } from '../../ui/toast';

/**
 * What changed on the driver's side while the console is open. New requests
 * stay marked «New» until the manager opens them; answers and photos get a
 * short notice. Nothing is announced on first load: only real-time changes.
 */
const freshStore = createStore<{ ids: string[] }>(() => ({ ids: [] }));
export const useFreshIds = () => useStore(freshStore, (s) => s.ids);
export const markSeen = (id: string) => freshStore.set((s) => ({ ids: s.ids.filter((x) => x !== id) }));

export function useDriverActivity() {
  const cases = useCases();
  const prev = useRef<Map<string, Case> | null>(null);
  useEffect(() => {
    const before = prev.current;
    prev.current = new Map(cases.map((c) => [c.id, c]));
    if (!before) return;
    for (const c of cases) {
      const old = before.get(c.id);
      if (!old) {
        if (c.status === 'draft') continue;
        freshStore.set((s) => ({ ids: [...s.ids, c.id] }));
        toast(`${c.id}: new request · ${c.incident.type ? INCIDENT_LABEL[c.incident.type] : ''} · ${c.vehicle.plate}`, 'info');
        continue;
      }
      if (old.status !== 'cancelled' && c.status === 'cancelled' && c.cancellation?.by === 'conductor') {
        toast(`${c.id}: ${c.contact.name.split(' ')[0]} no longer needs help${c.assignment ? `. Let ${c.assignment.providerName} know` : ''}`, 'info');
      }
      if (old.status === 'needs_information' && c.status === 'reviewing') toast(`${c.id}: ${c.contact.name.split(' ')[0]} has replied`, 'info');
      const newPhotos = c.photos.filter((p) => p.addedBy === 'conductor' && !old.photos.some((o) => o.id === p.id)).length;
      const newUpdates = (c.updates ?? []).filter((u) => !old.updates?.some((o) => o.id === u.id));
      for (const u of newUpdates) toast(`${c.id}${u.urgent ? ' · urgent' : ''}: ${c.contact.name.split(' ')[0]} says “${u.text.length > 60 ? `${u.text.slice(0, 57)}…` : u.text}”`, 'info');
      if (newPhotos) toast(`${c.id}: ${newPhotos === 1 ? 'new photo' : `${newPhotos} new photos`}`, 'info');
    }
  }, [cases]);
}
