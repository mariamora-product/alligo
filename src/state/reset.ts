import { repo } from './cases';
import { demoStore } from './demo';
import { resetDriver } from './driver';

/** Restore the initial demo: fresh seed cases, empty driver draft, no photos, no armed failures. */
export async function resetDemo() {
  repo.reset();
  demoStore.set({ failNextSubmit: false, failNextPhoto: false, offline: false, policyExpired: false });
  await resetDriver();
}
