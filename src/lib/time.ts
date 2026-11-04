/** All timestamps are shown in Madrid local time (the service runs in Spain), 24 h clock. */
export const LOCAL_TZ = 'Europe/Madrid';

const t = new Intl.DateTimeFormat('en-GB', { timeZone: LOCAL_TZ, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
const dt = new Intl.DateTimeFormat('en-GB', { timeZone: LOCAL_TZ, day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });

export const fmtTime = (iso: string) => t.format(new Date(iso));
export const fmtDateTime = (iso: string) => dt.format(new Date(iso));

/** «12 min ago», «3 h ago». Coarse on purpose: it answers «how long has this waited?». */
export function fmtAge(iso: string, now = Date.now()): string {
  const min = Math.max(0, Math.round((now - new Date(iso).getTime()) / 60_000));
  if (min < 1) return 'just now';
  if (min < 60) return `${min} min ago`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  if (h < 24) return m ? `${h} h ${m} min ago` : `${h} h ago`;
  return `${Math.floor(h / 24)} d ago`;
}

export function minutesSince(iso: string, now = Date.now()) {
  return Math.max(0, Math.round((now - new Date(iso).getTime()) / 60_000));
}
