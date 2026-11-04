import { useMemo, useState } from 'react';
import { useFreshIds } from './activity';
import clsx from 'clsx';
import { CAN_CONTINUE_LABEL, INCIDENT_LABEL, STATUS_COPY } from '../../domain/labels';
import type { Case, CaseStatus } from '../../domain/types';
import { navigate, Link } from '../../lib/router';
import { fmtAge } from '../../lib/time';
import { useNow } from '../../lib/useNow';
import { useCases } from '../../state/cases';
import { IconChevronDown, IconSearch } from '../../ui/icons';
import { isOverdue, isTowLate } from '../../domain/sla';
import { occupantsLabel, taxiSuggested } from '../../domain/occupants';
import { unseenUpdates } from '../../domain/updates';
import { byUrgency } from '../../domain/priority';
import { policyActive } from '../../domain/policy';
import { Button, StatusTag, Select, inputCls, AlertText } from '../../ui/primitives';

type Filter = 'open' | 'all' | CaseStatus;
const FILTERS: Array<{ value: Filter; label: string }> = [
  { value: 'open', label: 'Abiertas' },
  { value: 'all', label: 'Todas' },
  ...(['submitted', 'reviewing', 'needs_information', 'assigned', 'en_route', 'completed', 'cancelled'] as CaseStatus[]).map((s) => ({ value: s, label: STATUS_COPY[s].manager })),
];

const normalise = (s: string) => s.toLowerCase().replace(/[\s-]/g, '');

export type SortMode = 'urgent' | 'old' | 'new';
const SORT_SUMMARY: Record<SortMode, string> = { urgent: 'las más urgentes primero', old: 'las más antiguas primero', new: 'las más nuevas primero' };

export function useInboxFilters() {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Filter>('open');
  const [sort, setSort] = useState<SortMode>('urgent');
  return { query, setQuery, filter, setFilter, sort, setSort };
}

