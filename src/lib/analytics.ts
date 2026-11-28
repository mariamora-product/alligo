/**
 * Measurement events (proposal). Nothing leaves the browser: events are kept
 * in memory and exposed on `window.__alligoEvents` so they can be inspected in
 * a demo or in tests. A real product would forward them to an analytics API.
 *
 * Which future metric each event feeds (with its denominator) is documented in
 * DESIGN_DECISIONS.md → «Measurement».
 */
export type AnalyticsEvent =
  | 'request_started'
  | 'emergency_call_tapped'
  | 'step_completed'
  | 'photo_added'
  | 'photo_removed'
  | 'photo_upload_failed'
  | 'photos_skipped'
  | 'request_submitted'
  | 'submit_failed'
  | 'submit_retried'
  | 'submit_queued'
  | 'notifications_enabled'
  | 'clarification_requested'
  | 'clarification_answered'
  | 'driver_update_sent'
  | 'service_rated'
  | 'request_withdrawn'
  | 'request_cancelled'
  | 'request_reopened'
  | 'eta_revised'
  | 'no_provider_marked'
  | 'driver_update_seen'
  | 'assistance_assigned'
  | 'assistance_en_route'
  | 'tow_on_scene'
  | 'case_completed';

export interface TrackedEvent { name: AnalyticsEvent; at: string; props: Record<string, string | number | boolean | undefined> }

const log: TrackedEvent[] = [];

export function track(name: AnalyticsEvent, props: TrackedEvent['props'] = {}) {
  const e = { name, at: new Date().toISOString(), props };
  log.push(e);
  if (log.length > 200) log.shift();
  if (typeof window !== 'undefined') (window as unknown as { __alligoEvents: TrackedEvent[] }).__alligoEvents = log;
}

export const trackedEvents = () => [...log];
