import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import type { LatLng } from '../../domain/tow';

/**
 * Map with the driver's position and the tow truck's. OpenStreetMap tiles; where they can't load (offline, or
 * a sandboxed viewer that blocks remote images) a drawn street pattern takes their place, so the map never
 * reads as broken. The truck glides along a road (re-placed every second, with a short transition), so it is
 * seen moving. Purely visual: the same information is given as text next to it.
 *
 * Routes, as in ride-hailing apps: only the part still ahead, a thick solid line with a white casing, in the
 * colour of its vehicle (navy tow, yellow taxi). With both on the map they run in two lanes, a few pixels to
 * each side, so where they share a road they read as two lines, never one on top of the other.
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
// Lucide's «car-taxi-front», white on the taxi yellow, the same build as the truck pin: vehicles are square, only
// the driver is round.
const TAXI_ICON = pin(
  'flex size-9 items-center justify-center rounded-[8px] border-2 border-white bg-taxi text-white shadow-[0_2px_6px_rgb(34_41_79/0.35)]',
  '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M10 2h4"/><path d="m21 8-2 2-1.5-3.7A2 2 0 0 0 15.646 5H8.4a2 2 0 0 0-1.903 1.257L5 10 3 8"/><path d="M7 14h.01"/><path d="M17 14h.01"/><rect width="18" height="8" x="3" y="10" rx="2"/><path d="M5 18v2"/><path d="M19 18v2"/></svg>',
);
const ll = (p: LatLng): L.LatLngTuple => [p.lat, p.lng];

const TOW_COLOUR = '#222749';
export const TAXI_COLOUR = '#bf8a00';
/** Half the distance between the two lanes, in screen pixels. */
const LANE_PX = 7;

/** The same line moved sideways by `px` screen pixels, so two routes on one road sit side by side. */
function offsetLine(m: L.Map, pts: LatLng[], px: number): L.LatLngTuple[] {
  if (!px || pts.length < 2) return pts.map(ll);
  const xy = pts.map((p) => m.latLngToLayerPoint(ll(p)));
  const normal = (a: L.Point, b: L.Point) => {
    const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1;
    return { x: -dy / len, y: dx / len };
  };
  return xy.map((p, i) => {
    const n1 = normal(xy[Math.max(0, i - 1)], xy[Math.max(1, i)]);
    const n2 = normal(xy[Math.min(xy.length - 2, i)], xy[Math.min(xy.length - 1, i + 1)]);
    const n = { x: (n1.x + n2.x) / 2, y: (n1.y + n2.y) / 2 };
    const k = Math.hypot(n.x, n.y) || 1;
    const q = m.layerPointToLatLng(L.point(p.x + (n.x / k) * px, p.y + (n.y / k) * px));
    return [q.lat, q.lng];
  });
}

type Line = { casing: L.Polyline; line: L.Polyline };
function drawLine(m: L.Map, current: Line | undefined, pts: LatLng[] | undefined, colour: string, px: number): Line | undefined {
  if (!pts || pts.length < 2) { current?.casing.remove(); current?.line.remove(); return undefined; }
  const path = offsetLine(m, pts, px);
  if (current) { current.casing.setLatLngs(path); current.line.setLatLngs(path); return current; }
  return {
    casing: L.polyline(path, { color: '#ffffff', weight: 10, opacity: 1, lineCap: 'round', lineJoin: 'round', interactive: false }).addTo(m),
    line: L.polyline(path, { color: colour, weight: 5, opacity: 1, lineCap: 'round', lineJoin: 'round', interactive: false }).addTo(m),
  };
}

export function TowMap({ driver, truck, start, ahead, taxi, taxiAhead, here, className, label = 'Map showing your position and the tow truck’s' }: {
  driver: LatLng; truck?: LatLng; start?: LatLng; route?: LatLng[]; ahead?: LatLng[];
  /** The taxi, while it is on its way, and its road still ahead. */
  taxi?: LatLng; taxiAhead?: LatLng[];
  /** The tow has arrived: no route, the truck parked beside her, and one soft pulse on her pin. */
  here?: boolean;
  className?: string; label?: string;
}) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const layers = useRef<{ truck?: L.Marker; taxi?: L.Marker; towLine?: Line; taxiLine?: Line; driver?: L.Marker; framed?: string }>({});
  const draw = useRef<() => void>(() => {});

  useEffect(() => {
    if (!el.current || map.current) return;
    const m = L.map(el.current, { zoomControl: false, attributionControl: true, scrollWheelZoom: false, dragging: true, keyboard: false, zoomSnap: 0.25 });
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
    l.driver.getElement()?.classList.toggle('pin-arrived', !!here);

    // Frame once per situation (not on every tick, or the map would jump while the truck moves).
    const key = `${driver.lat},${driver.lng}|${here ? 'here' : truck ? 'moving' : start ? 'base' : 'alone'}|${taxi ? 'taxi' : ''}`;
    if (l.framed !== key) {
      l.framed = key;
      const pts: L.LatLngTuple[] = [ll(driver)];
      if (truck) pts.push(ll(truck));
      if (taxi) pts.push(ll(taxi));
      if (pts.length > 1) m.fitBounds(L.latLngBounds(pts), { padding: [44, 44], maxZoom: 15 });
      else m.setView(ll(driver), 14);
    }

    // Lines are drawn in screen pixels (the lanes), so they are redrawn when the zoom changes.
    draw.current = () => {
      const both = !!(truck && taxi);
      const towPath = truck && !here ? (ahead ?? [truck, driver]) : undefined;
      const taxiPath = taxi ? (taxiAhead ?? [taxi, driver]) : undefined;
      // Casings under both lines: re-adding the tow first keeps the order casing, casing, line, line.
      l.towLine = drawLine(m, l.towLine, towPath, TOW_COLOUR, both ? -LANE_PX : 0);
      l.taxiLine = drawLine(m, l.taxiLine, taxiPath, TAXI_COLOUR, both ? LANE_PX : 0);
      l.towLine?.casing.bringToBack(); l.taxiLine?.casing.bringToBack();
    };
    draw.current();

    if (truck) {
      if (!l.truck) {
        l.truck = L.marker(ll(truck), { icon: TRUCK_ICON, title: 'Tow truck', keyboard: false, zIndexOffset: 500 }).addTo(m);
        l.truck.getElement()?.classList.add('tow-glide');
      } else l.truck.setLatLng(ll(truck));
    } else if (l.truck) { l.truck.remove(); l.truck = undefined; }
    if (taxi) {
      if (!l.taxi) {
        l.taxi = L.marker(ll(taxi), { icon: TAXI_ICON, title: 'Taxi', keyboard: false, zIndexOffset: 450 }).addTo(m);
        l.taxi.getElement()?.classList.add('tow-glide');
      } else l.taxi.setLatLng(ll(taxi));
    } else if (l.taxi) { l.taxi.remove(); l.taxi = undefined; }
  }, [driver.lat, driver.lng, truck?.lat, truck?.lng, start?.lat, start?.lng, ahead, taxi?.lat, taxi?.lng, taxiAhead, here]);

  useEffect(() => {
    const m = map.current;
    if (!m) return;
    const redraw = () => draw.current();
    m.on('zoomend', redraw);
    return () => { m.off('zoomend', redraw); };
  }, []);

  // isolate: Leaflet gives its panes and controls z-indexes of 400–1000; keep them inside the map so they never ride
  // over the sticky headers of the page when it scrolls.
  return <div ref={el} className={`tow-map isolate ${className ?? ''}`} role="figure" aria-label={label} />;
}
