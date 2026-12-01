import { useEffect, useSyncExternalStore } from 'react';
import {
  DEFAULT_FILTER, filterFromParams, filterToParams, hasFilterParams, isDefaultFilter, withFilterParams,
  type FilterState, type SortMode,
} from '../../domain/inboxFilter';
import type { AttnKind } from '../../domain/queues';
import type { CaseStatus } from '../../domain/types';
import { useRoute } from '../../lib/router';

/**
 * The inbox filter lives here, in memory, and is mirrored into the address (#/console?q=…&status=…), so it:
 * - survives opening a case (the queue on the left keeps the same list, and J/K walk it);
 * - survives a reload, and can be sent as a link («these are the cases I mean»);
 * - is not lost when a link elsewhere goes to /console or /console/AG-0141 without it: the address gets it back.
 * Memory is the source of truth while typing (an input can't wait for a hashchange); the address wins when it
 * carries a filter of its own (a pasted link, Back).
 */
let state: FilterState = DEFAULT_FILTER;
let booted = false;
const listeners = new Set<() => void>();
const key = (f: FilterState) => filterToParams(f).toString();

function currentHash() {
  const raw = window.location.hash.replace(/^#/, '');
  const [path, qs = ''] = raw.split('?');
  return { path, params: new URLSearchParams(qs) };
}

/** Write the filter into the address of a console route, replacing the entry (no history step per keystroke). */
function writeUrl() {
  const { path, params } = currentHash();
  if (!path.startsWith('/console')) return;
  const same = hasFilterParams(params) ? key(filterFromParams(params)) === key(state) : isDefaultFilter(state);
  if (same) return;
  const qs = withFilterParams(params, state);
  window.location.replace(`#${path}${qs ? `?${qs}` : ''}`);
}

function set(next: FilterState) {
  state = next;
  listeners.forEach((l) => l());
  writeUrl();
}

function boot() {
  if (booted || typeof window === 'undefined') return;
  booted = true;
  const { params } = currentHash();
  if (hasFilterParams(params)) state = filterFromParams(params);
}

const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };

/** Kept by the console (not the inbox), so the filters survive opening a case. */
export function useInboxFilters() {
  boot();
  const f = useSyncExternalStore(subscribe, () => state);
  const { path, params } = useRoute();
  const qs = params.toString();

  // The address changed (a link, Back, a pasted URL): adopt its filter if it has one, otherwise put ours back.
  useEffect(() => {
    const p = new URLSearchParams(qs);
    if (hasFilterParams(p)) {
      const fromUrl = filterFromParams(p);
      if (key(fromUrl) !== key(state)) { state = fromUrl; listeners.forEach((l) => l()); }
    } else {
      writeUrl();
    }
  }, [path, qs]);

  return {
    ...f,
    isDefault: isDefaultFilter(f),
    setQuery: (query: string) => set({ ...state, query }),
    setStatuses: (statuses: Set<CaseStatus>) => set({ ...state, statuses }),
    setAttn: (attn: Set<AttnKind>) => set({ ...state, attn }),
    setSort: (sort: SortMode) => set({ ...state, sort }),
    /** Statuses, alerts and order back to the default; the search too. */
    reset: () => set(DEFAULT_FILTER),
    /** For «Search all cases»: every status ticked, no alert, the search kept. */
    widen: (statuses: Set<CaseStatus>) => set({ ...state, statuses, attn: new Set() }),
  };
}
export type InboxFilters = ReturnType<typeof useInboxFilters>;
