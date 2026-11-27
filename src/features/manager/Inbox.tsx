import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useFreshIds } from './activity';
import clsx from 'clsx';
import { CAN_CONTINUE_LABEL, INCIDENT_LABEL, STATUS_COPY, vehicleTypeLabel } from '../../domain/labels';
import type { Case, CaseStatus } from '../../domain/types';
import { navigate, Link } from '../../lib/router';
import { fmtAge } from '../../lib/time';
import { useNow } from '../../lib/useNow';
import { useCases } from '../../state/cases';
import { IconBoard, IconChevronDown, IconChevronRight, IconList, IconMap, IconSearch, IconX } from '../../ui/icons';
import { isOverdue, isTowLate, nextStepDeadline } from '../../domain/sla';
import { childrenOf, occupantsLabel, occupantsOf, taxiSuggested } from '../../domain/occupants';
import { unseenUpdates } from '../../domain/updates';
import { byUrgency } from '../../domain/priority';
import { policyActive } from '../../domain/policy';
import { ATTENTION, noEta, queueById, queueStatuses, QUEUES, type AttnKind, type QueueId } from '../../domain/queues';
import { AttentionIndicator, Button, Select, StatusBadge } from '../../ui/primitives';
import { CasesMap } from './CasesMap';

/**
 * The inbox, in the shape of Jira Service Management: queues on the left (saved views with counts), a search box
 * and one «Filter» button on top, and three ways to look at the same rows (List, Board, Map).
 */
const sameSet = <T,>(a: Set<T>, b: T[]) => a.size === b.length && b.every((x) => a.has(x));

export type SortMode = 'urgent' | 'old' | 'new';
const SORTS: Array<{ value: SortMode; label: string; summary: string }> = [
  { value: 'urgent', label: 'Most urgent first', summary: 'most urgent first' },
  { value: 'old', label: 'Oldest first', summary: 'oldest first' },
  { value: 'new', label: 'Newest first', summary: 'newest first' },
];

export type ViewMode = 'list' | 'board' | 'map';
const VIEWS: Array<{ id: ViewMode; label: string; Icon: typeof IconList }> = [
  { id: 'list', label: 'List', Icon: IconList },
  { id: 'board', label: 'Board', Icon: IconBoard },
  { id: 'map', label: 'Map', Icon: IconMap },
];

const normalise = (s: string) => s.toLowerCase().replace(/[\s-]/g, '');

/** Kept by the console (not the inbox), so the queue, view and filters survive opening a case. */
export function useInboxFilters() {
  const [queue, setQueue] = useState<QueueId>('open');
  const [view, setView] = useState<ViewMode>('list');
  const [query, setQuery] = useState('');
  // Empty = every status the queue holds. Ticking statuses narrows the queue, as in Jira.
  const [statuses, setStatuses] = useState<Set<CaseStatus>>(new Set());
  const [attn, setAttn] = useState<Set<AttnKind>>(new Set());
  const [sort, setSort] = useState<SortMode>('urgent');
  const isDefault = !query && statuses.size === 0 && attn.size === 0 && sort === 'urgent';
  // Clearing filters never leaves the queue: the queue is where you are, filters are how you look at it.
  const reset = () => { setQuery(''); setStatuses(new Set()); setAttn(new Set()); setSort('urgent'); };
  const chooseQueue = (q: QueueId) => { setQueue(q); setStatuses(new Set()); };
  return { queue, setQueue: chooseQueue, view, setView, query, setQuery, statuses, setStatuses, attn, setAttn, sort, setSort, isDefault, reset };
}
export type InboxFilters = ReturnType<typeof useInboxFilters>;

