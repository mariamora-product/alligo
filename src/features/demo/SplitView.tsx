/**
 * Presentation view: driver and manager side by side. Each side is its own
 * document (iframe), exactly like two tabs, so what you see here is the real
 * cross-tab sync — not a shared React tree.
 */
export const DRIVER_FRAME_ID = 'driver-frame';

export function goDriverFrame(path: string) {
  const f = document.getElementById(DRIVER_FRAME_ID) as HTMLIFrameElement | null;
  if (f?.contentWindow) f.contentWindow.location.hash = path;
}

export function SplitView() {
  return (
    <main className="flex flex-1 flex-col gap-4 bg-soft p-4 lg:flex-row">
      <h1 className="sr-only">Vista dividida: conductora y gestor</h1>
      <section aria-label="Vista de la conductora (móvil)" className="flex flex-col lg:w-[400px] lg:shrink-0">
        <p className="mb-2 text-[13px] font-semibold uppercase tracking-wide text-ink-2">Conductora · móvil</p>
        <iframe id={DRIVER_FRAME_ID} title="Vista de la conductora" src="./conductor.html?embed=1#/conductor"
          className="h-[760px] w-full rounded-[var(--radius-ui)] border border-line bg-canvas lg:h-auto lg:flex-1" />
      </section>
      <section aria-label="Consola del gestor" className="flex min-w-0 flex-1 flex-col">
        <p className="mb-2 text-[13px] font-semibold uppercase tracking-wide text-ink-2">Gestor · consola</p>
        <iframe title="Consola del gestor" src="./index.html?embed=1#/gestor"
          className="h-[760px] w-full rounded-[var(--radius-ui)] border border-line bg-canvas lg:h-auto lg:flex-1" />
      </section>
    </main>
  );
}