export function Inbox({ selectedId, compact, f }: { selectedId?: string; compact?: boolean; f: ReturnType<typeof useInboxFilters> }) {
  const all = useCases();
  const now = useNow();
  const { query, setQuery, filter, setFilter, sort, setSort } = f;

  const rows = useMemo(() => {
    const q = normalise(query);
    return all
      .filter((c) => c.status !== 'draft')
      .filter((c) => (filter === 'all' ? true : filter === 'open' ? c.status !== 'completed' && c.status !== 'cancelled' : c.status === filter))
      .filter((c) => !q || normalise(c.id).includes(q) || normalise(c.vehicle.plate).includes(q))
      .sort((a, b) => {
        if (sort === 'urgent') return byUrgency(a, b);
        const d = Date.parse(a.submittedAt ?? a.createdAt) - Date.parse(b.submittedAt ?? b.createdAt);
        return sort === 'old' ? d : -d;
      });
  }, [all, query, filter, sort, sort === 'urgent' ? Math.floor(now / 60_000) : 0]);

  const unreviewed = all.filter((c) => c.status === 'submitted').length;

  return (
    <section aria-labelledby="inbox-h" className="flex min-h-0 flex-col">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-1">
        <h1 id="inbox-h" className="text-[28px] font-bold leading-9">Solicitudes</h1>
        <p className="text-[15px] text-ink-2">
          {unreviewed === 0 ? 'Todas las solicitudes recibidas están en revisión o atendidas.' : `${unreviewed} sin revisar`}
        </p>
      </div>

      <div className={clsx('mt-4 grid grid-cols-2 gap-3', !compact && 'sm:grid-cols-[minmax(0,1fr)_240px_240px]')}>
        <div className={clsx('col-span-2', !compact && 'sm:col-span-1')}>
          <label htmlFor="q" className="mb-1.5 block text-[14px] font-semibold">Buscar por expediente o matrícula</label>
          <div className="relative">
            <IconSearch size={18} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-2" />
            <input id="q" type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="AG-0141 o 4821 LKM"
              className={clsx(inputCls(), 'min-h-12 pl-10')} />
          </div>
        </div>
        <Select label="Estado" value={filter} onChange={(e) => setFilter(e.target.value as Filter)}>
          {FILTERS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </Select>
        {/* Also on phones, where there are cards instead of a sortable column. */}
        <Select label="Primero" value={sort} onChange={(e) => setSort(e.target.value as SortMode)}>
          <option value="urgent">Más urgentes</option>
          <option value="old">Más antiguas</option>
          <option value="new">Más nuevas</option>
        </Select>
      </div>

      <p className="mt-3 text-[14px] text-ink-2" aria-live="polite">
        {rows.length} {rows.length === 1 ? 'expediente' : 'expedientes'} · {SORT_SUMMARY[sort]}
      </p>

      {rows.length === 0 ? (
        <div className="mt-3 rounded-[var(--radius-ui)] border border-dashed border-line-strong bg-surface p-8 text-center">
          <p className="font-semibold">{query ? `Ningún expediente coincide con «${query}».` : 'No hay expedientes con este estado.'}</p>
          <Button variant="secondary" className="mt-3" onClick={() => { setQuery(''); setFilter('open'); }}>Quitar filtros</Button>
        </div>
      ) : (
        <>
        <ul className={clsx('mt-2 flex flex-col gap-2', compact ? 'hidden' : 'md:hidden')}>
          {rows.map((c) => <CardRow key={c.id} c={c} now={now} />)}
        </ul>
        <div className={clsx('mt-2 overflow-x-auto rounded-[var(--radius-ui)] border border-line bg-surface scrollbar-thin', !compact && 'max-md:hidden')}>
          <table className="w-full border-collapse text-left text-[15px]">
            <caption className="sr-only">Expedientes de Mutua Solana. Usa la cabecera Antigüedad para cambiar el orden.</caption>
            <thead className="border-b border-line bg-soft text-[13px] text-ink-2">
              <tr>
                <th scope="col" className="px-3 py-2 font-semibold">Expediente</th>
                <th scope="col" aria-sort={sort === 'urgent' ? undefined : sort === 'old' ? 'descending' : 'ascending'} className="px-1 py-1 font-semibold">
                  <button onClick={() => setSort(sort === 'old' ? 'new' : 'old')} className="inline-flex min-h-11 items-center gap-1 rounded-[6px] px-2 hover:bg-line">
                    Antigüedad <IconChevronDown size={16} className={clsx(sort === 'urgent' && 'opacity-40', sort === 'new' && 'rotate-180')} />
                    <span className="sr-only">, cambiar orden</span>
                  </button>
                </th>
                {!compact && <th scope="col" className="px-3 py-2 font-semibold">Vehículo</th>}
                {!compact && <th scope="col" className="px-3 py-2 font-semibold">Incidencia</th>}
                <th scope="col" className="px-3 py-2 font-semibold">Estado</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((c) => <Row key={c.id} c={c} now={now} compact={compact} selected={c.id === selectedId} />)}
            </tbody>
          </table>
        </div>
        </>
      )}
    </section>
  );
}

/** Small screens: one card per case, nothing cut off. */
function CardRow({ c, now }: { c: Case; now: number }) {
  const isFresh = useFreshIds().includes(c.id);
  const taxi = taxiSuggested(c).suggested;
  return (
    <li>
      <Link to={`/gestor/${c.id}`}
        className={clsx('block rounded-[var(--radius-ui)] border bg-surface p-4 hover:bg-soft', isFresh ? 'border-coral shadow-[inset_4px_0_0_var(--color-coral)]' : 'border-line')}>
        <span className="flex items-start justify-between gap-3">
          <span className="flex items-center gap-2">
            <span className={clsx('tabular', c.status === 'submitted' ? 'font-bold' : 'font-semibold')}>{c.id}</span>
            {isFresh && <span className="rounded-[4px] bg-coral px-1.5 text-[12px] font-semibold text-on-coral">Nueva</span>}
          </span>
          <StatusTag status={c.status} />
        </span>
        <span className="mt-2 block text-[15px]">
          {c.incident.type && INCIDENT_LABEL[c.incident.type]} · <span className="tabular">{c.vehicle.plate}</span> · {c.vehicle.make} {c.vehicle.model}
        </span>
        <span className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-[13px] text-ink-2">
          <span className="tabular">{fmtAge(c.submittedAt ?? c.createdAt, now)}</span>
          {c.incident.canContinue && <span>{CAN_CONTINUE_LABEL[c.incident.canContinue]}</span>}
          {taxi && <span className="font-medium text-ink">{occupantsLabel(c)}</span>}
          {c.photos.length > 0 && <span>{c.photos.length === 1 ? '1 foto' : `${c.photos.length} fotos`}</span>}
          {isOverdue(c, now) && <AlertText>{isTowLate(c, now) ? 'Grúa con retraso' : 'Fuera de plazo'}</AlertText>}
          {c.searching && c.status === 'reviewing' && <span className="font-medium text-ink">Buscando proveedor</span>}
          {c.policy.coverage && !policyActive(c.policy) && <AlertText>Póliza vencida</AlertText>}
        </span>
        <UpdateLine c={c} className="mt-2" />
      </Link>
    </li>
  );
}

