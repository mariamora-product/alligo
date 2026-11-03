import { useEffect } from 'react';
import { ConsoleShell } from './app/ConsoleShell';
import { Landing } from './features/demo/Landing';
import { SplitView } from './features/demo/SplitView';
import { DriverApp } from './features/driver/DriverApp';
import { Login } from './features/manager/Login';
import { ManagerApp } from './features/manager/ManagerApp';
import { IS_DRIVER_APP, IS_EMBED, useRoute } from './lib/router';
import { useSession } from './state/session';
import { Toaster } from './ui/toast';

/**
 * Two products, two entry points:
 *  - conductor.html → the driver's mobile app (no sign-in: the insurer's link identifies her)
 *  - index.html     → project entry (choose), the insurer's console (with sign-in) and the split view
 */
export function App() {
  const { segments, path } = useRoute();
  const page = segments[0] ?? '';
  const user = useSession();

  // Driver screens always live in the driver app's own document.
  useEffect(() => {
    if (!IS_DRIVER_APP && page === 'conductor') window.location.replace(`./conductor.html#${path}`);
  }, [page, path]);

  if (IS_DRIVER_APP) return (<><DriverApp /><Toaster /></>);
  if (page === 'conductor') return null;
  if (page === 'dividida' && !IS_EMBED) return (<><SplitView /><Toaster /></>);
  if (page === 'gestor' || IS_EMBED) {
    if (!user) return <Login />;
    return (<><ConsoleShell><ManagerApp /></ConsoleShell><Toaster /></>);
  }
  return <Landing />;
}
