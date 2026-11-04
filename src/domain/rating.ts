import { eventId, MAX_MESSAGE } from './machine';
import type { Case, Result } from './types';

export const RATING_LABEL = { 1: 'Very poor', 2: 'Poor', 3: 'OK', 4: 'Good', 5: 'Very good' } as const;

/** One rating per case, only once the service is completed. */
export function rateCase(c: Case, score: number, comment = '', now = new Date()): Result<Case> {
  if (c.status !== 'completed') return { ok: false, error: 'You can rate the service once it’s over.' };
  if (c.rating) return { ok: false, error: 'You’ve already rated this service.' };
  if (![1, 2, 3, 4, 5].includes(score)) return { ok: false, error: 'Choose a rating.' };
  const text = comment.trim();
  if (text.length > MAX_MESSAGE) return { ok: false, error: `Use ${MAX_MESSAGE} characters at most.` };
  const at = now.toISOString();
  const s = score as 1 | 2 | 3 | 4 | 5;
  return {
    ok: true,
    value: {
      ...c, updatedAt: at, rating: { score: s, comment: text || undefined, at },
      timeline: [...c.timeline, { id: eventId(at), at, role: 'conductor', kind: 'rated', text: `Rating: ${RATING_LABEL[s]} (${s}/5)${text ? ` · “${text}”` : ''}` }],
    },
  };
}