/** The rows the agent sees, in order. Shared by the inbox and the J/K shortcuts, so both agree on «next». */
export function useInboxRows(f: InboxFilters) {
  const all = useCases();
  const now = useNow();
  const minute = Math.floor(now / 60_000);
  return useMemo(() => {
    const live = all.filter((c) => c.status !== 'draft');
    const queue = queueById(f.queue);
    const scope = live.filter((c) => queue.match(c, now));
    const q = normalise(f.query);
    const rows = scope
      .filter((c) => f.statuses.size === 0 || f.statuses.has(c.status))
      .filter((c) => f.attn.size === 0 || ATTENTION.some((k) => f.attn.has(k.value) && k.match(c, now)))
      .filter((c) => !q || normalise(c.id).includes(q) || normalise(c.vehicle.plate).includes(q))
      .sort((a, b) => {
        if (f.sort === 'urgent') return byUrgency(a, b);
        const d = Date.parse(a.submittedAt ?? a.createdAt) - Date.parse(b.submittedAt ?? b.createdAt);
        return f.sort === 'old' ? d : -d;
      });
    return { live, scope, rows, now };
  }, [all, f.queue, f.query, f.statuses, f.attn, f.sort, minute]); // eslint-disable-line react-hooks/exhaustive-deps
}

export function Inbox({ selectedId, compact, f }: { selectedId?: string; compact?: boolean; f: InboxFilters }) {
  const { live, scope, rows, now } = useInboxRows(f);
  const { query, setQuery, statuses, setStatuses, attn, setAttn, sort, setSort, isDefault, reset } = f;
  const queue = queueById(f.queue);
  const inQueue = queueStatuses(f.queue);
  const view: ViewMode = compact ? 'list' : f.view;

  return (
    <div className={clsx(compact ? 'flex min-h-0 flex-col' : 'lg:grid lg:grid-cols-[208px_minmax(0,1fr)] lg:gap-8')}>
      {!compact && <QueueNav f={f} live={live} now={now} />}
      <section aria-labelledby="inbox-h" className="flex min-h-0 min-w-0 flex-col">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <h1 id="inbox-h" className={clsx('font-bold', compact ? 'text-[22px] leading-8' : 'text-[28px] leading-9')}>Requests</h1>
          {!compact && <ViewSwitch view={f.view} onChange={f.setView} />}
        </div>

        {/* Phones, tablets and the queue pane beside an open case: the queues as one dropdown. */}
        <QueueSelect f={f} live={live} now={now} className={clsx('mt-3', !compact && 'lg:hidden')} />

        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          <div className={clsx('relative min-w-0', compact ? 'w-full' : 'w-full sm:w-[260px]')}>
            <label htmlFor="q" className="sr-only">Search by case or plate</label>
            <IconSearch size={16} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-ink-2" />
            <input id="q" type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search list"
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
          <FilterPanel activeCount={(statuses.size ? 1 : 0) + (attn.size ? 1 : 0) + (sort !== 'urgent' ? 1 : 0)} onClear={reset}
            sort={{ value: sort, onChange: (v) => setSort(v as SortMode), options: SORTS }}
            sections={[
              // Only the statuses this queue can hold; a queue of one status needs no status filter.
              ...(inQueue.length > 1 ? [{ label: 'Status', selected: statuses as Set<string>, onChange: (v: Set<string>) => setStatuses(sameSet(v, inQueue) ? new Set() : v as Set<CaseStatus>),
                options: inQueue.map((st) => ({ value: st, node: <StatusBadge status={st} />, count: scope.filter((c) => c.status === st).length, divider: st === 'completed' && inQueue.length > 2 })) }] : []),
              { label: 'Attention', selected: attn as Set<string>, onChange: (v: Set<string>) => setAttn(v as Set<AttnKind>),
                options: ATTENTION.map((k) => ({ value: k.value, node: <span>{k.label}</span>, count: scope.filter((c) => k.match(c, now)).length })) },
            ]} />
          {!isDefault && (
            <button type="button" onClick={reset} className="min-h-12 rounded-[4px] px-2 text-[15px] font-medium text-ink-2 hover:bg-hover active:bg-pressed hover:text-ink sm:min-h-9 sm:text-[14px]">
              Clear filters
            </button>
          )}
        </div>

        <p className="mt-3 text-[13px] text-ink-2" aria-live="polite">
          <span className="font-semibold text-ink">{queue.label}</span> · {rows.length} {rows.length === 1 ? 'case' : 'cases'} · {SORTS.find((o) => o.value === sort)!.summary}
        </p>

        {rows.length === 0 ? (
          <div className="mt-3 rounded-[var(--radius-ui)] border border-dashed border-line-strong bg-surface p-8 text-center">
            <p className="font-semibold">{query ? `No case matches “${query}”.` : !isDefault ? 'No cases with these filters.' : queue.empty}</p>
            {!isDefault && <Button variant="secondary" className="mt-3" onClick={reset}>Clear filters</Button>}
          </div>
        ) : compact ? (
          <>
            <ul className="mt-2 flex flex-col overflow-hidden rounded-[var(--radius-ui)] border border-line bg-surface">
              {rows.map((c) => <QueueItem key={c.id} c={c} now={now} selected={c.id === selectedId} />)}
            </ul>
            <p className="mt-3 text-[12px] text-ink-2">
              <kbd className="rounded-[3px] border border-line-strong bg-surface px-1 font-sans text-[11px] font-semibold text-ink">J</kbd> next ·{' '}
              <kbd className="rounded-[3px] border border-line-strong bg-surface px-1 font-sans text-[11px] font-semibold text-ink">K</kbd> previous case in this list
            </p>
          </>
        ) : view === 'board' ? (
          <Board rows={rows} now={now} statuses={statuses.size ? inQueue.filter((s) => statuses.has(s)) : inQueue} />
        ) : view === 'map' ? (
          <CasesMap rows={rows} now={now} />
        ) : (
          <>
            <ul className="mt-2 flex flex-col gap-2 md:hidden">
              {rows.map((c) => <CardRow key={c.id} c={c} now={now} />)}
            </ul>
            <div className="mt-2 overflow-x-auto rounded-[var(--radius-ui)] border border-line bg-surface scrollbar-thin max-md:hidden">
              <table className="w-full border-collapse text-left text-[15px]">
                <caption className="sr-only">Solana Mutual cases. Use the Age header to change the order.</caption>
                <thead className="border-b border-line bg-soft text-[13px] text-ink-2">
                  <tr>
                    <th scope="col" className="px-3 py-2 font-semibold">Key</th>
                    <th scope="col" className="px-3 py-2 font-semibold">Attention</th>
                    <th scope="col" className="px-3 py-2 font-semibold">Problem</th>
                    <th scope="col" className="px-3 py-2 font-semibold">Vehicle</th>
                    <th scope="col" className="px-3 py-2 font-semibold">People</th>
                    <th scope="col" className="px-3 py-2 font-semibold">Status</th>
                    <th scope="col" aria-sort={sort === 'old' ? 'ascending' : sort === 'new' ? 'descending' : undefined} className="px-1.5 py-1 font-semibold">
                      {/* Like Jira's column headers: click to sort by age; again to flip it. */}
                      <button type="button" onClick={() => setSort(sort === 'old' ? 'new' : 'old')}
                        className="inline-flex min-h-8 items-center gap-1 whitespace-nowrap rounded-[4px] px-1.5 hover:bg-hover hover:text-ink active:bg-pressed">
                        Age
                        {sort !== 'urgent' && <IconChevronDown size={14} className={clsx(sort === 'new' && 'rotate-180')} />}
                        <span className="sr-only">{sort === 'old' ? ', oldest first. Select for newest first' : sort === 'new' ? ', newest first. Select for oldest first' : ', select to sort by age'}</span>
                      </button>
                    </th>
                    <th scope="col" className="px-3 py-2 font-semibold"><span className="sr-only">Action</span></th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((c) => <Row key={c.id} c={c} now={now} selected={c.id === selectedId} />)}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>
    </div>
  );
}

/** Jira's queue sidebar, without the rest of it (projects, starred, apps): allígo has one kind of work. */
function QueueNav({ f, live, now }: { f: InboxFilters; live: Case[]; now: number }) {
  return (
    <nav aria-label="Queues" className="hidden lg:block">
      <p className="px-3 pb-2 pt-2 text-[12px] font-semibold uppercase tracking-[0.04em] text-ink-2">Queues</p>
      <ul className="flex flex-col gap-0.5">
        {QUEUES.map((q) => {
          const active = f.queue === q.id;
          const n = live.filter((c) => q.match(c, now)).length;
          return (
            <li key={q.id} className={clsx(q.id === 'closed_today' && 'mt-2 border-t border-line pt-2')}>
              <button type="button" aria-current={active ? 'true' : undefined} onClick={() => f.setQueue(q.id)}
                className={clsx('flex min-h-10 w-full items-center justify-between gap-2 rounded-[4px] px-3 text-left text-[14px]',
                  active ? 'bg-selected font-semibold text-ink shadow-[inset_3px_0_0_var(--color-accent)] hover:bg-selected-hover' : 'font-medium text-ink hover:bg-hover active:bg-pressed')}>
                {q.label}
                <span className="tabular text-[13px] font-normal text-ink-2">{n}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

function QueueSelect({ f, live, now, className }: { f: InboxFilters; live: Case[]; now: number; className?: string }) {
  return (
    <Select label="Queue" hideLabel className={className} value={f.queue} onChange={(e) => f.setQueue(e.target.value as QueueId)}>
      {QUEUES.map((q) => <option key={q.id} value={q.id}>{q.label} ({live.filter((c) => q.match(c, now)).length})</option>)}
    </Select>
  );
}

/** List, Board or Map: the same rows, three shapes. A segmented control, as in Jira's view switcher. */
function ViewSwitch({ view, onChange }: { view: ViewMode; onChange: (v: ViewMode) => void }) {
  return (
    <div role="group" aria-label="View" className="inline-flex rounded-[4px] border border-[#8590a2] bg-surface p-0.5">
      {VIEWS.map(({ id, label, Icon }) => (
        <button key={id} type="button" aria-pressed={view === id} onClick={() => onChange(id)}
          className={clsx('inline-flex min-h-11 items-center gap-1.5 rounded-[3px] px-3 text-[14px] font-medium sm:min-h-8',
            view === id ? 'bg-selected font-semibold text-accent' : 'text-ink hover:bg-hover active:bg-pressed')}>
          <Icon size={16} />{label}
        </button>
      ))}
    </div>
  );
}

/**
 * Board: one column per status, like a Jira board. Cards can't be dragged: every change of status is an action
 * with its own checks and its own message to the driver, so it happens inside the case.
 */
function Board({ rows, now, statuses }: { rows: Case[]; now: number; statuses: CaseStatus[] }) {
  return (
    <div className="mt-2 overflow-x-auto pb-2 scrollbar-thin">
      <div className="grid auto-cols-[minmax(200px,1fr)] grid-flow-col gap-3">
        {statuses.map((st) => {
          const col = rows.filter((c) => c.status === st);
          return (
            <section key={st} aria-labelledby={`col-${st}`} className="flex min-h-48 flex-col rounded-[var(--radius-ui)] bg-soft p-2">
              <h2 id={`col-${st}`} className="flex items-center justify-between gap-2 px-1 pb-2 pt-1">
                <StatusBadge status={st} />
                <span className="text-[13px] font-medium text-ink-2 tabular"><span className="sr-only">{STATUS_COPY[st].manager}: </span>{col.length}<span className="sr-only"> {col.length === 1 ? 'case' : 'cases'}</span></span>
              </h2>
              <ul className="flex flex-col gap-2">
                {col.map((c) => <BoardCard key={c.id} c={c} now={now} />)}
              </ul>
              {!col.length && <p className="px-1 py-2 text-[13px] text-ink-2">None</p>}
            </section>
          );
        })}
      </div>
    </div>
  );
}

function BoardCard({ c, now }: { c: Case; now: number }) {
  const isFresh = useFreshIds().includes(c.id);
  return (
    <li>
      <Link to={`/console/${c.id}`}
        className={clsx('block rounded-[var(--radius-ui)] border bg-surface p-3 shadow-[0_1px_1px_rgba(9,30,66,0.12)] hover:bg-hover active:bg-pressed',
          isFresh ? 'border-coral shadow-[inset_3px_0_0_var(--color-coral)]' : 'border-line')}>
        <span className="block text-[15px]">{c.incident.type && INCIDENT_LABEL[c.incident.type]} · {vehicleTypeLabel(c.vehicle)}</span>
        <span className="block text-[13px] text-ink-2 tabular">{c.vehicle.plate} · {fmtAge(c.submittedAt ?? c.createdAt, now)}</span>
        <span className="mt-2 block empty:hidden"><Attention c={c} now={now} quiet /></span>
        <UpdateLine c={c} className="mt-1.5" />
        <span className="mt-2 flex items-center gap-2">
          <span className={clsx('tabular text-[13px]', c.status === 'submitted' ? 'font-bold' : 'font-semibold')}>{c.id}</span>
          {isFresh && <span className="rounded-[4px] bg-coral px-1.5 text-[12px] font-semibold text-on-coral">New</span>}
        </span>
      </Link>
    </li>
  );
}

type Opt = { value: string; node: ReactNode; count: number; divider?: boolean };

/**
 * Jira-style «Filter» button: one quiet outlined button that opens a panel with every filter
 * (status, attention) as checkbox lists. Once something narrows the list it turns light blue and shows how many.
 */
function FilterPanel({ sections, sort, activeCount, onClear }: {
  sections: Array<{ label: string; options: Opt[]; selected: Set<string>; onChange: (v: Set<string>) => void }>;
  sort: { value: string; onChange: (v: string) => void; options: Array<{ value: string; label: string }> };
  activeCount: number; onClear: () => void;
}) {
  const [open, setOpen] = useState(false);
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
          'sm:absolute sm:inset-x-auto sm:bottom-auto sm:left-0 sm:top-full sm:mt-1 sm:max-h-none sm:w-[300px] sm:rounded-[4px] sm:border sm:pb-2 sm:shadow-[0_8px_16px_-4px_rgba(9,30,66,0.25),0_0_1px_rgba(9,30,66,0.31)]')}>
          <div className="flex items-center justify-between px-4 pb-1 pt-1 sm:hidden">
            <p className="text-[17px] font-bold">Filter</p>
            <button type="button" onClick={() => setOpen(false)} className="min-h-11 rounded-[4px] px-3 text-[15px] font-semibold text-ink hover:bg-hover">Done</button>
          </div>
          {sections.map((sec, si) => (
            <div key={sec.label} role="group" aria-label={sec.label} className={clsx(si > 0 && 'mt-2 border-t border-line pt-2')}>
              <p className="px-4 pb-1 text-[12px] font-semibold uppercase tracking-[0.04em] text-ink-2 sm:px-3">{sec.label}</p>
              {sec.options.map((o) => (
                <label key={o.value} className={clsx('flex min-h-12 cursor-pointer items-center gap-3 px-4 text-[16px] hover:bg-hover active:bg-pressed sm:min-h-9 sm:gap-2.5 sm:px-3 sm:text-[14px]', o.divider && 'mt-1 border-t border-dashed border-line pt-1')}>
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
          <div className="mt-2 border-t border-line px-1.5 pt-1.5">
            <button type="button" onClick={onClear} className="min-h-8 rounded-[4px] px-2 text-[13px] font-medium text-ink-2 hover:bg-hover active:bg-pressed hover:text-ink">Reset filters</button>
          </div>
        </div>
      )}
    </div>
  );
}

/** Queue pane next to an open case: two short lines per case, the open one marked. */
function QueueItem({ c, now, selected }: { c: Case; now: number; selected: boolean }) {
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
        <span className="mt-1.5 block"><Attention c={c} now={now} /></span>
      </Link>
    </li>
  );
}

/** Small screens: one card per case, nothing cut off. */
function CardRow({ c, now }: { c: Case; now: number }) {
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
            {isOverdue(c, now) && (isTowLate(c, now) ? <AttentionIndicator kind="late">Tow running late</AttentionIndicator> : <AttentionIndicator kind="overdue">Overdue</AttentionIndicator>)}
            {c.policy.coverage && !policyActive(c.policy) && <AttentionIndicator kind="policy">Policy expired</AttentionIndicator>}
            {noEta(c) && <AttentionIndicator kind="soon">No arrival time</AttentionIndicator>}
          </span>
        </span>
        <span className="mt-2 block text-[15px]">
          {c.incident.type && INCIDENT_LABEL[c.incident.type]} · {vehicleTypeLabel(c.vehicle)} · <span className="tabular">{c.vehicle.plate}</span> · {c.vehicle.make} {c.vehicle.model}
        </span>
        <span className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-[13px] text-ink-2">
          <span className="tabular">{fmtAge(c.submittedAt ?? c.createdAt, now)}</span>
          {c.incident.canContinue && <span>{CAN_CONTINUE_LABEL[c.incident.canContinue]}</span>}
          {taxi && <span className="font-medium text-ink">{occupantsLabel(c)}</span>}
          {c.photos.length > 0 && <span>{c.photos.length === 1 ? '1 photo' : `${c.photos.length} photos`}</span>}
          {c.searching && c.status === 'reviewing' && <span className="font-medium text-ink">Looking for a provider</span>}
        </span>
        <UpdateLine c={c} className="mt-2" />
      </Link>
    </li>
  );
}

function Row({ c, now, selected }: { c: Case; now: number; selected: boolean }) {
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
      </td>
      <td className="whitespace-nowrap px-3 py-3 align-top"><Attention c={c} now={now} /></td>
      <td className="px-3 py-3 align-top">
        <span className="block">{c.incident.type && INCIDENT_LABEL[c.incident.type]}</span>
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
      <td className="px-3 py-3 align-top"><StatusBadge status={c.status} /></td>
      <td className="whitespace-nowrap px-3 py-3 align-top text-[14px] text-ink-2 tabular">{fmtAge(c.submittedAt ?? c.createdAt, now)}</td>
      <td className="px-3 py-2.5 align-top text-right">
        <Link to={`/console/${c.id}`} onClick={(e) => e.stopPropagation()}
          className={clsx(
            // Always a visible edge (3.4:1 on white, 3.2:1 on the hover row). Row hover: the button wakes up
            // (navy border, a touch of shadow). Pointer on the button itself: filled navy, so the target is unmistakable.
            'inline-flex min-h-9 items-center gap-1 whitespace-nowrap rounded-[var(--radius-ui)] border bg-surface px-3 text-[14px] font-semibold text-ink transition-colors duration-150',
            'border-[#868b9e] group-hover:border-accent group-hover:shadow-[0_1px_2px_rgba(34,39,73,0.18)]',
            'hover:bg-accent hover:text-white active:bg-indigo-hover',
          )}>
          {actionLabel(c)} <IconChevronRight size={16} />
        </Link>
      </td>
    </tr>
  );
}

/**
 * Everything that needs the agent, in ONE column: alerts first (warm colour), then the time to the next deadline.
 * Nothing else in the row uses the alert colour, so scanning this column is enough.
 */
function Attention({ c, now, quiet }: { c: Case; now: number; quiet?: boolean }) {
  const urgent = unseenUpdates(c).some((u) => u.urgent);
  const expired = !!c.policy.coverage && !policyActive(c.policy);
  return (
    <span className="flex flex-col gap-0.5 text-[14px]">
      {urgent && <AttentionIndicator kind="urgent">Urgent notice</AttentionIndicator>}
      {expired && <AttentionIndicator kind="policy">Policy expired</AttentionIndicator>}
      {noEta(c) && <AttentionIndicator kind="soon">No arrival time</AttentionIndicator>}
      {(!quiet || isOverdue(c, now)) && <DueChip c={c} now={now} />}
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

/** The verb of the next step, so the row says what to do, not just where the case is. */
function actionLabel(c: Case) {
  if (unseenUpdates(c).length) return 'Read notice';
  return ({ submitted: 'Start review', reviewing: 'Assign', assigned: 'Mark on the way', en_route: 'Follow up', needs_information: 'Open', completed: 'Open', cancelled: 'Open', draft: 'Open' } as Record<CaseStatus, string>)[c.status];
}

/** Its own column, so it reads at a glance: the number, then children who need a seat and whether a taxi is needed. */
function PeopleCell({ c }: { c: Case }) {
  const n = occupantsOf(c);
  const kids = childrenOf(c);
  const taxi = taxiSuggested(c).suggested;
  return (
    <td className="whitespace-nowrap px-3 py-3 align-top">
      <span className="block tabular">{n}</span>
      {(kids > 0 || taxi) && (
        <span className="block text-[13px] text-ink-2">
          {kids > 0 && `${kids} ${kids === 1 ? 'child' : 'children'}`}{kids > 0 && taxi && ' · '}{taxi && <span className="font-medium text-ink">{kids > 0 ? 'taxi' : 'Taxi'}</span>}
        </span>
      )}
    </td>
  );
}
