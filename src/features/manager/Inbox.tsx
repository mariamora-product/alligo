import { useEffect, useMemo, useRef, useState } from 'react';
import clsx from 'clsx';
import { CAN_CONTINUE_LABEL, INCIDENT_LABEL, STATUS_COPY } from '../../domain/labels';
import type { Case, CaseStatus } from '../../domain/types';
import { navigate, Link } from '../../lib/router';
import { fmtAge } from '../../lib/time';
import { useNow } from '../../lib/useNow';
import { useCases } from '../../state/cases';
import { IconCamera, IconChevronDown, IconClock, IconSearch, IconUser } from '../../ui/icons';
import { isOverdue } from '../../domain/sla';
import { occupantsLabel, taxiSuggested } from '../../domain/occupants';
import { Button, StatusTag } from '../../ui/primitives';

type Filter = 'open' | 'all' | CaseStatus;
const FILTERS: Array<{ value: Filter; label: string }> = [
  { value: 'open', label: 'Abiertas (sin completar)' },
  { value: 'all', label: 'Todas' },
  ...(['submitted', 'reviewing', 'needs_information', 'assigned', 'en_route', 'completed'] as CaseStatus[]).map((s) => ({ value: s, label: STATUS_COPY[s].manager })),
];

const normalise = (s: string) => s.toLowerCase().replace(/[\s-]/g, '');

export function useInboxFilters() {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Filter>('open');
  const [oldestFirst, setOldestFirst] = useState(true);
  return { query, setQuery, filter, setFilter, oldestFirst, setOldestFirst };
}

