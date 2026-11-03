import { useRef, useState } from 'react';
import { PHOTO_VIEW_LABEL, SUGGESTED_VIEWS } from '../../domain/labels';
import type { PhotoRef, PhotoView } from '../../domain/types';
import { track } from '../../lib/analytics';
import { navigate } from '../../lib/router';
import { driverActions, useDriver } from '../../state/driver';
import { IconCamera, IconPlus, IconReplace, IconTrash } from '../../ui/icons';
import { Button, Notice, Spinner } from '../../ui/primitives';
import { PhotoThumb } from '../../ui/PhotoThumb';
import { ActionBar, PageHeading, Stepper } from './layout';

/**
 * Hidden file input driven by a real button. No `capture` attribute: phones then
 * offer their own menu (photo library, take photo, files), so the driver can use
 * a photo she already took instead of being forced to the camera.
 */
export function usePicker(onFile: (f: File) => void) {
  const ref = useRef<HTMLInputElement>(null);
  const input = (
    <input ref={ref} type="file" accept="image/*" className="sr-only" tabIndex={-1} aria-hidden="true"
      onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) onFile(f); }} />
  );
  return { input, open: () => ref.current?.click() };
}

function Slot({ view, photo }: { view: PhotoView; photo?: PhotoRef }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const label = PHOTO_VIEW_LABEL[view];
  const picker = usePicker(async (file) => {
    setBusy(true);
    setError(undefined);
    try {
      await driverActions.addDraftPhoto(file, view, photo?.id);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se ha podido guardar la foto.');
    } finally {
      setBusy(false);
    }
  });

  return (
    <li className="rounded-[var(--radius-ui)] border border-line bg-surface p-3">
      {picker.input}
      <div className="flex items-center gap-3">
        {photo ? (
          <PhotoThumb photo={photo} className="size-20 shrink-0 rounded-[6px]" alt={`Foto: ${label}`} />
        ) : (
          <div className="flex size-20 shrink-0 items-center justify-center rounded-[6px] border border-dashed border-line-strong bg-soft text-ink-2">
            <IconCamera />
          </div>
        )}
        <div className="min-w-0 flex-1">
          <p className="font-semibold">{label}</p>
          {busy ? (
            <p className="mt-1 text-[14px] text-ink-2"><Spinner label="Guardando foto…" /></p>
          ) : photo ? (
            <div className="mt-1 flex flex-wrap gap-1">
              <Button variant="ghost" className="-ml-2 px-2" icon={<IconReplace size={18} />} onClick={picker.open} aria-label={`Sustituir foto: ${label}`}>Sustituir</Button>
              <Button variant="ghost" className="px-2" icon={<IconTrash size={18} />} onClick={() => driverActions.removeDraftPhoto(photo.id)} aria-label={`Eliminar foto: ${label}`}>Eliminar</Button>
            </div>
          ) : (
            <Button variant="secondary" className="mt-1" icon={<IconPlus size={18} />} onClick={picker.open} aria-label={`Añadir foto: ${label}`}>Añadir foto</Button>
          )}
        </div>
      </div>
      {error && (
        <Notice tone="error" className="mt-3" action={<Button variant="secondary" onClick={picker.open}>Intentarlo de nuevo</Button>}>
          {error}
        </Notice>
      )}
    </li>
  );
}

export function PhotosStep() {
  const photos = useDriver((s) => s.draft.photos);
  const extra = photos.filter((p) => p.view === 'otra');

  const next = () => {
    if (photos.length === 0) track('photos_skipped');
    track('step_completed', { step: 'fotos', photos: photos.length });
    navigate('/conductor/solicitud/revisar');
  };

  return (
    <div className="flex flex-1 flex-col">
      <Stepper current="fotos" />
      <PageHeading>Fotos del vehículo</PageHeading>
      <Notice tone="neutral" className="mb-5">
        Haz fotos solo si es seguro. No te acerques al tráfico para hacerlas: puedes pedir ayuda sin fotos y añadirlas más tarde.
      </Notice>
      <p className="mb-3 text-[15px] text-ink-2">Con estas dos fotos el gestor entiende qué ha pasado. Ninguna es obligatoria.</p>
      <p className="-mt-1 mb-3 text-[13px] text-ink-2">Las fotos solo las ve el equipo de Mutua Solana que gestiona tu asistencia.</p>
      <ul className="flex flex-col gap-2">
        {SUGGESTED_VIEWS.map((v) => <Slot key={v} view={v} photo={photos.find((p) => p.view === v)} />)}
        {extra.map((p) => <Slot key={p.id} view="otra" photo={p} />)}
        {extra.length < 4 && <Slot key={`new-${extra.length}`} view="otra" />}
      </ul>

      <ActionBar>
        {photos.length > 0 ? (
          <Button variant="primary" size="lg" block onClick={next}>
            Continuar con {photos.length} {photos.length === 1 ? 'foto' : 'fotos'}
          </Button>
        ) : (
          <Button variant="primary" size="lg" block onClick={next}>Añadir más tarde</Button>
        )}
      </ActionBar>
    </div>
  );
}