function Row({ c, now, compact, selected }: { c: Case; now: number; compact?: boolean; selected: boolean }) {
  const unreviewed = c.status === 'submitted';
  const isFresh = useFreshIds().includes(c.id);
  return (
    <tr onClick={() => navigate(`/gestor/${c.id}`)}
      className={clsx('cursor-pointer border-b border-line last:border-0 hover:bg-soft', selected && 'bg-soft shadow-[inset_4px_0_0_var(--color-indigo)]', isFresh && !selected && 'anim-in bg-soft shadow-[inset_4px_0_0_var(--color-coral)]')}>
      <td className="px-3 py-3 align-top">
        <Link to={`/gestor/${c.id}`} aria-current={selected ? 'page' : undefined} onClick={(e) => e.stopPropagation()}
          className={clsx('tabular underline-offset-2 hover:underline', unreviewed ? 'font-bold' : 'font-semibold')}>
          {c.id}
        </Link>
        {isFresh && <span className="ml-2 inline-flex items-center gap-1 rounded-[4px] bg-coral px-1.5 text-[12px] font-semibold text-on-coral">Nueva</span>}
        {compact && <span className="block text-[13px] text-ink-2 tabular">{c.vehicle.plate}</span>}
      </td>
      <td className="whitespace-nowrap px-3 py-3 align-top tabular">
        {fmtAge(c.submittedAt ?? c.createdAt, now)}
        {isOverdue(c, now) && <div className="mt-1 text-[13px]"><AlertText>{isTowLate(c, now) ? 'Grúa con retraso' : 'Fuera de plazo'}</AlertText></div>}
        {c.searching && c.status === 'reviewing' && <div className="mt-1 text-[13px] font-medium">Buscando proveedor</div>}
      </td>
      {!compact && (
        <td className="px-3 py-3 align-top">
          <span className="block font-medium tabular">{c.vehicle.plate}</span>
          <span className="block text-[13px] text-ink-2">{c.vehicle.make} {c.vehicle.model}</span>
        </td>
      )}
      {!compact && (
        <td className="px-3 py-3 align-top">
          <span className="block">{c.incident.type && INCIDENT_LABEL[c.incident.type]}</span>
          <span className="flex items-center gap-2 text-[13px] text-ink-2">
            {c.incident.canContinue && CAN_CONTINUE_LABEL[c.incident.canContinue]}
            {taxiSuggested(c).suggested && <span className="font-medium text-ink">{occupantsLabel(c)}</span>}
            {c.photos.length > 0 && <span>{c.photos.length === 1 ? '1 foto' : `${c.photos.length} fotos`}</span>}
            {c.policy.coverage && !policyActive(c.policy) && <AlertText>Póliza vencida</AlertText>}
          </span>
          <UpdateLine c={c} className="mt-1" />
        </td>
      )}
      <td className="px-3 py-3 align-top"><StatusTag status={c.status} /></td>
    </tr>
  );
}

/** A driver notice the manager hasn't read yet: what it says, not a tag. Urgent ones in the alert colour. */
function UpdateLine({ c, className }: { c: Case; className?: string }) {
  const pending = unseenUpdates(c);
  if (!pending.length) return null;
  const last = pending[pending.length - 1];
  const urgent = pending.some((u) => u.urgent);
  const text = last.text.length > 70 ? `${last.text.slice(0, 67)}…` : last.text;
  const label = `${urgent ? 'Aviso urgente' : 'Aviso'} de ${c.contact.name.split(' ')[0]}`;
  return (
    <span className={clsx('block text-[13px]', className)}>
      {urgent ? <AlertText>{label}:</AlertText> : <span className="font-semibold text-ink">{label}:</span>} <span className="text-ink">«{text}»</span>
    </span>
  );
}
