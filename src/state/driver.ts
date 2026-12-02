import { DEMO_DRIVER } from '../domain/seed';
import { driverPolicy } from './demo';
import { EXAMPLE_DRAFT, newDraft } from '../domain/seed';
import type { Case, PhotoRef, PhotoView } from '../domain/types';
import { track } from '../lib/analytics';
import { createStore, useStore } from '../lib/store';
import { clearPhotoBlobs, deletePhotoBlob, downscaleImage, forgetPhotoUrl, putPhotoBlob } from '../lib/photos';
import { repo } from './cases';
import { consume, demoStore } from './demo';

/**
 * The driver's device state: the draft being written and the cases sent from
 * this device. The draft is local only — it never appears in the console until
 * it is submitted. It is persisted, so going back, switching role or reloading
 * keeps what was typed.
 */
export interface DriverState {
  draft: Case;
  myCaseIds: string[];
  /** True once the driver has passed the safety check for the current draft. */
  safetyChecked: boolean;
  /** Set when she tried to send without coverage: the draft goes out as soon as there is signal. */
  queuedAt?: string;
}

export const uid = () =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;

const blankDraft = () => newDraft('BORRADOR', uid(), new Date());

export const driverStore = createStore<DriverState>(() => ({ draft: blankDraft(), myCaseIds: [], safetyChecked: false }), {
  key: 'alligo-driver',
  version: 5,
  pick: (s) => s,
});

export const useDriver = <U,>(sel: (s: DriverState) => U) => useStore(driverStore, sel);

export class PhotoError extends Error {}

export const driverActions = {
  updateDraft(patch: Partial<Pick<Case, 'location' | 'incident' | 'contact'>>) {
    driverStore.set((s) => ({ draft: { ...s.draft, ...patch, updatedAt: new Date().toISOString() } }));
  },

  /** She tapped «Yes · Call 112». If she then asks for the tow, the case says someone was hurt. */
  markEmergencyCalled() {
    driverStore.set((s) => ({ draft: { ...s.draft, incident: { ...s.draft.incident, emergencyCalled: true } } }));
  },
  passSafetyCheck() {
    driverStore.set({ safetyChecked: true });
    track('request_started');
  },

  loadExample() {
    driverStore.set((s) => ({
      draft: { ...s.draft, location: { ...EXAMPLE_DRAFT.location }, incident: { ...EXAMPLE_DRAFT.incident } },
      safetyChecked: true,
    }));
  },

  /** Store the image, then attach the reference. A failure leaves the draft untouched. */
  async addDraftPhoto(file: File, view: PhotoView, replaceId?: string): Promise<void> {
    const blob = await downscaleImage(file);
    await new Promise((r) => setTimeout(r, Math.min(400, demoStore.get().latencyMs)));
    if (consume('failNextPhoto')) {
      track('photo_upload_failed', { stage: 'draft' });
      throw new PhotoError('We couldn’t save the photo. Your request hasn’t changed; you can try again.');
    }
    const id = `PH-${uid()}`;
    await putPhotoBlob(id, blob);
    const ref: PhotoRef = { id, view, addedAt: new Date().toISOString(), addedBy: 'conductor' };
    driverStore.set((s) => {
      const replaced = s.draft.photos.find((p) => (replaceId ? p.id === replaceId : p.view === view && view !== 'otra'));
      if (replaced) void deletePhotoBlob(replaced.id).then(() => forgetPhotoUrl(replaced.id));
      return { draft: { ...s.draft, photos: [...s.draft.photos.filter((p) => p !== replaced), ref] } };
    });
    track('photo_added', { stage: 'draft', view });
  },

  async removeDraftPhoto(id: string) {
    driverStore.set((s) => ({ draft: { ...s.draft, photos: s.draft.photos.filter((p) => p.id !== id) } }));
    await deletePhotoBlob(id).catch(() => undefined);
    forgetPhotoUrl(id);
  },

  /**
   * Submit the draft. Safe to retry: the idempotency key travels with the
   * draft, so a retry after a failure can never create a second case.
   */
  async submit(): Promise<Case> {
    const { draft } = driverStore.get();
    // The case carries the policy as it is at sending time (e.g. lapsed), so the manager sees it.
    const c = await repo.submit({ ...draft, policy: driverPolicy(DEMO_DRIVER.policy) });
    driverStore.set((s) => ({
      draft: blankDraft(),
      safetyChecked: false,
      queuedAt: undefined,
      myCaseIds: s.myCaseIds.includes(c.id) ? s.myCaseIds : [c.id, ...s.myCaseIds],
    }));
    track('request_submitted', { photos: c.photos.length, type: c.incident.type });
    return c;
  },

  /** No coverage: keep the request on the phone and send it when the signal comes back. */
  queue() {
    driverStore.set({ queuedAt: new Date().toISOString() });
    track('submit_queued');
  },

  async addCasePhoto(caseId: string, file: File, view: PhotoView) {
    const blob = await downscaleImage(file);
    if (consume('failNextPhoto')) {
      track('photo_upload_failed', { stage: 'case' });
      throw new PhotoError('We couldn’t upload the photo. Your request hasn’t changed; you can try again.');
    }
    const id = `PH-${uid()}`;
    await putPhotoBlob(id, blob);
    const r = await repo.addPhoto(caseId, { id, view, addedAt: new Date().toISOString(), addedBy: 'conductor' }, 'conductor');
    if (!r.ok) {
      await deletePhotoBlob(id).catch(() => undefined);
      throw new PhotoError(r.error);
    }
    track('photo_added', { stage: 'case', view });
  },
};

export async function resetDriver() {
  driverStore.replace({ draft: blankDraft(), myCaseIds: [], safetyChecked: false });
  await clearPhotoBlobs().catch(() => undefined);
}
