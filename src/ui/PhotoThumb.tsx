import { useEffect, useState } from 'react';
import clsx from 'clsx';
import type { PhotoRef } from '../domain/types';
import { PHOTO_VIEW_LABEL } from '../domain/labels';
import { photoUrl } from '../lib/photos';
import { IconCamera } from './icons';

/**
 * Renders a photo from its reference: seeded photos have a static URL,
 * uploaded ones are read from IndexedDB. If the blob is missing (storage
 * cleared, other browser) it says so instead of showing a broken image.
 */
export function PhotoThumb({ photo, className, alt }: { photo: PhotoRef; className?: string; alt?: string }) {
  const [url, setUrl] = useState<string | undefined>(photo.src ? `./${photo.src}` : undefined);
  const [missing, setMissing] = useState(false);
  useEffect(() => {
    if (photo.src) return;
    let alive = true;
    photoUrl(photo.id).then((u) => {
      if (!alive) return;
      if (u) setUrl(u);
      else setMissing(true);
    });
    return () => { alive = false; };
  }, [photo.id, photo.src]);

  const label = alt ?? PHOTO_VIEW_LABEL[photo.view];
  if (missing) {
    return (
      <div className={clsx('flex flex-col items-center justify-center gap-1 bg-soft p-2 text-center text-[12px] text-ink-2', className)}>
        <IconCamera size={18} />
        <span>Imagen no disponible en este navegador</span>
      </div>
    );
  }
  return url ? (
    <img src={url} alt={label} className={clsx('object-cover', className)} />
  ) : (
    <div className={clsx('bg-soft', className)} aria-label={`Cargando ${label}`} />
  );
}
