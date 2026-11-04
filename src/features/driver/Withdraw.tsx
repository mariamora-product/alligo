import { useState } from 'react';
import clsx from 'clsx';
import type { Case } from '../../domain/types';
import { track } from '../../lib/analytics';
import { repo } from '../../state/cases';
import { Button, Dialog, TextField } from '../../ui/primitives';

const REASONS = ['The car starts now', 'Someone has come to pick me up', 'I sorted it out another way'] as const;

/** «I no longer need help»: a quiet link, a confirmation and a one-tap reason. The tow is stood down by the manager. */
export function Withdraw({ c }: { c: Case }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [other, setOther] = useState('');
  const [error, setError] = useState<string>();
  const [sending, setSending] = useState(false);
  const text = reason === 'otro' ? other : reason;

  const confirm = async () => {
    if (text.trim().length < 2) return setError('Choose a reason or write one.');
    setSending(true);
    const r = await repo.apply(c.id, { type: 'withdraw', reason: text }, 'conductor');
    setSending(false);
    if (!r.ok) return setError(r.error);
    track('request_withdrawn', { caseId: c.id });
    setOpen(false);
  };

  return (
    <>
      <button onClick={() => { setOpen(true); setReason(''); setOther(''); setError(undefined); }}
        className="inline-flex min-h-11 items-center self-start rounded-[var(--radius-ui)] px-1 text-[15px] font-medium text-ink underline underline-offset-2 hover:bg-soft">
        I no longer need help
      </button>
      <Dialog open={open} onClose={() => setOpen(false)} title="Cancel the request?"
        footer={<>
          <Button variant="secondary" onClick={() => setOpen(false)}>Keep waiting</Button>
          <Button variant="primary" loading={sending} onClick={confirm}>Yes, cancel</Button>
        </>}>
        <p>{c.assignment
          ? `A tow from ${c.assignment.providerName} is already assigned. We’ll let them know not to come.`
          : 'We’ll stop looking for help for you.'}</p>
        <fieldset className="mt-4">
          <legend className="mb-2 text-[14px] font-semibold">Why?</legend>
          <div className="flex flex-col gap-2">
            {[...REASONS, 'otro'].map((r) => (
              <label key={r} className={clsx(
                'flex min-h-12 cursor-pointer items-center gap-3 rounded-[var(--radius-ui)] border px-3.5 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-indigo',
                reason === r ? 'border-indigo bg-soft shadow-[inset_0_0_0_1px_var(--color-indigo)]' : 'border-line-strong bg-surface hover:bg-soft',
              )}>
                <input type="radio" name="withdraw" checked={reason === r} onChange={() => { setReason(r); setError(undefined); }} className="size-5 accent-[var(--color-indigo)] focus:outline-none" />
                {r === 'otro' ? 'Another reason' : r}
              </label>
            ))}
          </div>
          {reason === 'otro' && <TextField className="mt-3" label="Tell us why" value={other} onChange={(e) => { setOther(e.target.value); setError(undefined); }} />}
        </fieldset>
        {error && <p role="alert" className="mt-3 text-[14px] font-medium text-danger">{error}</p>}
      </Dialog>
    </>
  );
}
