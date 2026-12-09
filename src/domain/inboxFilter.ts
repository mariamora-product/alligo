import { ALL_STATUSES, ATTENTION, OPEN_STATUSES, type AttnKind } from './queues';
import type { Case, CaseStatus } from './types';

/**
 * The inbox filter as plain data: what to search, which statuses and alerts, which order. Pure, so the inbox, the
 * J/K shortcuts, the counts in Filter and the URL all agree. See DESIGN_DECISIONS 16c and 16h.
 */
export type SortMode = 'urgent' | 'old' | 'new';
export const SORT_MODES: SortMode[] = ['urgent', 'old', 'new'];

export interface FilterState {
  query: string;
  /** Nothing ticked = every open case. Ticking narrows to exactly those statuses (Completed or Cancelled included). */
  statuses: ReadonlySet<CaseStatus>;
  attn: ReadonlySet<AttnKind>;
  sort: SortMode;
}

export const DEFAULT_FILTER: FilterState = { query: '', statuses: new Set(), attn: new Set(), sort: 'urgent' };

export const isDefaultFilter = (f: FilterState) =>
  !f.query.trim() && f.statuses.size === 0 && f.attn.size === 0 && f.sort === 'urgent';

/* ---------- Search ---------- */

/** Lower case, no accents: «Peña» finds «pena» and the other way round. */
const fold = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
/** Also without spaces, hyphens, dots, slashes or a leading +: «4821LKM», «600123456», «SM-2024…» as typed. */
const compact = (s: string) => fold(s).replace(/[\s\-./+()]/g, '');

export type MatchField = 'key' | 'plate' | 'name' | 'phone' | 'address' | 'tow' | 'policy';

/**
 * Where to look, in the order a match is reported. One entry per value, so «why it matched» names just that value
 * («Tow driver: Sergio M.», not the whole assignment). Key and plate are on every row, so they need no explanation.
 */
function fields(c: Case): Array<{ field: MatchField; label: string; value: string }> {
  const a = c.assignment;
  const all: Array<{ field: MatchField; label: string; value: string | undefined }> = [
    { field: 'key', label: 'Key', value: c.id },
    { field: 'plate', label: 'Plate', value: c.vehicle.plate },
    { field: 'name', label: 'Driver', value: c.contact.name },
    { field: 'name', label: 'Policyholder', value: c.policy.holder },
    { field: 'phone', label: 'Phone', value: c.contact.phone },
    { field: 'address', label: 'Address', value: c.location.address },
    { field: 'address', label: 'Landmark', value: c.location.reference },
    { field: 'tow', label: 'Tow', value: a?.providerName },
    { field: 'tow', label: 'Tow driver', value: a?.crew?.driverName },
    { field: 'tow', label: 'Tow truck', value: a?.crew?.truckPlate },
    { field: 'tow', label: 'Taxi', value: a?.taxiCompany },
    { field: 'policy', label: 'Policy', value: c.policy.number },
  ];
  return all.filter((f): f is { field: MatchField; label: string; value: string } => !!f.value);
}

const tokens = (q: string) => fold(q).split(/\s+/).filter(Boolean);

/** A token is found in a value as written («gran via») or squeezed («4821lkm», «600123456»). */
const has = (value: string, token: string) => fold(value).includes(token) || (compact(token) !== '' && compact(value).includes(compact(token)));

/**
 * Every word of the query must appear somewhere in the case («elena 600» = Elena, on a 600 number). The whole
 * query squeezed also counts, so «4821 LKM» matches a plate stored as «4821LKM» and «600 12 34 56» a phone.
 */
export function matchesQuery(c: Case, query: string): boolean {
  const ts = tokens(query);
  if (!ts.length) return true;
  const fs = fields(c);
  const whole = compact(query);
  if (whole && fs.some((f) => compact(f.value).includes(whole))) return true;
  return ts.every((t) => fs.some((f) => has(f.value, t)));
}

/**
 * Why a row is in the results when it isn't obvious: the first field, other than key and plate (always on the row),
 * where the query was found. Undefined when the key or plate explains it, or there is no query.
 */
