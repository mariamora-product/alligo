import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import type { LatLng } from '../../domain/tow';

/**
 * Map with the driver's position and the tow truck's. OpenStreetMap tiles;
 * where tiles can't load (offline, sandboxed viewer) the markers and the
 * route still render on a plain background. Purely visual: the same
 * information is given as text next to it.
 */
const pin = (cls: string, html: string) => L.divIcon({ className: '', html: `<div class="${cls}">${html}</div>`, iconSize: [36, 36], iconAnchor: [18, 18] });

const DRIVER_ICON = pin(
  'flex size-9 items-center justify-center rounded-full border-[3px] border-white bg-coral shadow-[0_2px_6px_rgb(34_41_79/0.35)]',
  '<span class="block size-2.5 rounded-full bg-white"></span>',
);
const TRUCK_ICON = pin(
  'flex size-9 items-center justify-center rounded-[8px] border-2 border-white bg-indigo text-white shadow-[0_2px_6px_rgb(34_41_79/0.35)]',
  '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="square"><path d="M2 6h11v10H2ZM13 9h4l4 4v3h-8"/><circle cx="6" cy="17.5" r="1.8"/><circle cx="17" cy="17.5" r="1.8"/></svg>',
);

export function TowMap({ driver, truck, start, className, label = 'Map showing your position and the tow truck’s' }: { driver: LatLng; truck?: LatLng; start?: LatLng; className?: string; label?: string }) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const layers = useRef<{ truck?: L.Marker; route?: L.Polyline; driver?: L.Marker }>({});

  useEffect(() => {
    if (!el.current || map.current) return;
    const m = L.map(el.current, { zoomControl: false, attributionControl: true, scrollWheelZoom: false, dragging: true, keyboard: false });
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 18,
      attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    }).addTo(m);
    L.control.zoom({ position: 'bottomright' }).addTo(m);
    m.attributionControl.setPrefix('Leaflet');
    map.current = m;
    return () => { m.remove(); map.current = null; layers.current = {}; };
  }, []);

  useEffect(() => {
    const m = map.current;
    if (!m) return;
    const l = layers.current;
    if (!l.driver) l.driver = L.marker([driver.lat, driver.lng], { icon: DRIVER_ICON, title: 'Your position', keyboard: false }).addTo(m);
    else l.driver.setLatLng([driver.lat, driver.lng]);

    if (truck) {
      if (!l.truck) l.truck = L.marker([truck.lat, truck.lng], { icon: TRUCK_ICON, title: 'Tow truck', keyboard: false, zIndexOffset: 500 }).addTo(m);
      else l.truck.setLatLng([truck.lat, truck.lng]);
      const path: L.LatLngExpression[] = [[truck.lat, truck.lng], [driver.lat, driver.lng]];
      if (!l.route) l.route = L.polyline(path, { color: '#22294F', weight: 4, dashArray: '2 8', lineCap: 'square' }).addTo(m);
      else l.route.setLatLngs(path);
    }
    const pts: L.LatLngExpression[] = [[driver.lat, driver.lng]];
    if (truck) pts.push([truck.lat, truck.lng]);
    else if (start && truck !== undefined) pts.push([start.lat, start.lng]);
    if (pts.length > 1) m.fitBounds(L.latLngBounds(pts), { padding: [40, 40], maxZoom: 15 });
    else m.setView([driver.lat, driver.lng], 14);
  }, [driver.lat, driver.lng, truck?.lat, truck?.lng, start?.lat, start?.lng]);

  return <div ref={el} className={className} role="img" aria-label={label} style={{ background: '#e8eaf0' }} />;
}
