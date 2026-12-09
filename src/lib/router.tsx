import { useSyncExternalStore, type AnchorHTMLAttributes } from 'react';

/**
 * Minimal hash router (same approach as SRC): static hosting on Netlify with
 * no rewrite rules. Routes: #/, #/driver/…, #/console/AG-0141, #/split
 */
function subscribe(fn: () => void) {
  window.addEventListener('hashchange', fn);
  return () => window.removeEventListener('hashchange', fn);
}

/** driver.html sets window.ALLIGO_APP = 'driver': driver-only entry, the link an insurer would send. */
export const IS_DRIVER_APP =
  typeof window !== 'undefined' && (window as unknown as { ALLIGO_APP?: string }).ALLIGO_APP === 'driver';

/** Inside the split view each side is an iframe with ?embed=1 — no outer demo chrome. */
export const IS_EMBED = typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('embed');
/** Inside the phone drawn around the driver app on wide screens (?embed=phone): embedded, but with its Scenarios. */
export const IN_PHONE = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('embed') === 'phone';

/** True when the page was opened with no route, i.e. straight from the link. */
export const OPENED_WITHOUT_ROUTE = typeof window !== 'undefined' && !window.location.hash.replace(/^#\/?/, '');

const getHash = () => window.location.hash.replace(/^#/, '') || (IS_DRIVER_APP ? '/driver' : '/');

export function useRoute() {
  const path = useSyncExternalStore(subscribe, getHash);
  const [pathname, query = ''] = path.split('?');
  const segments = pathname.split('/').filter(Boolean);
  return { path: pathname, segments, params: new URLSearchParams(query) };
}

export function navigate(to: string, opts: { replace?: boolean } = {}) {
  if (opts.replace) window.location.replace(`#${to}`);
  else window.location.hash = to;
}

export function Link({ to, ...rest }: AnchorHTMLAttributes<HTMLAnchorElement> & { to: string }) {
  return <a href={`#${to}`} {...rest} />;
}