export function Inbox({ selectedId, compact, f }: { selectedId?: string; compact?: boolean; f: ReturnType<typeof useInboxFilters> }) {
  const all = useCases();
  const now = useNow();
  const { query, setQuery, filter, setFilter, oldestFirst, setOldestFirst } = f;

  const rows = useMemo(() => {
    const q = normalise(query);
    return all
      .filter((c) => c.status !== 'draft')
      .filter((c) => (filter === 'all' ? true : filter === 'open' ? c.status !== 'completed' : c.status === filter))
      .filter((c) => !q || normalise(c.id).includes(q) || normalise(c.vehicle.plate).includes(q))
      .sort((a, b) => {
        const d = Date.parse(a.submittedAt ?? a.createdAt) - Date.parse(b.submittedAt ?? b.createdAt);
        return oldestFirst ? d : -d;
      });
  }, [all, query, filter, oldestFirst]);

  const unreviewed = all.filter((c) => c.status === 'submitted').length;
  const announce = useNewArrivals(all);

  return (
    <section aria-labelledby="inbox-h" className="flex min-h-0 flex-col">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-1">
        <h1 id="inbox-h" className="text-[28px] font-bold leading-9">Solicitudes</h1>
        <p className="text-[15px] text-ink-2">
          {unreviewed === 0 ? 'Todas las solicitudes recibidas están en revisión o atendidas.' : `${unreviewed} sin revisar`}
        </p>
      </div>
      <p className="sr-only" role="status" aria-live="polite">{announce}</p>

      <div className={clsx('mt-4 grid gap-3', compact ? 'grid-cols-1' : 'sm:grid-cols-[minmax(0,1fr)_240px]')}>
        <div>
          <label htmlFor="q" className="mb-1.5 block text-[14px] font-semibold">Buscar por expediente o matrícula</label>
          <div className="relative">
            <IconSearch size={18} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-2" />
            <input id="q" type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="AG-0141 o 4821 LKM"
              className="min-h-11 w-full rounded-[var(--radius-ui)] border border-line-strong bg-surface pl-10 pr-3 text-[15px] placeholder:text-ink-3 focus:outline-2 focus:outline-offset-0 focus:outline-indigo" />
          </div>
        </div>
        <div>
          <label htmlFor="st" className="mb-1.5 block text-[14px] font-semibold">Estado</label>
          <select id="st" value={filter} onChange={(e) => setFilter(e.target.value as Filter)}
            className="min-h-11 w-full rounded-[var(--radius-ui)] border border-line-strong bg-surface px-3 text-[15px] focus:outline-2 focus:outline-offset-0 focus:outline-indigo">
            {FILTERS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        </div>
      </div>

      <p className="mt-3 text-[14px] text-ink-2" aria-live="polite">
        {rows.length} {rows.length === 1 ? 'expediente' : 'expedientes'} · {oldestFirst ? 'las más antiguas primero' : 'las más recientes primero'}
      </p>

      {rows.length === 0 ? (
        <div className="mt-3 rounded-[var(--radius-ui)] border border-dashed border-line-strong bg-surface p-8 text-center">
          <p className="font-semibold">{query ? `Ningún expediente coincide con «${query}».` : 'No hay expedientes con este estado.'}</p>
          <Button variant="secondary" className="mt-3" onClick={() => { setQuery(''); setFilter('open'); }}>Quitar filtros</Button>
        </div>
      ) : (
        <div className="mt-2 overflow-x-auto rounded-[var(--radius-ui)] border border-line bg-surface scrollbar-thin">
          <table className="w-full border-collapse text-left text-[15px]">
            <caption className="sr-only">Expedientes de Mutua Demo. Usa la cabecera Antigüedad para cambiar el orden.</caption>
            <thead className="border-b border-line bg-soft text-[13px] text-ink-2">
              <tr>
                <th scope="col" className="px-3 py-2 font-semibold">Expediente</th>
                <th scope="col" aria-sort={oldestFirst ? 'descending' : 'ascending'} className="px-1 py-1 font-semibold">
                  <button onClick={() => setOldestFirst(!oldestFirst)} className="inline-flex min-h-11 items-center gap-1 rounded-[6px] px-2 hover:bg-line">
                    Antigüedad <IconChevronDown size={16} className={clsx(!oldestFirst && 'rotate-180')} />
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
      )}
    </section>
  );
}

function Row({ c, now, compact, selected }: { c: Case; now: number; compact?: boolean; selected: boolean }) {
  const unreviewed = c.status === 'submitted';
  return (
    <tr onClick={() => navigate(`/gestor/${c.id}`)}
      className={clsx('cursor-pointer border-b border-line last:border-0 hover:bg-soft', selected && 'bg-soft shadow-[inset_4px_0_0_var(--color-indigo)]')}>
      <td className="px-3 py-3 align-top">
        <Link to={`/gestor/${c.id}`} aria-current={selected ? 'page' : undefined} onClick={(e) => e.stopPropagation()}
          className={clsx('tabular underline-offset-2 hover:underline', unreviewed ? 'font-bold' : 'font-semibold')}>
          {c.id}
        </Link>
        {compact && <span className="block text-[13px] text-ink-2 tabular">{c.vehicle.plate}</span>}
      </td>
      <td className="whitespace-nowrap px-3 py-3 align-top tabular">
        {fmtAge(c.submittedAt ?? c.createdAt, now)}
        {isOverdue(c, now) && (
          <span className="mt-0.5 flex items-center gap-1 text-[13px] font-semibold text-ink">
            <IconClock size={14} /> Fuera de plazo
          </span>
        )}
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
            {taxiSuggested(c).suggested && <span className="inline-flex items-center gap-1 font-medium text-ink"><IconUser size={14} />{occupantsLabel(c)}</span>}
            {c.photos.length > 0 && <span className="inline-flex items-center gap-1"><IconCamera size={14} />{c.photos.length}<span className="sr-only"> fotos</span></span>}
          </span>
        </td>
      )}
      <td className="px-3 py-3 align-top"><StatusTag status={c.status} /></td>
    </tr>
  );
}

/** Announces cases that arrive while the console is open (e.g. sent from the driver tab). */
function useNewArrivals(all: Case[]) {
  const known = useRef(new Set(all.map((c) => c.id)));
  const [msg, setMsg] = useState('');
  useEffect(() => {
    const fresh = all.filter((c) => !known.current.has(c.id));
    fresh.forEach((c) => known.current.add(c.id));
    if (fresh.length) setMsg(`Nueva solicitud ${fresh.map((c) => c.id).join(', ')}`);
  }, [all]);
  return msg;
}
