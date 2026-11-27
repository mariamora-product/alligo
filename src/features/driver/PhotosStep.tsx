import { useRef, useState } from 'react';
import type { PhotoRef } from '../../domain/types';
import { track } from '../../lib/analytics';
import { navigate } from '../../lib/router';
import { driverActions, useDriver } from '../../state/driver';
import { IconCamera, IconPlus, IconX } from '../../ui/icons';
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

export function PhotosStep() {
  const photos = useDriver((s) => s.draft.photos);

  const next = () => {
    if (photos.length === 0) track('photos_skipped');
    track('step_completed', { step: 'photos', photos: photos.length });
    navigate('/driver/request/review');
  };

  return (
    <div className="flex flex-1 flex-col">
      <Stepper current="photos" />
      <PageHeading>Photos of the car</PageHeading>
      <Notice tone="neutral" className="mb-5">
        Only take photos if it’s safe. Don’t go near traffic to take them: you can ask for help without photos and add them later.
      </Notice>
      {/* The usual uploader: one «Add a photo»; each photo appears as a thumbnail with ✕; then «Add more».
          Never empty boxes that read as things she has to fill. */}
      <p className="mb-3 text-[15px] text-ink-2">One photo of the problem is enough, and it’s optional. Only the Solana Mutual team handling your request sees it.</p>
      <PhotoGrid photos={photos} />

      <ActionBar>
        {photos.length > 0 ? (
          <Button variant="primary" size="lg" block onClick={next}>
            Continue with {photos.length} {photos.length === 1 ? 'photo' : 'photos'}
          </Button>
        ) : (
          <Button variant="primary" size="lg" block onClick={next}>Add them later</Button>
        )}
      </ActionBar>
    </div>
  );
}

const MAX_PHOTOS = 5;

function PhotoGrid({ photos }: { photos: PhotoRef[] }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const picker = usePicker(async (file) => {
    setBusy(true); setError(undefined);
    // The first one is the close-up the agent looks at first; the rest are extra.
    try { await driverActions.addDraftPhoto(file, photos.length === 0 ? 'detalle' : 'otra'); }
    catch (e) { setError(e instanceof Error ? e.message : 'We couldn’t save the photo.'); }
    finally { setBusy(false); }
  });
  const first = photos.length === 0;
  return (
    <div>
      {picker.input}
      {first ? (
        <button type="button" onClick={picker.open} disabled={busy}
          className="flex min-h-32 w-full flex-col items-center justify-center gap-2 rounded-[12px] border border-dashed border-line-strong bg-surface text-ink hover:bg-hover active:bg-pressed">
          {busy ? <Spinner label="Saving photo…" /> : <><IconCamera size={28} /><span className="text-[16px] font-semibold">Add a photo</span></>}
        </button>
      ) : (
        <ul className="grid grid-cols-3 gap-2">
          {photos.map((p, i) => (
            <li key={p.id} className="relative">
              <PhotoThumb photo={p} className="aspect-square w-full rounded-[8px] object-cover" alt={`Photo ${i + 1}`} />
              <button type="button" onClick={() => driverActions.removeDraftPhoto(p.id)} aria-label={`Remove photo ${i + 1}`}
                className="absolute right-1 top-1 flex size-7 items-center justify-center rounded-full border-2 border-white bg-ink text-white shadow-sm after:absolute after:-inset-2 after:content-['']">
                <IconX size={14} strokeWidth={2.5} />
              </button>
            </li>
          ))}
          {photos.length < MAX_PHOTOS && (
            <li>
              <button type="button" onClick={picker.open} disabled={busy}
                className="flex aspect-square w-full flex-col items-center justify-center gap-1 rounded-[8px] border border-dashed border-line-strong bg-surface text-[14px] font-semibold text-ink hover:bg-hover active:bg-pressed">
                {busy ? <Spinner label="Saving…" /> : <><IconPlus size={20} />Add more</>}
              </button>
            </li>
          )}
        </ul>
      )}
      {error && <Notice tone="error" className="mt-3" action={<Button variant="secondary" onClick={picker.open}>Try again</Button>}>{error}</Notice>}
    </div>
  );
}
