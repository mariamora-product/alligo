import { addDriverUpdate, correctCase, markSearching, markUpdateSeen, reviseEta } from '../domain/updates';
import { markAnswersSeen, unseenAnswers } from '../domain/messages';
import { rateCase } from '../domain/rating';
import { applyAction, canEditPhotos } from '../domain/machine';
import { caseNumber, FIRST_LIVE_NUMBER, generateSeed } from '../domain/seed';
import type { Case, CaseAction, CasePatch, PhotoRef, Result, Role, TimelineEvent } from '../domain/types';
import { eventId } from '../domain/machine';
import { PHOTO_VIEW_LABEL } from '../domain/labels';
import { createStore, renewDemo, type Store } from '../lib/store';
import { consume, demoStore } from './demo';

/**
 * The contract the UI depends on. Today it is implemented on top of the
 * browser (LocalCaseRepository); a later `ApiCaseRepository` would implement
 * the same methods with HTTP calls. Methods are async on purpose, so the UI
 * already handles latency and failures as it would with a real API.
 */
export interface CaseRepository {
  list(): Case[];
  get(id: string): Case | undefined;
  subscribe(fn: () => void): () => void;
  /** Idempotent: calling twice with the same draft.idempotencyKey returns the same case. */
  submit(draft: Case): Promise<Case>;
  apply(id: string, action: CaseAction, role: Role): Promise<Result<Case>>;
  addPhoto(id: string, photo: PhotoRef, role: Role): Promise<Result<Case>>;
  removePhoto(id: string, photoId: string, role: Role): Promise<Result<Case>>;
  addUpdate(id: string, text: string, photoId?: string): Promise<Result<Case>>;
  markUpdateSeen(id: string, updateId: string, resolution?: string): Promise<Result<Case>>;
  /** The agent opened the case: the driver's answers are read. */
  markAnswersSeen(id: string): Promise<Result<Case>>;
  /** Manager corrections; when made because of a notice, that notice is marked as seen with what changed. */
  correct(id: string, patch: CasePatch, updateId?: string): Promise<Result<Case>>;
  rate(id: string, score: number, comment?: string): Promise<Result<Case>>;
  reviseEta(id: string, minutes: number): Promise<Result<Case>>;
  markSearching(id: string, note: string): Promise<Result<Case>>;
  /** Presentation only («Scenarios»): store a case built elsewhere, e.g. with past timestamps. */
  importCase(c: Case): void;
  reset(): void;
}

export class SubmitError extends Error {
  constructor(message = 'We couldn’t send the request.') {
    super(message);
    this.name = 'SubmitError';
  }
}

interface CasesState {
  cases: Case[];
  nextNumber: number;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function fresh(now = Date.now()): CasesState {
  return { cases: generateSeed(now), nextNumber: FIRST_LIVE_NUMBER };
}

export class LocalCaseRepository implements CaseRepository {
  readonly store: Store<CasesState>;

  constructor(opts: { persist?: boolean; now?: () => number } = {}) {
    const init = () => fresh(opts.now?.() ?? Date.now());
    this.store = createStore<CasesState>(init, opts.persist === false ? undefined : { key: 'alligo-cases', version: 11, pick: (s) => s });
  }

  private latency() {
    return sleep(demoStore.get().latencyMs);
  }

  list() {
    return this.store.get().cases;
  }

  get(id: string) {
    return this.store.get().cases.find((c) => c.id === id);
  }

  subscribe(fn: () => void) {
    return this.store.subscribe(fn);
  }

  private write(next: Case) {
    this.store.set((s) => ({ cases: s.cases.map((c) => (c.id === next.id ? next : c)) }));
  }

  async submit(draft: Case): Promise<Case> {
    await this.latency();
    if (demoStore.get().offline) throw new SubmitError('No connection.');
    if (consume('failNextSubmit')) throw new SubmitError();
    // Read the latest state *after* the wait: another tab, or a previous
    // attempt, may already have stored this submission.
    const existing = this.store.get().cases.find((c) => c.idempotencyKey === draft.idempotencyKey);
    if (existing) return existing;
    const { nextNumber } = this.store.get();
    const r = applyAction({ ...draft, id: caseNumber(nextNumber) }, { type: 'submit' }, 'conductor');
    if (!r.ok) throw new SubmitError(r.error);
    this.store.set((s) => ({ cases: [r.value, ...s.cases], nextNumber: s.nextNumber + 1 }));
    return r.value;
  }

