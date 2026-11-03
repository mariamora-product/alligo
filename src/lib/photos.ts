/**
 * Photo storage for the prototype.
 *
 * Case records keep only references (`PhotoRef`). The image bytes live in
 * IndexedDB, keyed by the reference id, because localStorage is too small for
 * images. IndexedDB is shared by every tab of the same origin, so a photo the
 * driver adds is visible in the manager console in another tab.
 *
 * Before storing, images are downscaled to a compact JPEG (≈100–250 KB).
 * See DATA_SOURCES.md → «Fotos» for what survives a reload.
 */
const DB = 'alligo-photos';
const STORE = 'photos';

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('IndexedDB no disponible'));
  });
}

async function tx<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest): Promise<T> {
  const db = await open();
  return new Promise<T>((resolve, reject) => {
    const t = db.transaction(STORE, mode);
    const req = fn(t.objectStore(STORE));
    req.onsuccess = () => resolve(req.result as T);
    req.onerror = () => reject(req.error);
    t.oncomplete = () => db.close();
  });
}

export const putPhotoBlob = (id: string, blob: Blob) => tx<IDBValidKey>('readwrite', (s) => s.put(blob, id));
export const getPhotoBlob = (id: string) => tx<Blob | undefined>('readonly', (s) => s.get(id));
export const deletePhotoBlob = (id: string) => tx<undefined>('readwrite', (s) => s.delete(id));
export const clearPhotoBlobs = () => tx<undefined>('readwrite', (s) => s.clear());

const urlCache = new Map<string, string>();

/** Object URL for a stored photo, or undefined if the blob is missing (e.g. storage was cleared). */
export async function photoUrl(id: string): Promise<string | undefined> {
  const hit = urlCache.get(id);
  if (hit) return hit;
  const blob = await getPhotoBlob(id).catch(() => undefined);
  if (!blob) return undefined;
  const url = URL.createObjectURL(blob);
  urlCache.set(id, url);
  return url;
}

export function forgetPhotoUrl(id: string) {
  const url = urlCache.get(id);
  if (url) URL.revokeObjectURL(url);
  urlCache.delete(id);
}

/** Downscale an image file to a JPEG blob. Rejects non-images with a readable message. */
export async function downscaleImage(file: File, maxSide = 1280, quality = 0.75): Promise<Blob> {
  if (!file.type.startsWith('image/')) throw new Error('El archivo no es una imagen.');
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = () => reject(new Error('No hemos podido leer la imagen.'));
      i.src = url;
    });
    const scale = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(img.naturalWidth * scale);
    canvas.height = Math.round(img.naturalHeight * scale);
    canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height);
    return await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('No hemos podido procesar la imagen.'))), 'image/jpeg', quality),
    );
  } finally {
    URL.revokeObjectURL(url);
  }
}
