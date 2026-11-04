import { useEffect, useRef, useState } from 'react';
import clsx from 'clsx';
import { navigate } from '../lib/router';
import { resetDemo } from '../state/reset';
import { demoStore, useDemo } from '../state/demo';
import { driverWithdraws, incidentInProgress, incomingRequest, noProviderAvailable, requestWithoutPhotos, towRunningLate, urgentNotice } from '../state/scenarios';
import { IconChevronRight, IconColumns, IconFlask, IconHome, IconReset, IconX } from '../ui/icons';
import { Button, Spinner } from '../ui/primitives';
import { toast } from '../ui/toast';

export type Surface = 'console' | 'driver' | 'split';

/** Open a driver screen: in the split view's phone pane, in this tab (driver app), or in a new tab (console). */
export function openDriver(surface: Surface, path: string, goFrame?: (p: string) => void) {
  if (surface === 'split' && goFrame) return goFrame(path);
  if (surface === 'driver') return navigate(path);
  const url = `./conductor.html#${path}`;
  const w = window.open(url, '_blank');
  if (!w) window.location.href = url;
}

/**
 * Presentation tools («Escenarios»), kept out of both products: a discreet
 * dashed button, its own panel, never next to product actions. Same idea as
 * SRC's «Test events».
 */
export function DemoControls({ surface, tone = 'dark', goFrame }: { surface: Surface; tone?: 'dark' | 'light'; goFrame?: (p: string) => void }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const failSubmit = useDemo((s) => s.failNextSubmit);
  const failPhoto = useDemo((s) => s.failNextPhoto);
  const offline = useDemo((s) => s.offline);
  const policyExpired = useDemo((s) => s.policyExpired);
  const panel = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    panel.current?.querySelector<HTMLElement>('input,button')?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { setOpen(false); trigger.current?.focus(); } };
    const onDown = (e: PointerEvent) => {
      if (!panel.current?.contains(e.target as Node) && !trigger.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onDown);
    return () => { document.removeEventListener('keydown', onKey); document.removeEventListener('pointerdown', onDown); };
  }, [open]);

  const armed = surface !== 'console' && (failSubmit || failPhoto || offline);
  const close = () => setOpen(false);
  /** Open the case where it makes sense for this surface: the console stays in the console. */
  const show = (id: string) => (surface === 'console' ? navigate(`/gestor/${id}`) : openDriver(surface, `/conductor/expediente/${id}`, goFrame));
  const run = async (key: string, fn: () => Promise<void>) => {
    setBusy(key);
    try { await fn(); } finally { setBusy(null); }
  };

  return (
    <div className="relative">
      <button ref={trigger} aria-expanded={open} aria-controls="scenarios-panel" onClick={() => setOpen(!open)}
        aria-label={armed ? 'Escenarios (fallo preparado)' : 'Escenarios'}
        className={clsx(
          'inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-[var(--radius-ui)] border border-dashed px-2.5 text-[14px] font-medium',
          tone === 'dark' ? 'border-white/50 text-white hover:bg-white/10' : 'border-line-strong text-ink-2 hover:bg-soft',
        )}>
        <IconFlask size={18} />
        <span className={clsx(tone === 'light' && 'sr-only', 'max-md:sr-only')}>Escenarios</span>
        {armed && <span aria-hidden="true" className={clsx('size-2 rounded-full', tone === 'dark' ? 'bg-white' : 'bg-coral')} />}
      </button>
      {open && (
        <div id="scenarios-panel" ref={panel} role="group" aria-label="Escenarios"
          className="anim-in z-50 overflow-y-auto max-sm:fixed max-sm:inset-x-3 max-sm:top-[68px] max-sm:max-h-[calc(100dvh-80px)] sm:absolute sm:right-0 sm:top-13 sm:max-h-[calc(100dvh-80px)] sm:w-[380px] rounded-[var(--radius-ui)] border border-dashed border-ink-2 bg-canvas p-4 text-left text-ink shadow-[0_12px_32px_-12px_rgb(34_41_79/0.35)]">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-[17px] font-semibold">Escenarios</p>
              <p className="text-[13px] text-ink-2">Atajos para probar situaciones concretas sin recorrer todo el flujo.</p>
            </div>
            <button aria-label="Cerrar escenarios" onClick={close} className="-mr-2 -mt-2 flex size-11 shrink-0 items-center justify-center rounded-[var(--radius-ui)] hover:bg-soft">
              <IconX size={18} />
            </button>
          </div>

          <Section title="Casos">
            {surface !== 'driver' && (
              <ActionRow title="Llega una solicitud nueva" hint="Entra en la bandeja como si la enviara un conductor."
                busy={busy === 'incoming'} onClick={() => run('incoming', async () => { await incomingRequest(); close(); })} />
            )}
            {surface === 'console' ? (
              <ActionRow title="Incidencia en curso" hint="Le has pedido un dato a María y esperas su respuesta."
                busy={busy === 'progress'} onClick={() => run('progress', async () => {
                  const c = await incidentInProgress();
                  close();
                  navigate(`/gestor/${c.id}`);
                })} />
            ) : (
              <ActionRow title="Incidencia en curso" hint="María ya ha enviado y el gestor le pide un dato."
                busy={busy === 'progress'} onClick={() => run('progress', async () => {
                  const c = await incidentInProgress();
                  close();
                  toast(`${c.id}: el gestor espera la respuesta de María`, 'info');
                  openDriver(surface, `/conductor/expediente/${c.id}`, goFrame);
                })} />
            )}
            <ActionRow title="Aviso urgente de la conductora" hint="La grúa va de camino y María avisa de que se ha movido."
              busy={busy === 'notice'} onClick={() => run('notice', async () => {
                const c = await urgentNotice();
                close();
                if (surface === 'console') navigate(`/gestor/${c.id}`);
                else openDriver(surface, `/conductor/expediente/${c.id}`, goFrame);
              })} />
            <ActionRow title="La grúa se retrasa" hint="Debía llegar hace 6 min y no ha llegado."
              busy={busy === 'late'} onClick={() => run('late', async () => { const c = await towRunningLate(); close(); show(c.id); })} />
            <ActionRow title="Sin grúa disponible" hint="Ningún proveedor puede ir ahora: seguimos buscando."
              busy={busy === 'none'} onClick={() => run('none', async () => { const c = await noProviderAvailable(); close(); show(c.id); })} />
            {surface !== 'driver' && (
              <ActionRow title="La conductora ya no necesita ayuda" hint="Cancela con la grúa ya asignada."
                busy={busy === 'withdraw'} onClick={() => run('withdraw', async () => { const c = await driverWithdraws(); close(); show(c.id); })} />
            )}
            {surface !== 'console' && (
              <ActionRow title="Solicitud sin fotos" hint="Rellenada y lista para enviar." onClick={() => {
                requestWithoutPhotos();
                close();
                openDriver(surface, '/conductor/solicitud/revisar', goFrame);
              }} />
            )}
          </Section>

          {/* These errors happen on the driver's phone: the console never shows them, so it never jumps out of it. */}
          {surface !== 'console' && <Section title="Provocar errores">
            <SwitchRow checked={failSubmit} onChange={(v) => demoStore.set({ failNextSubmit: v })}
              title="Fallar el próximo envío" hint="Falla una vez. Al reintentar no se duplica." />
            <SwitchRow checked={failPhoto} onChange={(v) => demoStore.set({ failNextPhoto: v })}
              title="Fallar la próxima foto" hint="No se guarda y el estado no cambia." />
            <SwitchRow checked={offline} onChange={(v) => demoStore.set({ offline: v })}
              title="Sin cobertura" hint="El móvil se queda sin datos. Al desactivarlo vuelve la señal." />
            <SwitchRow checked={policyExpired} onChange={(v) => demoStore.set({ policyExpired: v })}
              title="Póliza vencida" hint="María puede pedir ayuda igualmente; el gestor ve el aviso al asignar." />
          </Section>}

          <div className="mt-4 flex flex-col">
            {surface !== 'split' && (
              <a href="./index.html#/dividida" className="hidden min-h-11 items-center gap-3 rounded-[var(--radius-ui)] px-2 text-[15px] font-medium hover:bg-soft lg:flex">
                <IconColumns size={18} className="shrink-0" /> Ver conductora y gestor a la vez
              </a>
            )}
            <a href="./index.html#/" className="flex min-h-11 items-center gap-3 rounded-[var(--radius-ui)] px-2 text-[15px] font-medium hover:bg-soft">
              <IconHome size={18} className="shrink-0" /> Volver a elegir conductora o gestor
            </a>
            {confirmReset ? (
              <div className="mt-1 rounded-[var(--radius-ui)] bg-soft p-3">
                <p className="text-[14px]">¿Borrar los cambios y volver a los datos iniciales?</p>
                <div className="mt-2 flex gap-2">
                  <Button variant="dark" onClick={async () => {
                    await resetDemo();
                    setConfirmReset(false);
                    close();
                    toast('Datos reiniciados', 'info');
                    if (surface === 'driver') navigate('/conductor/comprobacion');
                  }}>Reiniciar</Button>
                  <Button variant="secondary" onClick={() => setConfirmReset(false)}>Cancelar</Button>
                </div>
              </div>
            ) : (
              <button onClick={() => setConfirmReset(true)} className="flex min-h-11 items-center gap-3 rounded-[var(--radius-ui)] px-2 text-left text-[15px] font-medium hover:bg-soft">
                <IconReset size={18} className="shrink-0" /> Reiniciar datos
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

/** A titled group of rows on a white surface, separated only by hairlines inside the group. */
function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-4">
      <h3 className="mb-1.5 px-1 font-sans text-[12px] font-semibold uppercase tracking-wide text-ink-2">{title}</h3>
      <ul className="divide-y divide-line overflow-hidden rounded-[var(--radius-ui)] border border-line bg-surface">{children}</ul>
    </section>
  );
}

function ActionRow({ title, hint, onClick, busy }: { title: string; hint: string; onClick: () => void; busy?: boolean }) {
  return (
    <li>
      <button onClick={onClick} disabled={busy} aria-busy={busy || undefined}
        className="flex min-h-14 w-full items-center gap-3 px-3 py-2.5 text-left hover:bg-soft disabled:opacity-70">
        <span className="min-w-0 flex-1">
          <span className="block text-[15px] font-medium leading-5">{title}</span>
          <span className="block text-[13px] leading-[18px] text-ink-2">{hint}</span>
        </span>
        {busy ? <Spinner /> : <IconChevronRight size={18} className="shrink-0 text-ink-2" />}
      </button>
    </li>
  );
}

function SwitchRow({ checked, onChange, title, hint }: { checked: boolean; onChange: (v: boolean) => void; title: string; hint: string }) {
  return (
    <li>
      <label className="flex min-h-14 cursor-pointer items-center gap-3 px-3 py-2.5 hover:bg-soft has-[:focus-visible]:outline-2 has-[:focus-visible]:-outline-offset-2 has-[:focus-visible]:outline-indigo">
        <span className="min-w-0 flex-1">
          <span className="block text-[15px] font-medium leading-5">{title}</span>
          <span className="block text-[13px] leading-[18px] text-ink-2">{hint}</span>
        </span>
        <input type="checkbox" role="switch" checked={checked} onChange={(e) => onChange(e.target.checked)} className="peer sr-only" />
        <span aria-hidden="true" className={clsx('relative h-7 w-12 shrink-0 rounded-full transition-colors', checked ? 'bg-indigo' : 'bg-line-strong')}>
          <span className={clsx('absolute top-0.5 size-6 rounded-full bg-white shadow-[0_1px_2px_rgb(34_41_79/0.3)] transition-[left]', checked ? 'left-[22px]' : 'left-0.5')} />
        </span>
      </label>
    </li>
  );
}
