import { useEffect, useRef, useState } from 'react';
import clsx from 'clsx';
import { resetDemo } from '../state/reset';
import { demoStore, useDemo } from '../state/demo';
import { driverActions, driverStore } from '../state/driver';
import { IconCamera, IconFlask, IconReset, IconSend, IconX } from '../ui/icons';
import { Button } from '../ui/primitives';
import { toast } from '../ui/toast';

/**
 * Presentation controls. Visually separate from the product (dashed outline,
 * flask icon, own panel) and never placed next to product actions.
 * `goDriver` lets the split view steer the driver iframe.
 */
export function DemoControls({ goDriver, onReset }: { goDriver: (path: string) => void; onReset?: () => void }) {
  const [open, setOpen] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const failSubmit = useDemo((s) => s.failNextSubmit);
  const failPhoto = useDemo((s) => s.failNextPhoto);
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

  return (
    <div className="relative">
      <button ref={trigger} aria-expanded={open} aria-controls="demo-panel" onClick={() => setOpen(!open)}
        className="inline-flex min-h-11 items-center gap-2 rounded-[var(--radius-ui)] border border-dashed border-white/60 px-3 text-[14px] font-medium text-white hover:bg-white/10">
        <IconFlask size={18} /> Controles de demo
        {armed && <span className="rounded-[4px] bg-white px-1.5 text-[12px] font-semibold text-indigo">Fallo preparado</span>}
      </button>
      {open && (
        <div id="demo-panel" ref={panel} role="group" aria-label="Controles de demo"
          className="anim-in absolute right-0 top-13 z-50 w-[min(360px,calc(100vw-24px))] rounded-[var(--radius-ui)] border border-dashed border-ink-2 bg-surface p-4 text-ink shadow-[0_12px_32px_-12px_rgb(34_41_79/0.35)]">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="font-semibold">Controles de demo</p>
              <p className="text-[13px] text-ink-2">Herramientas de presentación. No forman parte del producto.</p>
            </div>
            <button aria-label="Cerrar controles de demo" onClick={() => setOpen(false)} className="-m-2 flex size-11 items-center justify-center hover:bg-soft">
              <IconX size={18} />
            </button>
          </div>

          <fieldset className="mt-3 border-t border-line pt-3">
            <legend className="sr-only">Provocar errores</legend>
            <Toggle checked={failSubmit} onChange={(v) => demoStore.set({ failNextSubmit: v })}
              icon={<IconSend size={18} />} label="Fallar el próximo envío"
              hint="El siguiente «Enviar solicitud» fallará una vez. Al reintentar se envía sin duplicados." />
            <Toggle checked={failPhoto} onChange={(v) => demoStore.set({ failNextPhoto: v })}
              icon={<IconCamera size={18} />} label="Fallar la próxima foto"
              hint="La siguiente foto no se guardará. El estado de la solicitud no cambia." />
          </fieldset>

          <div className="mt-3 flex flex-col gap-2 border-t border-line pt-3">
            <Button variant="secondary" block onClick={() => { driverActions.loadExample(); setOpen(false); goDriver('/conductor/solicitud/fotos'); toast('Caso de ejemplo cargado en la vista de la conductora', 'info'); }}>
              Cargar caso de ejemplo
            </Button>
            <Button variant="secondary" block onClick={() => {
              driverActions.loadExample();
              driverStore.set((s) => ({ draft: { ...s.draft, photos: [] } }));
              setOpen(false); goDriver('/conductor/solicitud/revisar'); toast('Caso sin fotos listo para enviar', 'info');
            }}>
              Iniciar caso sin fotos
            </Button>
          </div>

          <div className="mt-3 border-t border-line pt-3">
            {confirmReset ? (
              <div className="flex flex-wrap items-center gap-2">
                <span className="flex-1 text-[14px]">¿Borrar los cambios y volver a los datos iniciales?</span>
                <Button variant="secondary" onClick={() => setConfirmReset(false)}>Cancelar</Button>
                <Button variant="dark" onClick={async () => { await resetDemo(); setConfirmReset(false); setOpen(false); onReset?.(); toast('Demo reiniciada', 'info'); }}>
                  Reiniciar
                </Button>
              </div>
            ) : (
              <Button variant="ghost" icon={<IconReset size={18} />} onClick={() => setConfirmReset(true)}>Reiniciar demo</Button>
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
