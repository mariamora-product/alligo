import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { useFreshIds } from './activity';
import clsx from 'clsx';
import { CAN_CONTINUE_LABEL, HelpNoun, INCIDENT_LABEL, STATUS_COPY, vehicleTypeLabel } from '../../domain/labels';
import type { Case, CaseStatus } from '../../domain/types';
import { navigate, Link } from '../../lib/router';
import { fmtAge, fmtLate, fmtMins } from '../../lib/time';
import { useNow } from '../../lib/useNow';
import { useCases } from '../../state/cases';
import { IconChevronDown, IconSearch, IconX } from '../../ui/icons';
import { isTowLate, nextStepDeadline, STEP_NAME } from '../../domain/sla';
import { childrenOf, occupantsLabel, occupantsOf, taxiSuggested } from '../../domain/occupants';
import { unseenUpdates } from '../../domain/updates';
import { byUrgency } from '../../domain/priority';
import { ALL_STATUSES, ATTENTION, alertsOf, type AttnKind } from '../../domain/queues';
import { byFilter, facetCounts, matchReason, matchesQuery, type SortMode } from '../../domain/inboxFilter';
import { useInboxFilters, type InboxFilters } from './filterStore';
import { AttentionIndicator, Button, StatusBadge, EmptyState } from '../../ui/primitives';

/**
 * The inbox: a search box (key, plate, name, phone, address, tow, policy) and, on larger screens, one dropdown per
 * thing to choose (Status, Attention, order), each saying what is chosen in it, at a fixed width. Below 1024 px and in
 * the queue pane next to a case (narrow either way) one «Filter» with the three inside and the applied filters as chips: one row, not two. No «Needs attention» group:
 * it would lump a late tow with a form overdue by a minute. The order and the Attention column say which comes first.
 */