export function matchReason(c: Case, query: string): { field: MatchField; label: string; value: string } | undefined {
  const ts = tokens(query);
  if (!ts.length) return undefined;
  const fs = fields(c);
  const whole = compact(query);
  const hit = (f: { value: string }) => (whole && compact(f.value).includes(whole)) || ts.some((t) => has(f.value, t));
  const visible = fs.filter((f) => f.field === 'key' || f.field === 'plate');
  const explained = (whole && visible.some((f) => compact(f.value).includes(whole))) || ts.every((t) => visible.some((f) => has(f.value, t)));
  if (explained) return undefined;
  return fs.find((f) => f.field !== 'key' && f.field !== 'plate' && hit(f));
}

/* ---------- Filtering and counts ---------- */

const statusOk = (f: FilterState, c: Case) => (f.statuses.size === 0 ? OPEN_STATUSES.includes(c.status) : f.statuses.has(c.status));
const attnOk = (f: FilterState, c: Case, now: number) => f.attn.size === 0 || ATTENTION.some((k) => f.attn.has(k.value) && k.match(c, now));

export function byFilter(cases: Case[], f: FilterState, now: number): Case[] {
  return cases.filter((c) => statusOk(f, c) && attnOk(f, c, now) && matchesQuery(c, f.query));
}

/**
 * The figure next to each option says how many cases you would see if you ticked it, given everything else that is
 * set: Status counts respect the search and the alerts; Attention counts respect the search and the statuses (open
 * ones when none is ticked). Ticking within a section widens it (OR), so a section never narrows its own counts.
 */
export function facetCounts(cases: Case[], f: FilterState, now: number) {
  const forStatus = cases.filter((c) => attnOk(f, c, now) && matchesQuery(c, f.query));
  const forAttn = cases.filter((c) => statusOk(f, c) && matchesQuery(c, f.query));
  return {
    status: Object.fromEntries(ALL_STATUSES.map((st) => [st, forStatus.filter((c) => c.status === st).length])) as Record<CaseStatus, number>,
    attn: Object.fromEntries(ATTENTION.map((k) => [k.value, forAttn.filter((c) => k.match(c, now)).length])) as Record<AttnKind, number>,
  };
}

/* ---------- URL ---------- */

/** Keys used in the address: #/console/AG-0141?q=elena&status=reviewing,assigned&alert=tow_late&order=old */
const KEYS = ['q', 'status', 'alert', 'order'] as const;
const ATTN_VALUES = ATTENTION.map((k) => k.value);

export const hasFilterParams = (p: URLSearchParams) => KEYS.some((k) => p.has(k));

export function filterFromParams(p: URLSearchParams): FilterState {
  const list = (k: string) => (p.get(k) ?? '').split(',').map((s) => s.trim()).filter(Boolean);
  const order = p.get('order') as SortMode | null;
  return {
    query: p.get('q') ?? '',
    statuses: new Set(list('status').filter((s): s is CaseStatus => (ALL_STATUSES as string[]).includes(s))),
    attn: new Set(list('alert').filter((s): s is AttnKind => (ATTN_VALUES as string[]).includes(s))),
    sort: order && SORT_MODES.includes(order) ? order : 'urgent',
  };
}

/** Only what differs from the default, in a fixed order, so the same filter always gives the same address. */
export function filterToParams(f: FilterState): URLSearchParams {
  const p = new URLSearchParams();
  if (f.query.trim()) p.set('q', f.query);
  if (f.statuses.size) p.set('status', ALL_STATUSES.filter((s) => f.statuses.has(s)).join(','));
  if (f.attn.size) p.set('alert', ATTN_VALUES.filter((s) => f.attn.has(s)).join(','));
  if (f.sort !== 'urgent') p.set('order', f.sort);
  return p;
}

/** Keeps any other query parameters the route had (none today), replacing only the filter's own. */
export function withFilterParams(existing: URLSearchParams, f: FilterState): string {
  const p = new URLSearchParams(existing);
  KEYS.forEach((k) => p.delete(k));
  filterToParams(f).forEach((v, k) => p.set(k, v));
  // Commas are safe in a fragment and much easier to read than %2C.
  return p.toString().replace(/%2C/gi, ',');
}
