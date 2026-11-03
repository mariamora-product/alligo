import { eventId, MAX_MESSAGE } from './machine';
import type { Case, Result } from './types';

export const RATING_LABEL = { 1: 'Muy mal', 2: 'Mal', 3: 'Regular', 4: 'Bien', 5: 'Muy bien' } as const;

/** One rating per case, only once the service is completed. */
export function rateCase(c: Case, score: number, comment = '', now = new Date()): Result<Case> {
  if (c.status !== 'completed') return { ok: false, error: 'Podrás valorar la asistencia cuando termine.' };
  if (c.rating) return { ok: false, error: 'Ya has valorado esta asistencia.' };
  if (![1, 2, 3, 4, 5].includes(score)) return { ok: false, error: 'Elige una valoración.' };
  const text = comment.trim();
  if (text.length > MAX_MESSAGE) return { ok: false, error: `Usa como máximo ${MAX_MESSAGE} caracteres.` };
  const at = now.toISOString();
  const s = score as 1 | 2 | 3 | 4 | 5;
  return {
    ok: true,
    value: {
      ...c, updatedAt: at, rating: { score: s, comment: text || undefined, at },
      timeline: [...c.timeline, { id: eventId(at), at, role: 'conductor', kind: 'rated', text: `Valoración: ${RATING_LABEL[s]} (${s}/5)${text ? ` · «${text}»` : ''}` }],
    },
  };
}
