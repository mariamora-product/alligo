import { describe, expect, it } from 'vitest';
import {
  DEFAULT_FILTER, byFilter, facetCounts, filterFromParams, filterToParams, hasFilterParams, matchReason, matchesQuery,
  withFilterParams, type FilterState,
} from './inboxFilter';
import { generateSeed } from './seed';
import type { Case } from './types';

const NOW = Date.parse('2026-11-03T10:00:00Z');
const seed = generateSeed(NOW);
const byId = (id: string) => seed.find((c) => c.id === id)!;
const ids = (cs: Case[]) => cs.map((c) => c.id).sort();
const f = (patch: Partial<FilterState>): FilterState => ({ ...DEFAULT_FILTER, ...patch });

describe('inbox search', () => {
  it('finds a case by key and plate, with or without spaces and hyphens', () => {
    expect(matchesQuery(byId('AG-0139'), 'ag0139')).toBe(true);
    expect(matchesQuery(byId('AG-0139'), '1187 JRM')).toBe(true);
    expect(matchesQuery(byId('AG-0139'), '1187jrm')).toBe(true);
  });

  it('finds the driver by name, without accents, and by any part of it', () => {
    expect(matchesQuery(byId('AG-0138'), 'pena')).toBe(true); // Jorge Peña
    expect(matchesQuery(byId('AG-0134'), 'ivan lara')).toBe(true); // Iván Lara
    expect(matchesQuery(byId('AG-0134'), 'lara ivan')).toBe(true); // any order
    expect(matchesQuery(byId('AG-0134'), 'ivan soto')).toBe(false); // every word must be somewhere
  });

  it('finds a phone however it is typed', () => {
    expect(matchesQuery(byId('AG-0137'), '690 413 903')).toBe(true);
    expect(matchesQuery(byId('AG-0137'), '690413903')).toBe(true);
    expect(matchesQuery(byId('AG-0137'), '69041')).toBe(true);
  });

  it('finds the address, the tow (company or driver) and the policy number', () => {
    expect(matchesQuery(byId('AG-0135'), 'castellana')).toBe(true);
    expect(matchesQuery(byId('AG-0138'), 'cordoba')).toBe(true);
    expect(ids(seed.filter((c) => matchesQuery(c, 'north madrid')))).toEqual(['AG-0132', 'AG-0136']);
    expect(matchesQuery(byId('AG-0134'), 'rocio')).toBe(true); // the tow driver
    expect(matchesQuery(byId('AG-0140'), 'MS-2024-7310')).toBe(true);
    expect(matchesQuery(byId('AG-0140'), 'ms20247310')).toBe(true);
  });

  it('says why a row matched only when the key or plate do not', () => {
    expect(matchReason(byId('AG-0139'), '1187 jrm')).toBeUndefined();
    expect(matchReason(byId('AG-0139'), 'AG-0139')).toBeUndefined();
    expect(matchReason(byId('AG-0138'), 'peña')).toMatchObject({ field: 'name', label: 'Driver', value: 'Jorge Peña' });
    expect(matchReason(byId('AG-0137'), '690 413')).toMatchObject({ field: 'phone' });
    expect(matchReason(byId('AG-0136'), 'north')).toEqual({ field: 'tow', label: 'Tow', value: 'North Madrid Towing' });
    expect(matchReason(byId('AG-0136'), 'sergio')).toEqual({ field: 'tow', label: 'Tow driver', value: 'Sergio M.' });
    expect(matchReason(byId('AG-0139'), '')).toBeUndefined();
  });
});

describe('inbox filter', () => {
  it('nothing ticked = every open case; ticking narrows to exactly those statuses', () => {
    const open = byFilter(seed, DEFAULT_FILTER, NOW);
    expect(open.some((c) => c.status === 'completed')).toBe(false);
    expect(open).toHaveLength(seed.filter((c) => !['completed', 'cancelled'].includes(c.status)).length);
    expect(ids(byFilter(seed, f({ statuses: new Set(['completed']) }), NOW))).toEqual(['AG-0131', 'AG-0132', 'AG-0133']);
  });

  it('the search only looks among the cases the statuses allow', () => {
    expect(byFilter(seed, f({ query: '7702 MFT' }), NOW)).toHaveLength(0); // completed, not open
    expect(ids(byFilter(seed, f({ query: '7702 MFT', statuses: new Set(['completed']) }), NOW))).toEqual(['AG-0131']);
  });

  it('counts say what ticking would show, given the other filters', () => {
    const all = facetCounts(seed, DEFAULT_FILTER, NOW);
    expect(all.status.completed).toBe(3);
    expect(all.status.assigned).toBe(2);
    // With a search, Status counts follow it…
    const north = facetCounts(seed, f({ query: 'north madrid' }), NOW);
    expect(north.status.completed).toBe(1);
    expect(north.status.assigned).toBe(1);
    expect(north.status.submitted).toBe(0);
    // …and a section never shrinks its own counts: ticking Assigned leaves the other statuses' figures as they were.
    const ticked = facetCounts(seed, f({ query: 'north madrid', statuses: new Set(['assigned']) }), NOW);
    expect(ticked.status).toEqual(north.status);
    // Attention counts follow the statuses: only open cases when none is ticked.
    const closed = facetCounts(seed, f({ statuses: new Set(['completed']) }), NOW);
    expect(Object.values(closed.attn).every((n) => n === 0)).toBe(true);
  });
});

describe('inbox filter in the address', () => {
  it('round-trips, and the default writes nothing', () => {
    expect(filterToParams(DEFAULT_FILTER).toString()).toBe('');
    const st = f({ query: 'peña', statuses: new Set(['assigned', 'submitted']), attn: new Set(['tow_late']), sort: 'old' });
    const back = filterFromParams(new URLSearchParams(withFilterParams(new URLSearchParams(), st)));
    expect(back.query).toBe('peña');
    expect([...back.statuses]).toEqual(['submitted', 'assigned']); // fixed order
    expect([...back.attn]).toEqual(['tow_late']);
    expect(back.sort).toBe('old');
  });

  it('is readable and ignores what it does not know', () => {
    expect(withFilterParams(new URLSearchParams(), f({ statuses: new Set(['submitted', 'reviewing']) }))).toBe('status=submitted,reviewing');
    const p = new URLSearchParams('status=assigned,bogus&alert=nope&order=sideways');
    expect(hasFilterParams(p)).toBe(true);
    const st = filterFromParams(p);
    expect([...st.statuses]).toEqual(['assigned']);
    expect(st.attn.size).toBe(0);
    expect(st.sort).toBe('urgent');
    expect(hasFilterParams(new URLSearchParams(''))).toBe(false);
  });
});
