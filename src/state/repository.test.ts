import { beforeEach, describe, expect, it } from 'vitest';
import { EXAMPLE_DRAFT, newDraft } from '../domain/seed';
import { demoStore } from './demo';
import { LocalCaseRepository, SubmitError } from './repository';

const draft = (key = 'k-1') => newDraft('BORRADOR', key, new Date(), { location: EXAMPLE_DRAFT.location, incident: EXAMPLE_DRAFT.incident });

describe('LocalCaseRepository', () => {
  let repo: LocalCaseRepository;
  beforeEach(() => {
    demoStore.set({ latencyMs: 0, failNextSubmit: false, failNextPhoto: false });
    repo = new LocalCaseRepository({ persist: false });
  });

  it('a failed submission keeps nothing and a retry creates exactly one case', async () => {
    const before = repo.list().length;
    demoStore.set({ failNextSubmit: true });
    await expect(repo.submit(draft())).rejects.toBeInstanceOf(SubmitError);
    expect(repo.list()).toHaveLength(before);
    const c = await repo.submit(draft());
    expect(c.status).toBe('submitted');
    expect(repo.list()).toHaveLength(before + 1);
  });

  it('submitting the same draft twice (double tap or retry) returns the same case', async () => {
    const [a, b] = await Promise.all([repo.submit(draft()), repo.submit(draft())]);
    const again = await repo.submit(draft());
    expect(a.id).toBe(b.id);
    expect(again.id).toBe(a.id);
    expect(repo.list().filter((c) => c.idempotencyKey === 'k-1')).toHaveLength(1);
  });

  it('two concurrent assignments: only the first wins', async () => {
    const c = await repo.submit(draft());
    await repo.apply(c.id, { type: 'start_review' }, 'gestor');
    const assign = { type: 'assign' as const, providerId: 'PR-1', providerName: 'North Madrid Towing', etaMinutes: 20 };
    const [r1, r2] = await Promise.all([repo.apply(c.id, assign, 'gestor'), repo.apply(c.id, assign, 'gestor')]);
    expect([r1.ok, r2.ok].filter(Boolean)).toHaveLength(1);
    expect(repo.get(c.id)!.timeline.filter((e) => e.kind === 'assigned')).toHaveLength(1);
  });

  it('adding a photo never changes the status', async () => {
    const c = await repo.submit(draft());
    await repo.apply(c.id, { type: 'start_review' }, 'gestor');
    const r = await repo.addPhoto(c.id, { id: 'PH-1', view: 'frontal', addedAt: new Date().toISOString(), addedBy: 'conductor' }, 'conductor');
    expect(r.ok && r.value.status).toBe('reviewing');
    expect(repo.get(c.id)!.photos).toHaveLength(1);
  });

  it('the console never receives drafts', async () => {
    expect(repo.list().some((c) => c.status === 'draft')).toBe(false);
    await repo.submit(draft());
    expect(repo.list().some((c) => c.status === 'draft')).toBe(false);
  });
});
