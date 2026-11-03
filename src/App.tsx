import { AppShell } from './app/AppShell';
import { AboutPage } from './features/about/AboutPage';
import { Landing } from './features/demo/Landing';
import { goDriverFrame, SplitView } from './features/demo/SplitView';
import { DriverApp } from './features/driver/DriverApp';
import { ManagerApp } from './features/manager/ManagerApp';
import { IS_DRIVER_APP, IS_EMBED, Link, navigate, useRoute } from './lib/router';
import { Toaster } from './ui/toast';

export function App() {
  const { segments } = useRoute();
  const page = segments[0] ?? '';

  // conductor.html — the link a mutua would send. Driver only.
  if (IS_DRIVER_APP) return (<><DriverApp /><Toaster /></>);
  // Split-view panes render without the outer demo chrome.
  if (IS_EMBED) return (<>{page === 'conductor' ? <DriverApp /> : <ManagerApp />}<Toaster /></>);

  return (
    <>
      <AppShell goDriver={page === 'dividida' ? goDriverFrame : (p) => navigate(p)}>
        {page === '' && <Landing />}
        {page === 'conductor' && <div className="flex flex-1 bg-soft"><DriverApp /></div>}
        {page === 'gestor' && <ManagerApp />}
        {page === 'dividida' && <SplitView />}
        {page === 'acerca' && <AboutPage />}
        {!['', 'conductor', 'gestor', 'dividida', 'acerca'].includes(page) && (
          <main className="mx-auto max-w-[640px] px-4 py-16 text-center">
            <h1 className="text-[28px] font-bold">Esta página no existe</h1>
            <Link to="/" className="mt-4 inline-flex min-h-11 items-center font-semibold underline">Volver al inicio de la demo</Link>
          </main>
        )}
      </AppShell>
      <Toaster />
    </>
  );
}