const SORTS: Array<{ value: SortMode; label: string }> = [
  { value: 'urgent', label: 'Most urgent first' },
  { value: 'old', label: 'Oldest first' },
  { value: 'new', label: 'Newest first' },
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
  // Phones: a shorter placeholder, so it fits beside «Filter» (the label still names every field searched).
  const narrow = useSyncExternalStore(subscribeNarrow, () => matchMedia(NARROW).matches, () => false);
  // Phones: one Filter; held here so a chip can open it.
  const [sheetOpen, setSheetOpen] = useState(false);
  const applied = statuses.size + attn.size + (sort !== 'urgent' ? 1 : 0);
  const clear = () => { const q = query; reset(); setQuery(q); };
  const statusList = <CheckList label="Status" selected={statuses as ReadonlySet<string>} onChange={(v) => setStatuses(v as Set<CaseStatus>)}
    options={ALL_STATUSES.map((st) => ({ value: st, node: <StatusBadge status={st} />, count: counts.status[st] }))} />;
  const attnList = <CheckList label="Attention" selected={attn as ReadonlySet<string>} onChange={(v) => setAttn(v as Set<AttnKind>)}
    options={ATTENTION.map((k) => ({ value: k.value, node: <span>{k.label}</span>, count: counts.attn[k.value] }))} />;

  return (
    <div className={clsx(compact && 'flex min-h-0 flex-col')}>
      <section aria-labelledby="inbox-h" className="flex min-h-0 min-w-0 flex-col">
        {/* Next to an open case the queue scrolls, but the search and the dropdowns stay in view. */}
        <div className={clsx(compact && 'sticky top-0 z-20 -mx-4 -mt-5 border-b border-line bg-canvas px-4 pb-3 pt-5')}>
          <h1 id="inbox-h" className={clsx('font-bold', compact ? 'text-[22px] leading-8' : 'text-[28px] leading-9')}>Cases</h1>

          {/* One row everywhere: the search takes the room left, the filters sit beside it (one «Filter» when narrow). */}
          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            <div className={clsx('relative min-w-0 flex-1 basis-0', !compact && 'lg:max-w-[400px]')}>
              <label htmlFor="q" className="sr-only">Search by key, plate, name, phone, address, tow or policy</label>
              <IconSearch size={16} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-ink-2" />
              <input id="q" type="search" value={query} onChange={(e) => setQuery(e.target.value)}
                placeholder={compact || narrow ? 'Key, plate, name…' : 'Key, plate, name, phone, address, tow, policy'}
                spellCheck={false} autoComplete="off"
                onKeyDown={(e) => { if (e.key === 'Escape' && query) { e.preventDefault(); setQuery(''); } }}
                className={clsx('block min-h-12 w-full rounded-[4px] border border-control bg-surface pl-8 text-[16px] sm:min-h-9 sm:text-[14px] text-ink placeholder:text-ink-2 focus:border-indigo focus:outline-1 focus:outline-indigo focus:outline-offset-0', query ? 'pr-9' : 'pr-2')} />
              {query && (
                <button type="button" aria-label="Clear search" onClick={() => setQuery('')}
                  className="absolute right-1 top-1/2 grid size-7 -translate-y-1/2 place-items-center rounded-[4px] text-ink-2 hover:bg-hover active:bg-pressed hover:text-ink">
                  <IconX size={14} />
                </button>
              )}
            </div>
            {/* Phones and the queue pane (narrow either way): one «Filter» with the three inside; one chip per applied value. */}
            <div className={clsx(!compact && 'lg:hidden')}>
              <Dropdown title="Filter" width="w-[124px] sm:w-[112px]" align="right" open={sheetOpen} setOpen={setSheetOpen} active={applied > 0} badge={applied}
                label={{ text: 'Filter', name: applied ? `Filter, ${applied} applied` : 'Filter' }}>
                <SheetSection first title="Status">{statusList}</SheetSection>
                <SheetSection title="Attention">{attnList}</SheetSection>
                <SheetSection title="Order"><OrderList name="inbox-order-sheet" value={sort} onPick={setSort} /></SheetSection>
              </Dropdown>
            </div>

            {/* Wide lists: one dropdown per category (Jira-style); what is chosen is written on the button itself. */}
            {!compact && <div className="contents max-lg:hidden">
              <Dropdown title="Status" width="w-[200px]" active={statuses.size > 0} align="left"
                label={buttonLabel('Status', ALL_STATUSES.filter((st) => statuses.has(st)).map((st) => STATUS_COPY[st].manager), ALL_STATUSES.length)}>
                {statusList}
              </Dropdown>
              <Dropdown title="Attention" width="w-[224px]" active={attn.size > 0} align={compact ? 'right' : 'left'}
                label={buttonLabel('Attention', ATTENTION.filter((k) => attn.has(k.value)).map((k) => k.label), ATTENTION.length)}>
                {attnList}
              </Dropdown>
              <Dropdown title="Order" width="w-[176px]" active={false} align="right" narrow
                label={{ text: SORTS.find((o) => o.value === sort)!.label, name: `Order: ${SORTS.find((o) => o.value === sort)!.label}` }}>
                {(close) => <OrderList name="inbox-order" value={sort} onPick={(v) => { setSort(v); close(); }} />}
              </Dropdown>
              {/* One way to undo everything, right after what it undoes (16c). The search has its own ×. */}
              {applied > 0 && (
                <button type="button" onClick={clear}
                  className="min-h-9 rounded-[6px] px-3 text-[13px] font-medium text-ink-2 hover:bg-hover hover:text-ink active:bg-pressed">Clear filters</button>
              )}
            </div>}
          </div>

          {/* With the one Filter: what is applied, each removable on its own (Baymard: not just a count). Nothing ticked shows nothing. */}
          {applied > 0 && (
            <ul aria-label="Applied filters" className={clsx('mt-2 flex flex-wrap items-center gap-1.5', !compact && 'lg:hidden')}>
              {/* One chip per value (Baymard: not a count such as «2 statuses»); all of a group ticked is one chip. */}
              {statuses.size === ALL_STATUSES.length
                ? <Chip text="All statuses" name="All statuses" onEdit={() => setSheetOpen(true)} onRemove={() => setStatuses(new Set())} />
                : ALL_STATUSES.filter((st) => statuses.has(st)).map((st) => (
                  <Chip key={st} text={STATUS_COPY[st].manager} name={`Status: ${STATUS_COPY[st].manager}`} onEdit={() => setSheetOpen(true)}
                    onRemove={() => { const n = new Set(statuses); n.delete(st); setStatuses(n); }} />
                ))}
              {attn.size === ATTENTION.length
                ? <Chip text="Any alert" name="Any alert" onEdit={() => setSheetOpen(true)} onRemove={() => setAttn(new Set())} />
                : ATTENTION.filter((k) => attn.has(k.value)).map((k) => (
                  <Chip key={k.value} text={k.label} name={`Attention: ${k.label}`} onEdit={() => setSheetOpen(true)}
                    onRemove={() => { const n = new Set(attn); n.delete(k.value); setAttn(n); }} />
                ))}
              {sort !== 'urgent' && <Chip text={SORTS.find((o) => o.value === sort)!.label} name={`Order: ${SORTS.find((o) => o.value === sort)!.label}`} onEdit={() => setSheetOpen(true)} onRemove={() => setSort('urgent')} />}
              <li>
                <button type="button" onClick={clear}
                  className="min-h-8 rounded-full px-3 text-[14px] font-medium text-ink-2 hover:bg-hover hover:text-ink active:bg-pressed">Clear filters</button>
              </li>
            </ul>
          )}

          {/* With no rows the empty state says it («No open cases»): the count isn't repeated above it. */}
          <p className={clsx('text-[13px] text-ink-2', compact ? 'mt-2' : 'mt-3', rows.length === 0 && 'sr-only')} aria-live="polite">
            {rows.length} {statuses.size === 0 ? 'open ' : ''}{rows.length === 1 ? 'case' : 'cases'}{query.trim() ? ` matching “${query.trim()}”` : ''}
          </p>
        </div>

        {rows.length === 0 ? (
          <EmptyState small={compact} className={clsx('mt-3 rounded-[var(--radius-ui)] border border-line bg-surface', compact ? 'px-4 py-6' : 'p-8')}
            art={!query.trim() && isDefault ? 'all-clear' : 'no-results'}
            title={query.trim() ? `No ${statuses.size === 0 && attn.size === 0 ? 'open case' : 'case with these filters'} matches “${query.trim()}”.` : !isDefault ? 'No cases with these filters.' : 'No open cases.'}>
            <p className="mt-1 text-[14px] text-ink-2">
              {!query.trim() && isDefault ? 'Everything is taken care of. New requests appear here.' : 'Try another search, status or alert.'}
            </p>
            {/* Plates and phones are often searched for a case that is already closed. */}
            {elsewhere > 0 ? (
              <Button variant="secondary" className="mt-3" onClick={() => widen(new Set(ALL_STATUSES))}>
                Search all cases ({elsewhere})
              </Button>
            ) : query.trim() && statuses.size === 0 && attn.size === 0 && sort === 'urgent' && (
              /* Only the search narrows: clear it here. Otherwise «Clear filters» is next to the dropdowns (one of it, 16c). */
              <Button variant="secondary" className="mt-3" onClick={() => setQuery('')}>Clear search</Button>
            )}
          </EmptyState>
        ) : compact ? (
          <>
            {/* shrink-0: in the queue pane the list keeps its full height and the pane scrolls; it must never be squeezed and clipped. */}
            <ul className="mt-3 flex shrink-0 flex-col overflow-hidden rounded-[var(--radius-ui)] border border-line bg-surface">
              {rows.map((c) => <QueueItem key={c.id} c={c} now={now} selected={c.id === selectedId} query={query} />)}
            </ul>
            <p className="mt-3 text-[12px] text-ink-2">
              <kbd className="rounded-[3px] border border-line-strong bg-surface px-1 font-sans text-[11px] font-semibold text-ink">J</kbd> next ·{' '}
              <kbd className="rounded-[3px] border border-line-strong bg-surface px-1 font-sans text-[11px] font-semibold text-ink">K</kbd> previous case in this list
            </p>
          </>
        ) : (
          <>
            <ul className="mt-2 flex flex-col gap-2 lg:hidden">
              {rows.map((c) => <CardRow key={c.id} c={c} now={now} query={query} />)}
            </ul>
            <div className="mt-2 overflow-x-auto rounded-[var(--radius-ui)] border border-line bg-surface scrollbar-thin max-lg:hidden">
              {/* Fixed columns: changing a filter or the order never moves them; long content wraps inside its cell. From 1024 px
                  only (below, the cards): the fixed columns leave Problem at least 150 px, so no column runs into the next.
                  Wider screens give every column back its room. */}
              <table className="w-full min-w-[958px] table-fixed border-collapse text-left text-[15px]">
                <caption className="sr-only">Solana Mutual cases, in the order chosen above.</caption>
                <colgroup>
                  <col className="w-[96px] xl:w-[132px]" /><col className="w-[208px] xl:w-[288px]" /><col /><col className="w-[168px] xl:w-[208px]" />
                  <col className="w-[96px] xl:w-[124px]" /><col className="w-[128px] xl:w-[156px]" /><col className="w-[112px] xl:w-[136px]" />
                </colgroup>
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

/** Phones: one chip per applied value; the text opens Filter, the × removes just that value. */
function Chip({ text, name, onEdit, onRemove }: { text: string; name: string; onEdit: () => void; onRemove: () => void }) {
  return (
    // A chip is a value already applied, not a control to fill in: a filled pill in the «filtering» blue, no border,
    // so it never reads as a field or a dropdown (those are white with an edge).
    <li className="inline-flex min-h-8 max-w-full items-center rounded-full bg-selected text-[14px] font-medium text-accent">
      <button type="button" onClick={onEdit} aria-label={`${name}. Change in Filter`}
        className="min-h-8 truncate rounded-l-full pl-3 pr-1 text-left hover:bg-selected-hover active:bg-selected-hover">{text}</button>
      <button type="button" aria-label={`Remove filter ${name}`} onClick={onRemove}
        className="grid size-8 shrink-0 place-items-center rounded-r-full text-accent hover:bg-selected-hover active:bg-selected-hover">
        <IconX size={14} />
      </button>
    </li>
  );
}

/**
 * What a dropdown button says, so no chips are needed under it: nothing chosen reads just «Status»; one is named
 * («Status: Assigned»); two or more are counted («Status: 3»); all of them read «Status: All».
 */
function buttonLabel(group: string, labels: string[], total: number) {
  if (labels.length === 0) return { text: group, name: group };
  const v = labels.length === total ? 'All' : labels.length === 1 ? labels[0] : String(labels.length);
  return { text: `${group}: ${v}`, name: `${group}: ${labels.length > 1 && labels.length < total ? `${v} selected` : v}` };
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
  return <>{parts.map((p, i) => (p.on ? <mark key={i} className="rounded-[2px] bg-highlight px-px text-ink">{p.t}</mark> : <span key={i}>{p.t}</span>))}</>;
}

type Opt = { value: string; node: ReactNode; count: number };

function CheckList({ label, options, selected, onChange }: { label: string; options: Opt[]; selected: ReadonlySet<string>; onChange: (v: Set<string>) => void }) {
  return (
    <div role="group" aria-label={label}>
      {options.map((o) => (
        <label key={o.value} className="flex min-h-12 cursor-pointer items-center gap-3 px-4 text-[16px] hover:bg-hover active:bg-pressed sm:min-h-9 sm:gap-2.5 sm:px-3 sm:text-[14px]">
          <input type="checkbox" checked={selected.has(o.value)}
            onChange={() => { const n = new Set(selected); if (n.has(o.value)) n.delete(o.value); else n.add(o.value); onChange(n); }}
            className="size-5 accent-[var(--color-indigo)] sm:size-4" />
          {o.node}
          <span className="ml-auto pl-4 tabular text-[13px] text-ink-2">{o.count}</span>
        </label>
      ))}
    </div>
  );
}

function SheetSection({ title, first, children }: { title: string; first?: boolean; children: ReactNode }) {
  return (
    <div className={clsx(!first && 'mt-2 border-t border-line pt-2')}>
      <p className="px-4 pb-1 text-[12px] font-semibold uppercase tracking-[0.04em] text-ink-2">{title}</p>
      {children}
    </div>
  );
}

function OrderList({ name, value, onPick }: { name: string; value: SortMode; onPick: (v: SortMode) => void }) {
  return (
    <div role="radiogroup" aria-label="Order">
      {SORTS.map((o) => (
        <label key={o.value} className="flex min-h-12 cursor-pointer items-center gap-3 px-4 text-[16px] hover:bg-hover active:bg-pressed sm:min-h-9 sm:gap-2.5 sm:px-3 sm:text-[14px]">
          <input type="radio" name={name} checked={value === o.value} onChange={() => onPick(o.value)}
            className="size-5 accent-[var(--color-indigo)] sm:size-4" />
          {o.label}
        </label>
      ))}
    </div>
  );
}

/**
 * One quiet outlined button per category that opens its own list. Once it narrows the list it turns light blue and
 * says what is chosen. Opening another closes this one. Phones: a bottom sheet (thumb reach); larger: a dropdown.
 */
function Dropdown({ title, label, active, badge = 0, align = 'left', narrow, width, children, ...ctl }: {
  title: string; label: { text: string; name: string }; active: boolean; badge?: number;
  /** The button's fixed width: what is chosen never makes it grow or shrink (a long value is cut with «…»). */
  width: string;
  /** Optional: held by the parent when something else (a chip) opens it. */
  open?: boolean; setOpen?: (o: boolean | ((o: boolean) => boolean)) => void;
  /** Near the right edge of the queue pane the panel opens leftwards and stays inside it. */
  align?: 'left' | 'right'; narrow?: boolean;
  children: ReactNode | ((close: () => void) => ReactNode);
}) {
  const [own, setOwn] = useState(false);
  const open = ctl.open ?? own; const setOpen = ctl.setOpen ?? setOwn;
  const ref = useRef<HTMLDivElement>(null);
  const btn = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: PointerEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent) { if (e.key === 'Escape') { setOpen(false); btn.current?.focus(); } }
      else if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', close); document.addEventListener('keydown', close);
    return () => { document.removeEventListener('pointerdown', close); document.removeEventListener('keydown', close); };
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  const close = () => { setOpen(false); btn.current?.focus(); };
  return (
    <div ref={ref} className={clsx('relative shrink-0', width)}>
      <button ref={btn} type="button" aria-expanded={open} aria-haspopup="true" aria-label={label.name} title={label.text !== title ? label.text : undefined} onClick={() => setOpen((o) => !o)}
        className={clsx('inline-flex min-h-12 w-full items-center gap-1.5 rounded-[4px] border px-3.5 text-[16px] font-medium transition-colors sm:min-h-9 sm:px-3 sm:text-[14px]',
          active ? 'border-accent/35 bg-selected text-accent hover:bg-selected-hover' : 'border-control bg-surface text-ink hover:border-control-hover hover:bg-hover active:bg-pressed')}>
        <span className="min-w-0 flex-1 truncate text-left">{label.text}</span>
        {badge > 0 && <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-accent px-1 text-[12px] font-semibold leading-none text-white tabular">{badge}</span>}
        <IconChevronDown size={16} className={clsx('shrink-0 transition-transform duration-150', open && 'rotate-180')} />
      </button>
      {open && <div aria-hidden="true" className="fixed inset-0 z-30 bg-[rgb(34_39_73/0.4)] sm:hidden" onClick={() => setOpen(false)} />}
      {open && (
        <div className={clsx('z-40 border-line bg-surface py-2',
          'fixed inset-x-0 bottom-0 max-h-[85dvh] overflow-y-auto rounded-t-[12px] border-t pb-[max(12px,env(safe-area-inset-bottom))] shadow-[0_-8px_24px_rgba(34,39,73,0.18)]',
          align === 'right' ? 'sm:right-0' : 'sm:left-0', narrow ? 'sm:w-[220px]' : 'sm:w-[280px]',
          'sm:absolute sm:inset-x-auto sm:bottom-auto sm:top-full sm:mt-1 sm:max-h-[min(720px,calc(100dvh-160px))] sm:rounded-[4px] sm:border sm:pb-2 sm:shadow-[0_8px_16px_-4px_rgba(9,30,66,0.25),0_0_1px_rgba(9,30,66,0.31)]')}>
          <div className="flex items-center justify-between px-4 pb-1 pt-1 sm:hidden">
            <p className="text-[17px] font-bold">{title}</p>
            <button type="button" onClick={close} className="min-h-11 rounded-[4px] px-3 text-[15px] font-semibold text-ink hover:bg-hover">Done</button>
          </div>
          {typeof children === 'function' ? children(close) : children}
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
            {isFresh && <span className="rounded-[4px] bg-counter px-1.5 text-[12px] font-semibold text-white">New</span>}
          </span>
          <StatusBadge status={c.status} />
        </span>
        <span className="mt-0.5 block text-[13px] text-ink-2 tabular">{vehicleTypeLabel(c.vehicle)} · {c.vehicle.plate} · {fmtAge(c.submittedAt ?? c.createdAt, now)}</span>
        <MatchLine c={c} query={query} className="mt-0.5" />
        <span className="mt-1.5 block"><Attention c={c} now={now} /></span>
      </Link>
    </li>
  );
}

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
            {isFresh && <span className="rounded-[4px] bg-counter px-1.5 text-[12px] font-semibold text-white">New</span>}
          </span>
          <StatusBadge status={c.status} />
        </span>
        {/* The alerts, every one on its own line, as in the table's Attention column. */}
        <span className="mt-2 block"><Attention c={c} now={now} /></span>
        <span className="mt-2 block text-[15px]">
          {c.incident.type && INCIDENT_LABEL[c.incident.type]} · {vehicleTypeLabel(c.vehicle)} · <span className="tabular">{c.vehicle.plate}</span> · {c.vehicle.make} {c.vehicle.model}
        </span>
        <span className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-[13px] text-ink-2">
          <span className="tabular">{fmtAge(c.submittedAt ?? c.createdAt, now)}</span>
          {c.incident.canContinue && <span>{CAN_CONTINUE_LABEL[c.incident.canContinue]}</span>}
          {taxi && <span className="font-medium text-ink">{occupantsLabel(c)}</span>}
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
          className={clsx('tabular', unreviewed ? 'font-bold' : 'font-semibold')}>
          {c.id}
        </Link>
        {isFresh && <span className="ml-2 inline-flex items-center gap-1 rounded-[4px] bg-counter px-1.5 text-[12px] font-semibold text-white">New</span>}
        <MatchLine c={c} query={query} className="mt-0.5 max-w-[220px] whitespace-normal" />
      </td>
      <td className="px-3 py-3 align-top"><Attention c={c} now={now} /></td>
      <td className="px-3 py-3 align-top">
        <span className="block">{c.incident.type && INCIDENT_LABEL[c.incident.type]}</span>
        <span className="flex items-center gap-2 text-[13px] text-ink-2">
          {c.incident.canContinue && CAN_CONTINUE_LABEL[c.incident.canContinue]}
        </span>
        <UpdateLine c={c} className="mt-1" />
      </td>
      <td className="break-words px-3 py-3 align-top">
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
const ALERT_KIND = { hurt: 'hurt', urgent: 'urgent', unread: 'soon', tow_late: 'late', overdue: 'overdue', policy: 'policy', no_eta: 'noeta' } as const;

/** The time part of an alert (minutes overdue, a tow's lateness) or, with no alert, the time left, quietly. */
function Attention({ c, now }: { c: Case; now: number }) {
  // Every alert, one per line, most important first (alertsOf). Overdue and a late tow carry their minutes.
  // With no alert, the time to the next deadline, quietly.
  const alerts = alertsOf(c, now);
  return (
    <span className="flex flex-col items-start gap-0.5 text-[14px]">
      {alerts.length === 0 && <DueChip c={c} now={now} />}
      {alerts.map((a) => a.value === 'overdue' || a.value === 'tow_late'
        ? <DueChip key={a.value} c={c} now={now} />
        : <AttentionIndicator key={a.value} kind={ALERT_KIND[a.value]} className="text-[14px]">{a.label}</AttentionIndicator>)}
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





const mins = fmtMins;

/** Minutes left at which a deadline turns into a warning. Before that, the time is plain information. */
const SOON_MIN = 3;

/** Time to the next deadline. Plain text until it needs the agent; then an attention indicator. */
function DueChip({ c, now }: { c: Case; now: number }) {
  const plain = (t: string) => <span className="text-[14px] text-ink tabular">{t}</span>;
  const attn = (kind: 'overdue' | 'late' | 'soon', t: string) => <AttentionIndicator kind={kind} className="text-[14px] tabular">{t}</AttentionIndicator>;
  if (c.status === 'en_route' && c.assignment?.eta) {
    const left = Date.parse(c.assignment.eta) - now;
    return isTowLate(c, now) ? attn('late', `${HelpNoun(c)} ${fmtLate(left)} late`) : plain(left > 0 ? `Arrives in ${mins(left)}` : 'Arriving now');
  }
  // Nothing when there is no deadline: «Awaiting reply» in Status already says the driver has it.
  const d = nextStepDeadline(c);
  if (!d) return null;
  // Name the step, so nobody has to work it out from the status: «Review 9 min overdue», «Set-off due in 4 min».
  const step = STEP_NAME[d.step] ?? 'Next step';
  const left = d.dueAt - now;
  if (left < 0) return attn('overdue', `${step} ${fmtLate(left)} overdue`);
  return left <= SOON_MIN * 60_000 ? attn('soon', `${step} due in ${mins(left)}`) : plain(`${step} due in ${mins(left)}`);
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

const NARROW = '(max-width: 639px)';
function subscribeNarrow(cb: () => void) {
  const m = matchMedia(NARROW);
  m.addEventListener('change', cb);
  return () => m.removeEventListener('change', cb);
}
