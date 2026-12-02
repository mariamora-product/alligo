import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useFreshIds } from './activity';
import clsx from 'clsx';
import { CAN_CONTINUE_LABEL, INCIDENT_LABEL, STATUS_COPY, vehicleTypeLabel } from '../../domain/labels';
import type { Case, CaseStatus } from '../../domain/types';
import { navigate, Link } from '../../lib/router';
import { fmtAge } from '../../lib/time';
import { useNow } from '../../lib/useNow';
import { useCases } from '../../state/cases';
import { IconChevronDown, IconSearch, IconX } from '../../ui/icons';
import { isTowLate, nextStepDeadline } from '../../domain/sla';
import { childrenOf, occupantsLabel, occupantsOf, taxiSuggested } from '../../domain/occupants';
import { unseenUpdates } from '../../domain/updates';
import { byUrgency, HURT_LABEL } from '../../domain/priority';
import { ALL_STATUSES, ATTENTION, topAlert, type AttnKind } from '../../domain/queues';
import { byFilter, facetCounts, matchReason, matchesQuery, type SortMode } from '../../domain/inboxFilter';
import { useInboxFilters, type InboxFilters } from './filterStore';
import { AttentionIndicator, Button, StatusBadge } from '../../ui/primitives';

/**
 * The inbox: a search box (key, plate, name, phone, address, tow, policy), one «Filter» (statuses as their labels,
 * alerts, order) and the applied filters as removable chips under them. No «Needs attention» group:
 * it would lump a late tow with a form overdue by a minute. The order and the Attention column say which comes first.
 */

const SORTS: Array<{ value: SortMode; label: string; summary: string }> = [
  { value: 'urgent', label: 'Most urgent first', summary: 'most urgent first' },
  { value: 'old', label: 'Oldest first', summary: 'oldest first' },
  { value: 'new', label: 'Newest first', summary: 'newest first' },
];

export { useInboxFilters };
export type { InboxFilters, SortMode };

/** The rows the agent sees, in order. Shared by the inbox and the J/K shortcuts, so both agree on «next». */
export function useInboxRows(f: InboxFilters) {
  const all = useCases();
  const now = useNow();
  const minute = Math.floor(now / 60_000);
  return useMemo(() => {
    const live = all.filter((c) => c.status !== 'draft');
    const rows = byFilter(live, f, now).sort((a, b) => {
      if (f.sort === 'urgent') return byUrgency(a, b);
      const d = Date.parse(a.submittedAt ?? a.createdAt) - Date.parse(b.submittedAt ?? b.createdAt);
      return f.sort === 'old' ? d : -d;
    });
    const counts = facetCounts(live, f, now);
    // When the search finds nothing here, how many it would find in every status with no alert ticked.
    const elsewhere = f.query.trim() && !rows.length ? live.filter((c) => matchesQuery(c, f.query)).length : 0;
    return { live, rows, now, counts, elsewhere };
  }, [all, f.query, f.statuses, f.attn, f.sort, minute]); // eslint-disable-line react-hooks/exhaustive-deps
}

