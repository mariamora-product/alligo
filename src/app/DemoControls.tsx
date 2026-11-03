import { useEffect, useRef, useState } from 'react';
import clsx from 'clsx';
import { navigate } from '../lib/router';
import { resetDemo } from '../state/reset';
import { demoStore, useDemo } from '../state/demo';
import { incidentInProgress, incomingRequest, requestWithoutPhotos } from '../state/scenarios';
import { IconCamera, IconColumns, IconFlask, IconLocate, IconReset, IconSend, IconX } from '../ui/icons';
import { Button } from '../ui/primitives';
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
  const simLocation = useDemo((s) => s.simulateLocation);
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

  const armed = failSubmit || failPhoto;
  const close = () => setOpen(false);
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
          className="anim-in absolute right-0 top-13 z-50 max-h-[calc(100dvh-80px)] w-[min(360px,calc(100vw-24px))] overflow-y-auto rounded-[var(--radius-ui)] border border-dashed border-ink-2 bg-surface p-4 text-left text-ink shadow-[0_12px_32px_-12px_rgb(34_41_79/0.35)]">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="font-semibold">Escenarios</p>
              <p className="text-[13px] text-ink-2">Para presentar casos concretos. No forman parte de la app.</p>
            </div>
            <button aria-label="Cerrar escenarios" onClick={close} className="-m-2 flex size-11 shrink-0 items-center justify-center hover:bg-soft">
              <IconX size={18} />
            </button>
          </div>

          <div className="mt-3 flex flex-col gap-2 border-t border-line pt-3">
            {surface !== 'driver' && (
              <Button variant="secondary" block loading={busy === 'incoming'} onClick={() => run('incoming', async () => {
                const c = await incomingRequest();
                close();
                toast(`Nueva solicitud ${c.id} en la bandeja`, 'info');
              })}>
                Llega una solicitud nueva
              </Button>
            )}
            <Button variant="secondary" block loading={busy === 'progress'} onClick={() => run('progress', async () => {
              const c = await incidentInProgress();
              close();
              toast(`${c.id}: el gestor espera la respuesta de María`, 'info');
              openDriver(surface, `/conductor/expediente/${c.id}`, goFrame);
            })}>
              Incidencia en curso (falta un dato)
            </Button>
            <Button variant="secondary" block onClick={() => {
              requestWithoutPhotos();
              close();
              openDriver(surface, '/conductor/solicitud/revisar', goFrame);
            }}>
              Solicitud sin fotos lista para enviar
            </Button>
          </div>

          <fieldset className="mt-3 border-t border-line pt-3">
            <legend className="sr-only">Provocar errores</legend>
            <Toggle checked={failSubmit} onChange={(v) => demoStore.set({ failNextSubmit: v })}
              icon={<IconSend size={18} />} label="Fallar el próximo envío"
              hint="El siguiente envío fallará una vez. Al reintentar se envía sin duplicados." />
            <Toggle checked={failPhoto} onChange={(v) => demoStore.set({ failNextPhoto: v })}
              icon={<IconCamera size={18} />} label="Fallar la próxima foto"
              hint="La siguiente foto no se guardará. El estado de la solicitud no cambia." />
          </fieldset>

          <fieldset className="mt-3 border-t border-line pt-3">
            <legend className="sr-only">Ubicación</legend>
            <Toggle checked={simLocation} onChange={(v) => demoStore.set({ simulateLocation: v })}
              icon={<IconLocate size={18} />} label="Simular ubicación en Antequera"
              hint="«Usar mi ubicación» devuelve un punto de la A-45 o la A-92 en vez del GPS. Útil donde el navegador no da acceso al GPS." />
          </fieldset>

          <div className="mt-3 flex flex-col gap-1 border-t border-line pt-3">
            {surface !== 'split' && (
              <a href="./index.html#/dividida" className="flex min-h-11 items-center gap-2 rounded-[var(--radius-ui)] px-2 font-medium hover:bg-soft">
                <IconColumns size={18} /> Ver conductora y gestor a la vez
              </a>
            )}
            <a href="./index.html#/" className="flex min-h-11 items-center gap-2 rounded-[var(--radius-ui)] px-2 font-medium hover:bg-soft">
              <IconReset size={18} className="rotate-0" /> Volver a la pantalla inicial
            </a>
          </div>

          <div className="mt-3 border-t border-line pt-3">
            {confirmReset ? (
              <div className="flex flex-wrap items-center gap-2">
                <span className="flex-1 text-[14px]">¿Borrar los cambios y volver a los datos iniciales?</span>
                <Button variant="secondary" onClick={() => setConfirmReset(false)}>Cancelar</Button>
                <Button variant="dark" onClick={async () => {
                  await resetDemo();
                  setConfirmReset(false);
                  close();
                  toast('Datos reiniciados', 'info');
                  if (surface === 'driver') navigate('/conductor/comprobacion');
                }}>
                  Reiniciar
                </Button>
              </div>
            ) : (
              <Button variant="ghost" icon={<IconReset size={18} />} onClick={() => setConfirmReset(true)}>Reiniciar datos</Button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function Toggle({ checked, onChange, label, hint, icon }: { checked: boolean; onChange: (v: boolean) => void; label: string; hint: string; icon: React.ReactNode }) {
  return (
    <label className="flex cursor-pointer items-start gap-3 rounded-[var(--radius-ui)] py-2 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-indigo">
      <input type="checkbox" role="switch" checked={checked} onChange={(e) => onChange(e.target.checked)} className="peer sr-only" />
      <span aria-hidden="true" className={clsx('relative mt-0.5 h-6 w-10 shrink-0 rounded-full border-2 transition-colors', checked ? 'border-indigo bg-indigo' : 'border-line-strong bg-soft')}>
        <span className={clsx('absolute top-0.5 size-4 rounded-full transition-[left]', checked ? 'left-[18px] bg-white' : 'left-0.5 bg-ink-2')} />
      </span>
      <span>
        <span className="flex items-center gap-1.5 text-[15px] font-medium">{icon}{label}{checked && <span className="text-[13px] font-semibold"> · activado</span>}</span>
        <span className="block text-[13px] text-ink-2">{hint}</span>
      </span>
    </label>
  );
}
