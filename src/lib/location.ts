import { demoStore } from '../state/demo';

/**
 * Device position.
 *
 * Real path: the browser asks for permission (navigator.geolocation), then
 * the coordinates are turned into a readable address with OpenStreetMap's
 * Nominatim reverse geocoder. If the address lookup fails, the coordinates
 * are kept and the driver is asked to add a reference.
 *
 * Presentation path: when «Simular ubicación en Antequera» is on in
 * Escenarios (useful where the browser has no GPS, e.g. a sandboxed viewer),
 * a plausible motorway position near Antequera (Málaga) is returned instead.
 */
export interface DevicePosition {
  address: string;
  coords: { lat: number; lng: number };
  accuracyM?: number;
  /** False when only coordinates are known (address lookup failed). */
  readable: boolean;
}

export class LocationError extends Error {
  constructor(public reason: 'denied' | 'unavailable' | 'timeout') {
    super(reason);
  }
}

// ── Real geolocation ─────────────────────────────────────────────────────────

function currentPosition(): Promise<GeolocationPosition> {
  return new Promise((resolve, reject) => {
    if (!('geolocation' in navigator)) return reject(new LocationError('unavailable'));
    navigator.geolocation.getCurrentPosition(resolve, (err) => {
      reject(new LocationError(err.code === 1 ? 'denied' : err.code === 3 ? 'timeout' : 'unavailable'));
    }, { enableHighAccuracy: true, timeout: 15_000, maximumAge: 30_000 });
  });
}

interface NominatimAddress {
  road?: string; house_number?: string; neighbourhood?: string; suburb?: string;
  village?: string; town?: string; city?: string; municipality?: string; province?: string; state?: string;
}

/** Readable Spanish address from coordinates. Returns null if the lookup fails. */
export async function reverseGeocode(lat: number, lng: number): Promise<string | null> {
  try {
    const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&zoom=17&addressdetails=1&accept-language=es`;
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 6000);
    const res = await fetch(url, { signal: ctrl.signal, headers: { Accept: 'application/json' } });
    clearTimeout(t);
    if (!res.ok) return null;
    const data = (await res.json()) as { address?: NominatimAddress; display_name?: string };
    const a = data.address;
    if (!a) return data.display_name ?? null;
    const street = [a.road, a.house_number].filter(Boolean).join(' ');
    const place = a.city || a.town || a.village || a.municipality || a.suburb || a.neighbourhood;
    const region = a.province || a.state;
    const parts = [street, place && region && place !== region ? `${place} (${region})` : place || region].filter(Boolean);
    return parts.length ? parts.join(' · ') : data.display_name ?? null;
  } catch {
    return null;
  }
}

// ── Simulated position (presentation only) ──────────────────────────────────

const ANTEQUERA: Array<Omit<DevicePosition, 'readable'>> = [
  { address: 'A-45, km 147, sentido Málaga · Antequera (Málaga)', coords: { lat: 37.0412, lng: -4.5873 } },
  { address: 'A-45, km 151, sentido Córdoba · Antequera (Málaga)', coords: { lat: 37.0705, lng: -4.5931 } },
  { address: 'A-92, km 148, sentido Granada · Antequera (Málaga)', coords: { lat: 37.0538, lng: -4.5262 } },
  { address: 'A-92, km 143, sentido Sevilla · Antequera (Málaga)', coords: { lat: 37.0461, lng: -4.5874 } },
  { address: 'A-45, km 144, sentido Málaga · Antequera (Málaga)', coords: { lat: 37.0189, lng: -4.5802 } },
];
let last = -1;

async function simulatedPosition(): Promise<DevicePosition> {
  await new Promise((r) => setTimeout(r, 900));
  let i = Math.floor(Math.random() * ANTEQUERA.length);
  if (i === last) i = (i + 1) % ANTEQUERA.length;
  last = i;
  const p = ANTEQUERA[i];
  const j = () => (Math.random() - 0.5) * 0.002;
  return { ...p, coords: { lat: +(p.coords.lat + j()).toFixed(5), lng: +(p.coords.lng + j()).toFixed(5) }, accuracyM: 12, readable: true };
}

// ── Entry point ───────────────────────────────────────────────────────────────

export async function getDevicePosition(): Promise<DevicePosition> {
  if (demoStore.get().simulateLocation) return simulatedPosition();
  const pos = await currentPosition();
  const lat = +pos.coords.latitude.toFixed(5);
  const lng = +pos.coords.longitude.toFixed(5);
  const address = await reverseGeocode(lat, lng);
  return {
    address: address ?? `Posición GPS ${lat}, ${lng}`,
    coords: { lat, lng },
    accuracyM: Math.round(pos.coords.accuracy),
    readable: !!address,
  };
}
