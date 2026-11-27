import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import clsx from 'clsx';
import { INCIDENT_LABEL } from '../../domain/labels';
import { needsAttention } from '../../domain/queues';
import type { Case } from '../../domain/types';
import { Link, navigate } from '../../lib/router';
import { fmtAge } from '../../lib/time';
import { StatusBadge } from '../../ui/primitives';

/**
 * Map view: where the open cases are, for an agent who thinks in areas («two on the A-6, who's free up north?»).
 * Each pin is labelled with its key and opens the case. Purely a picture of the list: the same cases follow
 * as a list, which is what keyboards and screen readers use. Cases with a typed address have no position:
 * they are listed apart instead of being placed on a guess.
 */
export function CasesMap({ rows, now }: { rows: Case[]; now: number }) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const layer = useRef<L.LayerGroup | null>(null);
  const placed = rows.filter((c) => c.location.coords);
  const unplaced = rows.filter((c) => !c.location.coords);
  const key = placed.map((c) => `${c.id}:${c.status}:${needsAttention(c, now)}`).join('|');

  useEffect(() => {
    if (!el.current || map.current) return;
    const m = L.map(el.current, { zoomControl: false, scrollWheelZoom: false, keyboard: false });
    const tiles = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 18, attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    }).addTo(m);
    tiles.on('tileerror', () => el.current?.classList.add('map-drawn'));
    L.control.zoom({ position: 'bottomright' }).addTo(m);
    m.attributionControl.setPrefix('Leaflet');
    layer.current = L.layerGroup().addTo(m);
    m.setView([40.4168, -3.7038], 10);
    map.current = m;
    return () => { m.remove(); map.current = null; layer.current = null; };
  }, []);

  useEffect(() => {
    const m = map.current;
    const g = layer.current;
    if (!m || !g) return;
    g.clearLayers();
    for (const c of placed) {
      const alert = needsAttention(c, now);
      // A label, not a dot: the key is what the agent says out loud. Red edge = something needs attention.
      const icon = L.divIcon({
        className: '',
        html: `<span class="case-pin${alert ? ' case-pin-alert' : ''}">${c.id}</span>`,
        iconSize: [72, 26], iconAnchor: [36, 30],
      });
      L.marker([c.location.coords!.lat, c.location.coords!.lng], { icon, title: `${c.id} · ${c.location.address}`, keyboard: false })
        .on('click', () => navigate(`/console/${c.id}`))
        .addTo(g);
    }
    if (placed.length > 1) m.fitBounds(L.latLngBounds(placed.map((c) => [c.location.coords!.lat, c.location.coords!.lng] as L.LatLngTuple)), { padding: [48, 48], maxZoom: 13 });
    else if (placed.length === 1) m.setView([placed[0].location.coords!.lat, placed[0].location.coords!.lng], 13);
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="mt-2 grid gap-3 lg:grid-cols-[minmax(0,1fr)_300px]">
      <div ref={el} className="tow-map h-[420px] w-full rounded-[var(--radius-ui)] border border-line lg:h-[560px]"
        role="figure" aria-label={`Map with ${placed.length} ${placed.length === 1 ? 'case' : 'cases'}. The same cases are listed next to it.`} />
      <div className="flex flex-col gap-3">
        <MapList title="On the map" rows={placed} now={now} />
        {unplaced.length > 0 && <MapList title="Typed address, no position" rows={unplaced} now={now} />}
      </div>
    </div>
  );
}

function MapList({ title, rows, now }: { title: string; rows: Case[]; now: number }) {
  return (
    <section aria-label={title} className="rounded-[var(--radius-ui)] border border-line bg-surface">
      <p className="border-b border-line bg-soft px-3 py-2 text-[12px] font-semibold uppercase tracking-[0.04em] text-ink-2">{title} · {rows.length}</p>
      <ul>
        {rows.map((c) => (
          <li key={c.id} className="border-b border-line last:border-0">
            <Link to={`/console/${c.id}`} className={clsx('block px-3 py-2.5 hover:bg-hover active:bg-pressed')}>
              <span className="flex items-center justify-between gap-2">
                <span className="tabular font-semibold">{c.id}</span>
                <StatusBadge status={c.status} />
              </span>
              <span className="mt-0.5 block text-[13px] text-ink-2">{c.location.address}</span>
              <span className="block text-[13px] text-ink-2">{c.incident.type && INCIDENT_LABEL[c.incident.type]} · {fmtAge(c.submittedAt ?? c.createdAt, now)}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
