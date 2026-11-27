import { LATE_GRACE_MIN } from './sla';
import type { Case } from './types';

/**
 * Where the tow truck is and how long it needs.
 *
 * There is no live feed from providers in this prototype, so the truck's
 * position is derived from the case itself: it leaves from a point a few
 * kilometres away when the manager marks «on the way» and moves in a straight
 * line towards the driver, arriving at the ETA the manager entered. A real
 * integration would replace `towProgress` with the provider's GPS position.
 */
export interface LatLng { lat: number; lng: number }

const EARTH_KM = 6371;
const rad = (d: number) => (d * Math.PI) / 180;

export function distanceKm(a: LatLng, b: LatLng) {
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_KM * Math.asin(Math.sqrt(h));
}

/** Provider base: deterministic per case, ~6–9 km from the driver. */
export function towStart(c: Case, driver: LatLng): LatLng {
  const seed = [...c.id].reduce((n, ch) => n + ch.charCodeAt(0), 0);
  const angle = (seed % 360) * (Math.PI / 180);
  const km = 6 + (seed % 4);
  return {
    lat: driver.lat + (km / 111) * Math.cos(angle),
    lng: driver.lng + (km / (111 * Math.cos(rad(driver.lat)))) * Math.sin(angle),
  };
}

/**
 * A believable road from the base to her: two bends instead of a straight line (roads don't go as the crow
 * flies). Deterministic per case. Still a simulation: a real integration draws the provider's route.
 */
export function towRoute(start: LatLng, driver: LatLng): LatLng[] {
  const mid = (t: number, bend: number) => ({
    lat: start.lat + (driver.lat - start.lat) * t + (driver.lng - start.lng) * bend,
    lng: start.lng + (driver.lng - start.lng) * t - (driver.lat - start.lat) * bend,
  });
  return [start, mid(0.35, 0.12), mid(0.7, -0.08), driver];
}

const pathKm = (pts: LatLng[]) => pts.slice(1).reduce((s, p, i) => s + distanceKm(pts[i], p), 0);

/** The point at a fraction of the route's length, and the route still ahead of it. */
export function alongRoute(pts: LatLng[], progress: number): { at: LatLng; ahead: LatLng[] } {
  const total = pathKm(pts);
  let target = Math.min(1, Math.max(0, progress)) * total;
  for (let i = 1; i < pts.length; i++) {
    const seg = distanceKm(pts[i - 1], pts[i]);
    if (target <= seg || i === pts.length - 1) {
      const f = seg ? Math.min(1, target / seg) : 1;
      const at = { lat: pts[i - 1].lat + (pts[i].lat - pts[i - 1].lat) * f, lng: pts[i - 1].lng + (pts[i].lng - pts[i - 1].lng) * f };
      return { at, ahead: [at, ...pts.slice(i)] };
    }
    target -= seg;
  }
  return { at: pts[pts.length - 1], ahead: [pts[pts.length - 1]] };
}

export const departedAt = (c: Case) => c.timeline.find((e) => e.to === 'en_route')?.at;

export interface TowStatus {
  phase: 'waiting' | 'en_route' | 'arriving' | 'done';
  /** Whole minutes until the ETA (en_route only, when there is an ETA). */
  minutesLeft?: number;
  /** 0 at departure, 1 at the driver. */
  progress: number;
  driver?: LatLng;
  truck?: LatLng;
  start?: LatLng;
  kmLeft?: number;
  /** The road from the base to her, and the part still ahead of the truck. */
  route?: LatLng[];
  ahead?: LatLng[];
}

export function towStatus(c: Case, now = Date.now()): TowStatus {
  const driver = c.location.coords;
  const start = driver ? towStart(c, driver) : undefined;
  const route = driver && start ? towRoute(start, driver) : undefined;
  if (c.status === 'completed' || c.status === 'cancelled') return { phase: 'done', progress: 1, driver, truck: driver, start, kmLeft: 0, route };
  if (c.status !== 'en_route') return { phase: 'waiting', progress: 0, driver, truck: start, start, kmLeft: route ? pathKm(route) : undefined, route, ahead: route };

  const eta = c.assignment?.eta ? Date.parse(c.assignment.eta) : undefined;
  const left = Date.parse(departedAt(c) ?? c.updatedAt);
  let progress = 0;
  if (eta && eta > left) progress = Math.min(1, Math.max(0, (now - left) / (eta - left)));
  // Late: the truck has not arrived, so the map must not show it at the driver's side.
  const late = !!eta && now > eta + LATE_GRACE_MIN * 60_000;
  if (late) progress = 0.92;
  const pos = route ? alongRoute(route, progress) : undefined;
  const truck = pos?.at;
  const minutesLeft = eta ? Math.max(0, Math.ceil((eta - now) / 60_000)) : undefined;
  return {
    phase: minutesLeft === 0 && !late ? 'arriving' : 'en_route',
    minutesLeft,
    progress,
    driver,
    truck,
    start,
    kmLeft: pos ? pathKm(pos.ahead) : undefined,
    route,
    ahead: pos?.ahead,
  };
}
