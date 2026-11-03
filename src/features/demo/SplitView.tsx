import { DemoControls } from '../../app/DemoControls';
import { signIn, useSession } from '../../state/session';
import { useEffect } from 'react';

/**
 * Presentation view: the driver app and the insurer console side by side.
 * Each side is its own document (iframe), exactly like two tabs, so what you
 * see here is the real cross-tab sync — not a shared React tree.
 */
export const DRIVER_FRAME_ID = 'driver-frame';

export function goDriverFrame(path: string) {
  const f = document.getElementById(DRIVER_FRAME_ID) as HTMLIFrameElement | null;
  if (f?.contentWindow) f.contentWindow.location.hash = path;
}

export function SplitView() {
  const user = useSession();
  useEffect(() => { if (!user) signIn(); }, [user]); // the console pane needs a session

  return (
    <div className="flex min-h-dvh flex-col bg-soft">
      <header className="flex items-center gap-3 border-b border-line bg-surface px-4 py-2">
        <a href="./index.html#/" className="flex min-h-11 items-center" aria-label="allígo, pantalla inicial">
          <img src="./brand/alligo-logo.svg" alt="allígo" className="w-[96px]" />
        </a>
        <h1 className="text-[15px] font-semibold" style={{ fontFamily: 'var(--font-sans)' }}>Conductora y gestor a la vez</h1>
        <div className="ml-auto"><DemoControls surface="split" tone="light" goFrame={goDriverFrame} /></div>
      </header>
      <main className="flex flex-1 flex-col gap-4 p-4 lg:flex-row">
        <section aria-label="App de la conductora (móvil)" className="flex flex-col lg:w-[400px] lg:shrink-0">
          <p className="mb-2 text-[13px] font-semibold uppercase tracking-wide text-ink-2">App de la conductora</p>
          <iframe id={DRIVER_FRAME_ID} title="App de la conductora" src="./conductor.html?embed=1"
            className="h-[760px] w-full rounded-[var(--radius-ui)] border border-line bg-canvas lg:h-auto lg:flex-1" />
        </section>
        <section aria-label="Consola de la mutua" className="flex min-w-0 flex-1 flex-col">
          <p className="mb-2 text-[13px] font-semibold uppercase tracking-wide text-ink-2">Consola de la mutua</p>
          {user && (
            <iframe title="Consola de la mutua" src="./index.html?embed=1#/gestor"
              className="h-[760px] w-full rounded-[var(--radius-ui)] border border-line bg-canvas lg:h-auto lg:flex-1" />
          )}
        </section>
      </main>
    </div>
  );
}
