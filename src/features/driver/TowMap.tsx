import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import type { LatLng } from '../../domain/tow';

/**
 * Map with the driver's position and the tow truck's. OpenStreetMap tiles; where they can't load (offline, or
 * a sandboxed viewer that blocks remote images) a drawn street pattern takes their place, so the map never
 * reads as broken. The truck glides along a road (re-placed every second, with a short transition), so it is
 * seen moving. Purely visual: the same information is given as text next to it.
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
const ll = (p: LatLng): L.LatLngTuple => [p.lat, p.lng];

export function TowMap({ driver, truck, start, route, ahead, className, label = 'Map showing your position and the tow truck’s' }: {
  driver: LatLng; truck?: LatLng; start?: LatLng; route?: LatLng[]; ahead?: LatLng[]; className?: string; label?: string;
}) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const layers = useRef<{ truck?: L.Marker; road?: L.Polyline; ahead?: L.Polyline; driver?: L.Marker; framed?: string }>({});

  useEffect(() => {
    if (!el.current || map.current) return;
    const m = L.map(el.current, { zoomControl: false, attributionControl: true, scrollWheelZoom: false, dragging: true, keyboard: false });
    const tiles = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 18,
      attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    }).addTo(m);
    // No tiles (blocked or offline): show the drawn streets instead of a flat grey box.
    tiles.on('tileerror', () => el.current?.classList.add('map-drawn'));
    L.control.zoom({ position: 'bottomright' }).addTo(m);
    m.attributionControl.setPrefix('Leaflet');
    map.current = m;
    return () => { m.remove(); map.current = null; layers.current = {}; };
  }, []);

  useEffect(() => {
    const m = map.current;
    if (!m) return;
    const l = layers.current;
    if (!l.driver) l.driver = L.marker(ll(driver), { icon: DRIVER_ICON, title: 'Your position', keyboard: false, zIndexOffset: 400 }).addTo(m);
    else l.driver.setLatLng(ll(driver));

    // The whole road, quiet; the part still ahead, dashed navy.
    if (route) {
      if (!l.road) l.road = L.polyline(route.map(ll), { color: '#ffffff', weight: 9, opacity: 0.9, lineCap: 'round', lineJoin: 'round' }).addTo(m);
      else l.road.setLatLngs(route.map(ll));
    }
    if (truck) {
      const path = (ahead ?? [truck, driver]).map(ll);
      if (!l.ahead) l.ahead = L.polyline(path, { color: '#222749', weight: 4, dashArray: '2 8', lineCap: 'square' }).addTo(m);
      else l.ahead.setLatLngs(path);
      if (!l.truck) {
        l.truck = L.marker(ll(truck), { icon: TRUCK_ICON, title: 'Tow truck', keyboard: false, zIndexOffset: 500 }).addTo(m);
        l.truck.getElement()?.classList.add('tow-glide');
      } else l.truck.setLatLng(ll(truck));
    }
    // Frame once per situation (not on every tick, or the map would jump while the truck moves).
    const key = `${driver.lat},${driver.lng}|${truck ? 'moving' : start ? 'base' : 'alone'}`;
    if (l.framed !== key) {
      l.framed = key;
      const pts: L.LatLngTuple[] = [ll(driver)];
      if (truck) pts.push(ll(truck));
      else if (start && truck !== undefined) pts.push(ll(start));
      if (pts.length > 1) m.fitBounds(L.latLngBounds(pts), { padding: [44, 44], maxZoom: 15 });
      else m.setView(ll(driver), 14);
    }
  }, [driver.lat, driver.lng, truck?.lat, truck?.lng, start?.lat, start?.lng, route, ahead]);

  return <div ref={el} className={`tow-map ${className ?? ''}`} role="figure" aria-label={label} />;
}