export function Inbox({ selectedId, compact, f }: { selectedId?: string; compact?: boolean; f: InboxFilters }) {
  const { rows, now, counts, elsewhere } = useInboxRows(f);
  const { query, setQuery, statuses, setStatuses, attn, setAttn, sort, setSort, isDefault, reset, widen } = f;
  // Open here, not inside Filter, so a chip can open it.
  const [filterOpen, setFilterOpen] = useState(false);

  return (
    <div className={clsx(compact && 'flex min-h-0 flex-col')}>
      <section aria-labelledby="inbox-h" className="flex min-h-0 min-w-0 flex-col">
        {/* Next to an open case the queue scrolls, but the search, Filter and what is applied stay in view. */}
        <div className={clsx(compact && 'sticky top-0 z-20 -mx-4 -mt-5 border-b border-line bg-canvas px-4 pb-3 pt-5')}>
          <h1 id="inbox-h" className={clsx('font-bold', compact ? 'text-[22px] leading-8' : 'text-[28px] leading-9')}>Requests</h1>

          {/* Phones: search on its own row, Filter under it. Wider, and in the queue pane: both on one row. */}
          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            <div className={clsx('relative min-w-0 basis-full sm:flex-1 sm:basis-0', !compact && 'sm:max-w-[400px]')}>
              <label htmlFor="q" className="sr-only">Search by key, plate, name, phone, address, tow or policy</label>
              <IconSearch size={16} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-ink-2" />
              <input id="q" type="search" value={query} onChange={(e) => setQuery(e.target.value)}
                placeholder={compact ? 'Key, plate, name…' : 'Key, plate, name, phone, address, tow, policy'}
                spellCheck={false} autoComplete="off"
                onKeyDown={(e) => { if (e.key === 'Escape' && query) { e.preventDefault(); setQuery(''); } }}
                className={clsx('block min-h-12 w-full rounded-[4px] border border-[#8590a2] bg-surface pl-8 text-[16px] sm:min-h-9 sm:text-[14px] text-ink placeholder:text-ink-2 focus:border-indigo focus:outline-1 focus:outline-indigo focus:outline-offset-0', query ? 'pr-9' : 'pr-2')} />
              {query && (
                <button type="button" aria-label="Clear search" onClick={() => setQuery('')}
                  className="absolute right-1 top-1/2 grid size-7 -translate-y-1/2 place-items-center rounded-[4px] text-ink-2 hover:bg-hover active:bg-pressed hover:text-ink">
                  <IconX size={14} />
                </button>
              )}
            </div>
            <FilterPanel open={filterOpen} setOpen={setFilterOpen} align={compact ? 'right' : 'left'} activeCount={statuses.size + attn.size + (sort !== 'urgent' ? 1 : 0)}
              sort={{ value: sort, onChange: (v) => setSort(v as SortMode), options: SORTS }}
              sections={[
                { label: 'Status', selected: statuses as ReadonlySet<string>, onChange: (v) => setStatuses(v as Set<CaseStatus>),
                  options: ALL_STATUSES.map((st) => ({ value: st, node: <StatusBadge status={st} />, count: counts.status[st] })) },
                { label: 'Attention', selected: attn as ReadonlySet<string>, onChange: (v) => setAttn(v as Set<AttnKind>),
                  options: ATTENTION.map((k) => ({ value: k.value, node: <span>{k.label}</span>, count: counts.attn[k.value] })) },
              ]} />
          </div>

          {/* What is applied, each removable on its own. Nothing ticked (every open case) shows nothing here. */}
          {(statuses.size > 0 || attn.size > 0 || sort !== 'urgent') && (
            <ul aria-label="Applied filters" className="mt-2 flex flex-wrap items-center gap-1.5">
              {statuses.size > 0 && (
                <Chip {...sectionSummary({ group: 'Status', many: 'statuses', all: 'All statuses' }, ALL_STATUSES.filter((st) => statuses.has(st)).map((st) => STATUS_COPY[st].manager), ALL_STATUSES.length)}
                  onEdit={() => setFilterOpen(true)} onRemove={() => setStatuses(new Set())} />
              )}
              {attn.size > 0 && (
                <Chip {...sectionSummary({ group: 'Attention', many: 'alerts', all: 'Any alert' }, ATTENTION.filter((k) => attn.has(k.value)).map((k) => k.label), ATTENTION.length)}
                  onEdit={() => setFilterOpen(true)} onRemove={() => setAttn(new Set())} />
              )}
              {sort !== 'urgent' && <Chip text={SORTS.find((o) => o.value === sort)!.label} name={`Order: ${SORTS.find((o) => o.value === sort)!.label}`} onEdit={() => setFilterOpen(true)} onRemove={() => setSort('urgent')} />}
              <li>
                <button type="button" onClick={reset}
                  className="min-h-7 rounded-[4px] px-1.5 text-[13px] font-medium text-ink-2 underline-offset-2 hover:bg-hover hover:text-ink">Clear filters</button>
              </li>
            </ul>
          )}

          <p className={clsx('text-[13px] text-ink-2', compact ? 'mt-2' : 'mt-3')} aria-live="polite">
            {rows.length} {statuses.size === 0 ? 'open ' : ''}{rows.length === 1 ? 'case' : 'cases'}{query.trim() ? ` matching “${query.trim()}”` : ''} · {SORTS.find((o) => o.value === sort)!.summary}
          </p>
        </div>

        {rows.length === 0 ? (
          <div className="mt-3 rounded-[var(--radius-ui)] border border-line bg-surface p-8 text-center">
            <p className="font-semibold">
              {query.trim() ? `No ${statuses.size === 0 && attn.size === 0 ? 'open case' : 'case with these filters'} matches “${query.trim()}”.` : !isDefault ? 'No cases with these filters.' : 'No open requests.'}
            </p>
            {/* Plates and phones are often searched for a case that is already closed. */}
            {elsewhere > 0 ? (
              <Button variant="secondary" className="mt-3" onClick={() => widen(new Set(ALL_STATUSES))}>
                Search all cases ({elsewhere})
              </Button>
            ) : query.trim() && statuses.size === 0 && attn.size === 0 && sort === 'urgent' && (
              /* Only the search narrows: clear it here. Otherwise «Clear filters» is next to the chips (one of it, 16c). */
              <Button variant="secondary" className="mt-3" onClick={() => setQuery('')}>Clear search</Button>
            )}
          </div>
        ) : compact ? (
          <>
            <ul className="mt-3 flex flex-col overflow-hidden rounded-[var(--radius-ui)] border border-line bg-surface">
              {rows.map((c) => <QueueItem key={c.id} c={c} now={now} selected={c.id === selectedId} query={query} />)}
            </ul>
            <p className="mt-3 text-[12px] text-ink-2">
              <kbd className="rounded-[3px] border border-line-strong bg-surface px-1 font-sans text-[11px] font-semibold text-ink">J</kbd> next ·{' '}
              <kbd className="rounded-[3px] border border-line-strong bg-surface px-1 font-sans text-[11px] font-semibold text-ink">K</kbd> previous case in this list
            </p>
          </>
        ) : (
          <>
            <ul className="mt-2 flex flex-col gap-2 md:hidden">
              {rows.map((c) => <CardRow key={c.id} c={c} now={now} query={query} />)}
            </ul>
            <div className="mt-2 overflow-x-auto rounded-[var(--radius-ui)] border border-line bg-surface scrollbar-thin max-md:hidden">
              <table className="w-full border-collapse text-left text-[15px]">
                <caption className="sr-only">Solana Mutual cases, in the order chosen in Filter.</caption>
                <thead className="border-b border-line bg-soft text-[13px] text-ink-2">
                  <tr>
                    <th scope="col" className="px-3 py-2 font-semibold">Key</th>
                    <th scope="col" className="px-3 py-2 font-semibold">Attention</th>
                    <th scope="col" className="px-3 py-2 font-semibold">Problem</th>
                    <th scope="col" className="px-3 py-2 font-semibold">Vehicle</th>
                    <th scope="col" className="px-3 py-2 font-semibold">People</th>
                    <th scope="col" className="px-3 py-2 font-semibold">Status</th>
                    <th scope="col" aria-sort={sort === 'old' ? 'ascending' : sort === 'new' ? 'descending' : undefined} className="px-3 py-2 font-semibold">Age</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((c) => <Row key={c.id} c={c} now={now} selected={c.id === selectedId} query={query} />)}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>
    </div>
  );
}

/**
 * One chip per section, not per option, so even with everything ticked there are at most three (Status, Attention,
 * Order) and they fit on one line in the queue pane. No «Status:» on the chip: the text says it on its own. One
 * option is named («Assigned», «Tow running late»), two or more are counted («3 statuses», «2 alerts»), all of
 * them read «All statuses» / «Any alert». Screen readers still hear the section («Status: Assigned»). The text opens
 * Filter to adjust; the × clears that section. Outlined, not filled: the only filled tags are status lozenges (16c).
 */
function sectionSummary(s: { group: string; many: string; all: string }, labels: string[], total: number) {
  if (labels.length === total) return { text: s.all, name: s.all };
  if (labels.length === 1) return { text: labels[0], name: `${s.group}: ${labels[0]}` };
  return { text: `${labels.length} ${s.many}`, name: `${labels.length} ${s.many}` };
}

function Chip({ text, name, onEdit, onRemove }: { text: string; name: string; onEdit: () => void; onRemove: () => void }) {
  return (
    <li className="inline-flex min-h-7 max-w-full items-center rounded-[4px] border border-[#8590a2] bg-surface text-[13px] font-medium text-ink">
      <button type="button" onClick={onEdit} aria-label={`${name}. Change in Filter`}
        className="min-h-7 truncate rounded-l-[3px] pl-2 pr-1 text-left hover:bg-hover active:bg-pressed">{text}</button>
      <button type="button" aria-label={`Remove filter ${name}`} onClick={onRemove}
        className="grid size-7 shrink-0 place-items-center rounded-r-[3px] text-ink-2 hover:bg-hover active:bg-pressed hover:text-ink">
        <IconX size={12} />
      </button>
    </li>
  );
}

/** Why a row is here when the key and plate don't say it: «Driver: Elena Ruiz», with the words found marked. */
function MatchLine({ c, query, className }: { c: Case; query: string; className?: string }) {
  const m = matchReason(c, query);
  if (!m) return null;
  return (
    <span className={clsx('block truncate text-[13px] text-ink-2', className)}>
      {m.label}: <Highlight text={m.value} query={query} />
    </span>
  );
}

function Highlight({ text, query }: { text: string; query: string }) {
  const fold = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const folded = fold(text);
  const words = fold(query).split(/\s+/).filter((w) => w.length > 1);
  // Accents fold one-to-one for the letters we see in names and streets; if not, show the text unmarked.
  if (!words.length || folded.length !== text.length) return <>{text}</>;
  const marks = new Array<boolean>(text.length).fill(false);
  for (const w of words) for (let i = folded.indexOf(w); i >= 0; i = folded.indexOf(w, i + 1)) marks.fill(true, i, i + w.length);
  // «North Madrid» reads as one mark, not two with a gap.
  for (let i = 1; i < text.length - 1; i++) if (text[i] === ' ' && marks[i - 1] && marks[i + 1]) marks[i] = true;
  const parts: Array<{ t: string; on: boolean }> = [];
  for (let i = 0; i < text.length; i++) {
    const last = parts[parts.length - 1];
    if (last && last.on === marks[i]) last.t += text[i]; else parts.push({ t: text[i], on: marks[i] });
  }
  return <>{parts.map((p, i) => (p.on ? <mark key={i} className="rounded-[2px] bg-[#fff3c4] px-px text-ink">{p.t}</mark> : <span key={i}>{p.t}</span>))}</>;
}

type Opt = { value: string; node: ReactNode; count: number };

/**
 * Jira-style «Filter» button: one quiet outlined button that opens a panel with every filter
 * (status, attention) as checkbox lists. Once something narrows the list it turns light blue and shows how many.
 * «Clear filters» lives next to the chips, not in here: there is one of it (16c).
 */
function FilterPanel({ sections, sort, activeCount, align = 'left', open, setOpen }: {
  sections: Array<{ label: string; options: Opt[]; selected: ReadonlySet<string>; onChange: (v: Set<string>) => void }>;
  sort: { value: string; onChange: (v: string) => void; options: Array<{ value: string; label: string }> };
  activeCount: number;
  open: boolean; setOpen: (o: boolean | ((o: boolean) => boolean)) => void;
  /** In the queue pane Filter sits at the right edge, so the panel opens leftwards and stays inside the pane. */
  align?: 'left' | 'right';
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: PointerEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !ref.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', close); document.addEventListener('keydown', close);
    return () => { document.removeEventListener('pointerdown', close); document.removeEventListener('keydown', close); };
  }, [open]);
  const on = activeCount > 0;
  return (
    <div ref={ref} className="relative">
      <button type="button" aria-expanded={open} aria-haspopup="true" onClick={() => setOpen((o) => !o)}
        className={clsx('inline-flex min-h-12 items-center gap-1.5 rounded-[4px] border px-3.5 text-[16px] font-medium transition-colors sm:min-h-9 sm:px-3 sm:text-[14px]',
          on ? 'border-accent/35 bg-selected text-accent hover:bg-selected-hover' : 'border-[#8590a2] bg-surface text-ink hover:bg-hover active:bg-pressed')}>
        Filter
        {on && <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-accent px-1 text-[12px] font-semibold leading-none text-white tabular">{activeCount}</span>}
        <IconChevronDown size={16} className={clsx('transition-transform duration-150', open && 'rotate-180')} />
      </button>
      {open && <div aria-hidden="true" className="fixed inset-0 z-30 bg-[rgb(34_39_73/0.4)] sm:hidden" onClick={() => setOpen(false)} />}
      {open && (
        /* Phones: a bottom sheet across the full width (thumb reach, nothing cut off). Larger screens: a dropdown. */
        <div className={clsx('z-40 border-line bg-surface py-2',
          'fixed inset-x-0 bottom-0 max-h-[85dvh] overflow-y-auto rounded-t-[12px] border-t pb-[max(12px,env(safe-area-inset-bottom))] shadow-[0_-8px_24px_rgba(34,39,73,0.18)]',
          align === 'right' ? 'sm:right-0' : 'sm:left-0', 'sm:absolute sm:inset-x-auto sm:bottom-auto sm:top-full sm:mt-1 sm:max-h-none sm:w-[300px] sm:rounded-[4px] sm:border sm:pb-2 sm:shadow-[0_8px_16px_-4px_rgba(9,30,66,0.25),0_0_1px_rgba(9,30,66,0.31)]')}>
          <div className="flex items-center justify-between px-4 pb-1 pt-1 sm:hidden">
            <p className="text-[17px] font-bold">Filter</p>
            <button type="button" onClick={() => setOpen(false)} className="min-h-11 rounded-[4px] px-3 text-[15px] font-semibold text-ink hover:bg-hover">Done</button>
          </div>
          {sections.map((sec, si) => (
            <div key={sec.label} role="group" aria-label={sec.label} className={clsx(si > 0 && 'mt-2 border-t border-line pt-2')}>
              <p className="px-4 pb-1 text-[12px] font-semibold uppercase tracking-[0.04em] text-ink-2 sm:px-3">{sec.label}</p>
              {sec.options.map((o) => (
                <label key={o.value} className="flex min-h-12 cursor-pointer items-center gap-3 px-4 text-[16px] hover:bg-hover active:bg-pressed sm:min-h-9 sm:gap-2.5 sm:px-3 sm:text-[14px]">
                  <input type="checkbox" checked={sec.selected.has(o.value)}
                    onChange={() => { const n = new Set(sec.selected); if (n.has(o.value)) n.delete(o.value); else n.add(o.value); sec.onChange(n); }}
                    className="size-5 accent-[var(--color-indigo)] sm:size-4" />
                  {o.node}
                  <span className="ml-auto pl-4 tabular text-[13px] text-ink-2">{o.count}</span>
                </label>
              ))}
            </div>
          ))}
          <div role="radiogroup" aria-label="Order" className="mt-2 border-t border-line pt-2">
            <p className="px-4 pb-1 text-[12px] font-semibold uppercase tracking-[0.04em] text-ink-2 sm:px-3">Order</p>
            {sort.options.map((o) => (
              <label key={o.value} className="flex min-h-12 cursor-pointer items-center gap-3 px-4 text-[16px] hover:bg-hover active:bg-pressed sm:min-h-9 sm:gap-2.5 sm:px-3 sm:text-[14px]">
                <input type="radio" name="inbox-order" checked={sort.value === o.value} onChange={() => sort.onChange(o.value)}
                  className="size-5 accent-[var(--color-indigo)] sm:size-4" />
                {o.label}
              </label>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

/** Queue pane next to an open case: two short lines per case, the open one marked. */
function QueueItem({ c, now, selected, query }: { c: Case; now: number; selected: boolean; query: string }) {
  const isFresh = useFreshIds().includes(c.id);
  return (
    <li className="border-b border-line last:border-0">
      <Link to={`/console/${c.id}`} aria-current={selected ? 'page' : undefined}
        className={clsx('block px-3.5 py-3',
          selected ? 'bg-selected shadow-[inset_3px_0_0_var(--color-accent)] hover:bg-selected-hover' : 'hover:bg-hover active:bg-pressed',
          isFresh && !selected && 'anim-in shadow-[inset_3px_0_0_var(--color-coral)]')}>
        <span className="flex items-center justify-between gap-2">
          <span className="flex shrink-0 items-center gap-2">
            <span className={clsx('tabular whitespace-nowrap', c.status === 'submitted' ? 'font-bold' : 'font-semibold')}>{c.id}</span>
            {isFresh && <span className="rounded-[4px] bg-coral px-1.5 text-[12px] font-semibold text-on-coral">New</span>}
          </span>
          <StatusBadge status={c.status} />
        </span>
        <span className="mt-0.5 block text-[13px] text-ink-2 tabular">{vehicleTypeLabel(c.vehicle)} · {c.vehicle.plate} · {fmtAge(c.submittedAt ?? c.createdAt, now)}</span>
        <MatchLine c={c} query={query} className="mt-0.5" />
        {c.incident.emergencyCalled && <span className="mt-1.5 block"><Hurt /></span>}
        <span className="mt-1.5 block"><Attention c={c} now={now} /></span>
      </Link>
    </li>
  );
}

/** Someone was hurt: she called 112 before asking for help. Shown with the problem, always, not as an alert. */
const Hurt = () => <AttentionIndicator kind="hurt" className="text-[14px]">{HURT_LABEL}</AttentionIndicator>;

/** Small screens: one card per case, nothing cut off. */
function CardRow({ c, now, query }: { c: Case; now: number; query: string }) {
  const isFresh = useFreshIds().includes(c.id);
  const taxi = taxiSuggested(c).suggested;
  return (
    <li>
      <Link to={`/console/${c.id}`}
        className={clsx('block rounded-[var(--radius-ui)] border bg-surface p-4 hover:bg-hover active:bg-pressed', isFresh ? 'border-coral shadow-[inset_4px_0_0_var(--color-coral)]' : 'border-line')}>
        <span className="flex items-start justify-between gap-3">
          <span className="flex shrink-0 items-center gap-2">
            <span className={clsx('tabular whitespace-nowrap', c.status === 'submitted' ? 'font-bold' : 'font-semibold')}>{c.id}</span>
            {isFresh && <span className="rounded-[4px] bg-coral px-1.5 text-[12px] font-semibold text-on-coral">New</span>}
          </span>
          {/* Status and alerts share one corner, so they are always found in the same place. Reversed, so the
              lozenge stays pinned top-right and any alert that doesn't fit wraps under it, never into the text. */}
          <span className="flex flex-row-reverse flex-wrap items-center gap-x-3 gap-y-1 text-[13px]">
            <StatusBadge status={c.status} />
            <TopAlert c={c} now={now} />
          </span>
        </span>
        <span className="mt-2 block text-[15px]">
          {c.incident.type && INCIDENT_LABEL[c.incident.type]} · {vehicleTypeLabel(c.vehicle)} · <span className="tabular">{c.vehicle.plate}</span> · {c.vehicle.make} {c.vehicle.model}
        </span>
        {c.incident.emergencyCalled && <span className="mt-1 block"><Hurt /></span>}
        <span className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-[13px] text-ink-2">
          <span className="tabular">{fmtAge(c.submittedAt ?? c.createdAt, now)}</span>
          {c.incident.canContinue && <span>{CAN_CONTINUE_LABEL[c.incident.canContinue]}</span>}
          {taxi && <span className="font-medium text-ink">{occupantsLabel(c)}</span>}
          {c.photos.length > 0 && <span>{c.photos.length === 1 ? '1 photo' : `${c.photos.length} photos`}</span>}
          {c.searching && c.status === 'reviewing' && <span className="font-medium text-ink">Looking for a provider</span>}
        </span>
        <MatchLine c={c} query={query} className="mt-1" />
        <UpdateLine c={c} className="mt-2" />
      </Link>
    </li>
  );
}

function Row({ c, now, selected, query }: { c: Case; now: number; selected: boolean; query: string }) {
  const unreviewed = c.status === 'submitted';
  const isFresh = useFreshIds().includes(c.id);
  return (
    <tr onClick={() => navigate(`/console/${c.id}`)}
      className={clsx('group cursor-pointer border-b border-line last:border-0', selected ? 'bg-selected shadow-[inset_3px_0_0_var(--color-accent)] hover:bg-selected-hover' : 'hover:bg-hover active:bg-pressed', isFresh && !selected && 'anim-in bg-soft shadow-[inset_4px_0_0_var(--color-coral)]')}>
      {/* The key first, as in Jira: it is what the driver reads out on the phone and what everyone searches by. */}
      <td className="whitespace-nowrap px-3 py-3 align-top">
        <Link to={`/console/${c.id}`} aria-current={selected ? 'page' : undefined} onClick={(e) => e.stopPropagation()}
          className={clsx('tabular underline-offset-2 hover:underline', unreviewed ? 'font-bold' : 'font-semibold')}>
          {c.id}
        </Link>
        {isFresh && <span className="ml-2 inline-flex items-center gap-1 rounded-[4px] bg-coral px-1.5 text-[12px] font-semibold text-on-coral">New</span>}
        <MatchLine c={c} query={query} className="mt-0.5 max-w-[220px] whitespace-normal" />
      </td>
      <td className="whitespace-nowrap px-3 py-3 align-top"><Attention c={c} now={now} /></td>
      <td className="px-3 py-3 align-top">
        <span className="block">{c.incident.type && INCIDENT_LABEL[c.incident.type]}</span>
        {c.incident.emergencyCalled && <span className="block"><Hurt /></span>}
        <span className="flex items-center gap-2 text-[13px] text-ink-2">
          {c.incident.canContinue && CAN_CONTINUE_LABEL[c.incident.canContinue]}
          {c.photos.length > 0 && <span>{c.photos.length === 1 ? '1 photo' : `${c.photos.length} photos`}</span>}
        </span>
        <UpdateLine c={c} className="mt-1" />
      </td>
      <td className="px-3 py-3 align-top">
        <span className="block font-medium tabular">{c.vehicle.plate}</span>
        <span className="block text-[13px] text-ink-2"><span className="font-medium text-ink">{vehicleTypeLabel(c.vehicle)}</span> · {c.vehicle.make} {c.vehicle.model}</span>
      </td>
      <PeopleCell c={c} />
      <td className="px-3 py-3 align-top"><StatusBadge status={c.status} explain /></td>
      <td className="whitespace-nowrap px-3 py-3 align-top text-[14px] text-ink-2 tabular">{fmtAge(c.submittedAt ?? c.createdAt, now)}</td>
    </tr>
  );
}

/**
 * Everything that needs the agent, in ONE column: alerts first (warm colour), then the time to the next deadline.
 * Nothing else in the row uses the alert colour, so scanning this column is enough.
 */
const ALERT_KIND = { urgent: 'urgent', unread: 'soon', tow_late: 'late', overdue: 'overdue', policy: 'policy', no_eta: 'soon' } as const;

/** Only the most important alert (see topAlert); the case shows all of them. */
function TopAlert({ c, now }: { c: Case; now: number }) {
  const a = topAlert(c, now);
  if (!a) return null;
  return <AttentionIndicator kind={ALERT_KIND[a.value]}>{a.value === 'tow_late' ? 'Tow late' : a.label}</AttentionIndicator>;
}

/** Attention column: the top alert, with the minutes when it is about time; otherwise the time left, quietly. */
function Attention({ c, now }: { c: Case; now: number }) {
  const a = topAlert(c, now);
  return (
    <span className="flex flex-col items-start gap-0.5 text-[14px]">
      {!a || a.value === 'overdue' || a.value === 'tow_late' ? <DueChip c={c} now={now} /> : <TopAlert c={c} now={now} />}
      {c.searching && c.status === 'reviewing' && <span className="text-[13px] text-ink-2">Looking for a provider</span>}
    </span>
  );
}

/** A driver notice the manager hasn't read yet: what it says, not a tag. Urgent ones in the alert colour. */
function UpdateLine({ c, className }: { c: Case; className?: string }) {
  const pending = unseenUpdates(c);
  if (!pending.length) return null;
  const last = pending[pending.length - 1];
  const text = last.text.length > 70 ? `${last.text.slice(0, 67)}…` : last.text;
  return (
    <span className={clsx('block text-[13px]', className)}>
      <span className="font-semibold text-ink">{c.contact.name.split(' ')[0]}:</span> <span className="text-ink">“{text}”</span>
    </span>
  );
}





const mins = (ms: number) => {
  const m = Math.max(1, Math.round(Math.abs(ms) / 60_000));
  return m >= 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m} min`;
};

/** Minutes left at which a deadline turns into a warning. Before that, the time is plain information. */
const SOON_MIN = 3;

/** Time to the next deadline. Plain text until it needs the agent; then an attention indicator. */
function DueChip({ c, now }: { c: Case; now: number }) {
  const plain = (t: string) => <span className="text-[14px] text-ink tabular">{t}</span>;
  const attn = (kind: 'overdue' | 'late' | 'soon', t: string) => <AttentionIndicator kind={kind} className="text-[14px] tabular">{t}</AttentionIndicator>;
  if (c.status === 'en_route' && c.assignment?.eta) {
    const left = Date.parse(c.assignment.eta) - now;
    return isTowLate(c, now) ? attn('late', `Tow ${mins(left)} late`) : plain(left > 0 ? `Arrives in ${mins(left)}` : 'Arriving now');
  }
  if (c.status === 'needs_information') return <span className="text-[14px] text-ink-2">With the driver</span>;
  const d = nextStepDeadline(c);
  if (!d) return <span className="text-[14px] text-ink-2">—</span>;
  const left = d.dueAt - now;
  if (left < 0) return attn('overdue', `${mins(left)} overdue`);
  return left <= SOON_MIN * 60_000 ? attn('soon', `${mins(left)} left`) : plain(`${mins(left)} left`);
}

/** Its own column, so it reads at a glance: the number, then children who need a seat and whether a taxi is needed. */
function PeopleCell({ c }: { c: Case }) {
  const n = occupantsOf(c);
  const kids = childrenOf(c);
  const taxi = taxiSuggested(c).suggested;
  // Plain words under the number: «1 child» and «Needs a taxi», each on its own line.
  return (
    <td className="whitespace-nowrap px-3 py-3 align-top">
      <span className="block tabular">{n}</span>
      {kids > 0 && <span className="block text-[13px] text-ink-2">{kids} {kids === 1 ? 'child' : 'children'}</span>}
      {taxi && <span className="block text-[13px] text-ink-2">Needs a taxi</span>}
    </td>
  );
}