  async apply(id: string, action: CaseAction, role: Role): Promise<Result<Case>> {
    await this.latency();
    const current = this.get(id); // validated against the latest state, not the one the button saw
    if (!current) return { ok: false, error: 'We can’t find that case.' };
    const r = applyAction(current, action, role);
    if (r.ok) this.write(r.value);
    return r;
  }

  async addPhoto(id: string, photo: PhotoRef, role: Role): Promise<Result<Case>> {
    await this.latency();
    const c = this.get(id);
    if (!c) return { ok: false, error: 'We can’t find that case.' };
    if (!canEditPhotos(c)) return { ok: false, error: 'The case is closed.' };
    const at = new Date().toISOString();
    const ev: TimelineEvent = { id: eventId(at), at, role, kind: 'photo_added', text: `Photo added: ${PHOTO_VIEW_LABEL[photo.view]}` };
    // Status is untouched: photos never move the case forward or back.
    const next = { ...c, photos: [...c.photos.filter((p) => p.id !== photo.id), photo], timeline: [...c.timeline, ev], updatedAt: at };
    this.write(next);
    return { ok: true, value: next };
  }

  async removePhoto(id: string, photoId: string, role: Role): Promise<Result<Case>> {
    await this.latency();
    const c = this.get(id);
    if (!c) return { ok: false, error: 'We can’t find that case.' };
    const photo = c.photos.find((p) => p.id === photoId);
    if (!photo) return { ok: true, value: c };
    const at = new Date().toISOString();
    const ev: TimelineEvent = { id: eventId(at), at, role, kind: 'photo_removed', text: `Photo removed: ${PHOTO_VIEW_LABEL[photo.view]}` };
    const next = { ...c, photos: c.photos.filter((p) => p.id !== photoId), timeline: [...c.timeline, ev], updatedAt: at };
    this.write(next);
    return { ok: true, value: next };
  }

  async addUpdate(id: string, text: string, photoId?: string): Promise<Result<Case>> {
    await this.latency();
    const c = this.get(id);
    if (!c) return { ok: false, error: 'We can’t find that case.' };
    const r = addDriverUpdate(c, text, new Date(), photoId);
    if (r.ok) this.write(r.value);
    return r;
  }

  async markAnswersSeen(id: string): Promise<Result<Case>> {
    const c = this.get(id);
    if (!c) return { ok: false, error: 'We can’t find that case.' };
    if (!unseenAnswers(c).length) return { ok: true, value: c };
    const next = markAnswersSeen(c);
    this.write(next);
    return { ok: true, value: next };
  }

  async markUpdateSeen(id: string, updateId: string, resolution?: string): Promise<Result<Case>> {
    const c = this.get(id);
    if (!c) return { ok: false, error: 'We can’t find that case.' };
    const r = markUpdateSeen(c, updateId, new Date(), resolution);
    if (r.ok) this.write(r.value);
    return r;
  }

  async correct(id: string, patch: CasePatch, updateId?: string): Promise<Result<Case>> {
    await this.latency();
    const c = this.get(id);
    if (!c) return { ok: false, error: 'We can’t find that case.' };
    const r = correctCase(c, patch);
    if (!r.ok) return r;
    let next = r.value.case;
    if (updateId) {
      const seen = markUpdateSeen(next, updateId, new Date(), r.value.summary);
      if (seen.ok) next = seen.value;
    }
    this.write(next);
    return { ok: true, value: next };
  }

  async rate(id: string, score: number, comment?: string): Promise<Result<Case>> {
    await this.latency();
    const c = this.get(id);
    if (!c) return { ok: false, error: 'We can’t find that case.' };
    const r = rateCase(c, score, comment);
    if (r.ok) this.write(r.value);
    return r;
  }

  private async op(id: string, fn: (c: Case) => Result<Case>): Promise<Result<Case>> {
    await this.latency();
    const c = this.get(id);
    if (!c) return { ok: false, error: 'We can’t find that case.' };
    const r = fn(c);
    if (r.ok) this.write(r.value);
    return r;
  }

  reviseEta(id: string, minutes: number) { return this.op(id, (c) => reviseEta(c, minutes)); }
  markSearching(id: string, note: string) { return this.op(id, (c) => markSearching(c, note)); }

  importCase(c: Case) {
    this.write(c);
  }

  reset() {
    renewDemo();
    this.store.replace(fresh());
  }
}
