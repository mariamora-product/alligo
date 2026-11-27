import { useState, type FormEvent } from 'react';
import clsx from 'clsx';
import { MAX_MESSAGE } from '../../domain/machine';
import { RATING_LABEL } from '../../domain/rating';
import type { Case } from '../../domain/types';
import { track } from '../../lib/analytics';
import { repo } from '../../state/cases';
import { Button, TextAction, TextArea } from '../../ui/primitives';
import { DEMO_DRIVER } from '../../domain/seed';

/**
 * Two questions after the service, sent by email: nobody opens a roadside app again just to rate it. If she is
 * already here when the service closes, she can answer on the spot instead. Either way, once.
 */
export function RateService({ c, canWrite }: { c: Case; canWrite: boolean }) {
  const [here, setHere] = useState(false);
  const [score, setScore] = useState<number>(0);
  const [comment, setComment] = useState('');
  const [error, setError] = useState<string>();
  const [sending, setSending] = useState(false);
  if (c.status !== 'completed') return null;

  if (c.rating) {
    return (
      <section aria-labelledby="rate-h" className="mt-5 rounded-[var(--radius-ui)] border border-line bg-surface p-4">
        <h2 id="rate-h" className="text-[17px] font-semibold">Thanks for your rating</h2>
        <p className="mt-1 text-[15px]">{RATING_LABEL[c.rating.score]} ({c.rating.score}/5){c.rating.comment && ` · “${c.rating.comment}”`}</p>
        <p className="mt-1 text-[13px] text-ink-2">The Solana Mutual team reads it to improve the service.</p>
      </section>
    );
  }
  if (!canWrite) return null;
  if (!here) {
    return (
      <section aria-labelledby="rate-h" className="mt-5 rounded-[var(--radius-ui)] border border-line bg-surface p-4">
        <h2 id="rate-h" className="text-[17px] font-semibold">How did it go?</h2>
        <p className="mt-1 text-[15px]">We’ve emailed you two quick questions at <span className="font-medium">{DEMO_DRIVER.email}</span>.</p>
        <TextAction className="mt-1" onClick={() => setHere(true)}>Answer here instead</TextAction>
      </section>
    );
  }

  const send = async (e: FormEvent) => {
    e.preventDefault();
    if (sending) return;
    if (!score) return setError('Choose a rating.');
    setSending(true);
    const r = await repo.rate(c.id, score, comment);
    setSending(false);
    if (!r.ok) return setError(r.error);
    track('service_rated', { caseId: c.id, score });
  };

  return (
    <form onSubmit={send} noValidate aria-labelledby="rate-h" className="mt-5 rounded-[var(--radius-ui)] border border-line bg-surface p-4">
      <h2 id="rate-h" className="text-[17px] font-semibold">How did it go?</h2>
      <fieldset className="mt-3">
        <legend className="sr-only">Rating from 1 to 5</legend>
        <div className="grid grid-cols-5 gap-2">
          {([1, 2, 3, 4, 5] as const).map((n) => (
            <label key={n} className={clsx(
              'flex min-h-12 cursor-pointer items-center justify-center rounded-[var(--radius-ui)] border text-[17px] font-semibold tabular has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-indigo',
              score === n ? 'border-indigo bg-indigo text-white' : 'border-line-strong bg-surface hover:bg-hover active:bg-pressed',
            )}>
              <input type="radio" name="score" value={n} checked={score === n} onChange={() => { setScore(n); setError(undefined); }} className="sr-only" aria-label={`${n}, ${RATING_LABEL[n]}`} />
              {n}
            </label>
          ))}
        </div>
        <div className="mt-1 flex justify-between text-[13px] text-ink-2" aria-hidden="true"><span>Very poor</span><span>Very good</span></div>
      </fieldset>
      {error && <p role="alert" className="mt-2 text-[14px] font-medium text-danger">{error}</p>}
      <TextArea className="mt-3" label="Anything you’d like to tell us?" optional rows={2} value={comment} counter={MAX_MESSAGE}
        onChange={(e) => setComment(e.target.value)} />
      <Button type="submit" variant="primary" block className="mt-3" loading={sending}>{sending ? 'Sending…' : 'Send rating'}</Button>
    </form>
  );
}
