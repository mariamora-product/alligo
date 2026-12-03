import { useEffect, useSyncExternalStore } from 'react';
import { ConsoleShell } from './app/ConsoleShell';
import { Landing } from './features/demo/Landing';
import { SplitView } from './features/demo/SplitView';
import { PhoneShowcase, SHOWCASE_QUERY } from './features/demo/PhoneShowcase';
import { DriverApp } from './features/driver/DriverApp';
import { Login } from './features/manager/Login';
import { ManagerApp } from './features/manager/ManagerApp';
import { IS_DRIVER_APP, IS_EMBED, useRoute } from './lib/router';
import { useSession } from './state/session';
import { Toaster } from './ui/toast';

/**
 * Two products, two entry points:
 *  - driver.html → the driver's mobile app (no sign-in: the insurer's link identifies her)
 *  - index.html     → project entry (choose), the insurer's console (with sign-in) and the split view
 */
export function App() {
  const { segments, path } = useRoute();
  const page = segments[0] ?? '';
  const user = useSession();
  const wide = useSyncExternalStore(subscribeWide, () => matchMedia(SHOWCASE_QUERY).matches, () => false);

  // Driver screens always live in the driver app's own document.
  useEffect(() => {
    if (!IS_DRIVER_APP && page === 'driver') window.location.replace(`./driver.html#${path}`);
  }, [page, path]);

  // On a wide screen the driver app is shown inside a drawn phone; the app itself runs in the phone (one instance).
  if (IS_DRIVER_APP && !IS_EMBED && wide) return <PhoneShowcase />;
  if (IS_DRIVER_APP) return (<><DriverApp /><Toaster /></>);
  if (page === 'driver') return null;
  if (page === 'split' && !IS_EMBED) return (<><SplitView /><Toaster /></>);
  if (page === 'console' || IS_EMBED) {
    if (!user) return <Login />;
    return (<><ConsoleShell><ManagerApp /></ConsoleShell><Toaster /></>);
  }
  return <Landing />;
}

function subscribeWide(cb: () => void) {
  const m = matchMedia(SHOWCASE_QUERY);
  m.addEventListener('change', cb);
  return () => m.removeEventListener('change', cb);
}
