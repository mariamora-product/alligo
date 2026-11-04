import { useState, type FormEvent } from 'react';
import clsx from 'clsx';
import { isTowLate } from '../../domain/sla';
import type { Case } from '../../domain/types';
import { track } from '../../lib/analytics';
import { fmtTime } from '../../lib/time';
import { useNow } from '../../lib/useNow';
import { repo } from '../../state/cases';
import { AlertText, Button, Dialog, TextField } from '../../ui/primitives';
import { toast } from '../../ui/toast';

/** Tow late or time changed: one field, «new arrival in N min». Prominent only when it's actually late. */
export function ReviseEta({ c }: { c: Case }) {
  const now = useNow(15_000);
  const late = isTowLate(c, now);
  const [open, setOpen] = useState(false);
  const [mins, setMins] = useState('');
  const [error, setError] = useState<string>();
  const [saving, setSaving] = useState(false);
  const name = c.contact.name.split(' ')[0];

  const save = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const r = await repo.reviseEta(c.id, Number(mins));
    setSaving(false);
    if (!r.ok) return setError(r.error);
    track('eta_revised', { caseId: c.id });
    toast(`${c.id}: new time sent to ${name}`);
    setOpen(false); setMins('');
  };

  const form = (
    <form onSubmit={save} noValidate className="mt-3 flex flex-wrap items-end gap-2">
      <TextField className="w-48" label="New arrival, in minutes" inputMode="numeric" value={mins} error={error}
        onChange={(e) => { setMins(e.target.value); setError(undefined); }} />
      <Button type="submit" variant={late ? 'dark' : 'secondary'} loading={saving} className="mb-[1px]">Send new time</Button>
    </form>
  );

  if (late) {
    return (
      <div className="mt-4 rounded-[var(--radius-ui)] bg-[var(--color-alert-bg)] p-4">
        <p className="text-[15px]"><AlertText>The tow is running late</AlertText></p>
        <p className="mt-1 text-[15px]">It was due at {fmtTime(c.assignment!.eta!)}. {name} sees “Running late”: confirm the time with the provider and send it to her.</p>
        {form}
      </div>
    );
  }
  return (
    <div className="mt-3">
      {!open
        ? <button onClick={() => setOpen(true)} className="inline-flex min-h-11 items-center rounded-[var(--radius-ui)] px-1 text-[14px] font-medium underline underline-offset-2 hover:bg-soft">Change arrival time</button>
        : form}
    </div>
  );
}

/** No provider nearby: tell the driver now, keep looking, assign when one appears. */
export function NoProvider({ c }: { c: Case }) {
  const [busy, setBusy] = useState(false);
  const name = c.contact.name.split(' ')[0];
  if (c.searching) {
    return (
      <p className="mt-3 rounded-[var(--radius-ui)] bg-[var(--color-info-bg)] p-3 text-[14px]">
        Looking for a provider since {fmtTime(c.searching.since)}. {name} sees “Still looking for a tow”. When you find one, assign it here.
      </p>
    );
  }
  return (
    <button disabled={busy} onClick={async () => {
      setBusy(true);
      const r = await repo.markSearching(c.id, '');
      setBusy(false);
      if (r.ok) { track('no_provider_marked', { caseId: c.id }); toast(`${c.id}: driver told we’re still looking`); }
    }} className="mt-2 inline-flex min-h-11 items-center self-start rounded-[var(--radius-ui)] px-1 text-[14px] font-medium underline underline-offset-2 hover:bg-soft">
      No provider available right now
    </button>
  );
}

const REASONS = ['No longer needed (said on the phone)', 'Duplicate request', 'Not covered by the policy'] as const;

/** Stop a request: a reason is required, the driver sees it. */
export function CancelCase({ c }: { c: Case }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [other, setOther] = useState('');
  const [error, setError] = useState<string>();
  const [saving, setSaving] = useState(false);
  const text = reason === 'otro' ? other : reason;
  const confirm = async () => {
    if (text.trim().length < 2) return setError('Choose a reason or write one.');
    setSaving(true);
    const r = await repo.apply(c.id, { type: 'cancel', reason: text }, 'gestor');
    setSaving(false);
    if (!r.ok) return setError(r.error);
    track('request_cancelled', { caseId: c.id });
    toast(`${c.id} cancelled`);
    setOpen(false);
  };
  return (
    <>
      <button onClick={() => { setOpen(true); setReason(''); setOther(''); setError(undefined); }}
        className="mt-4 inline-flex min-h-11 items-center rounded-[var(--radius-ui)] px-1 text-[14px] font-medium text-ink-2 underline underline-offset-2 hover:bg-soft">
        Cancel the service
      </button>
      <Dialog open={open} onClose={() => setOpen(false)} title={`Cancel ${c.id}?`}
        footer={<>
          <Button variant="secondary" onClick={() => setOpen(false)}>Go back</Button>
          <Button variant="primary" loading={saving} onClick={confirm}>Yes, cancel</Button>
        </>}>
        <p>{c.contact.name.split(' ')[0]} will see that the request is cancelled and why.{c.assignment ? ` Let ${c.assignment.providerName} know so they don’t go.` : ''}</p>
        <fieldset className="mt-4">
          <legend className="mb-2 text-[14px] font-semibold">Reason</legend>
          <div className="flex flex-col gap-2">
            {[...REASONS, 'otro'].map((r) => (
              <label key={r} className={clsx(
                'flex min-h-12 cursor-pointer items-center gap-3 rounded-[var(--radius-ui)] border px-3.5 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-indigo',
                reason === r ? 'border-indigo bg-soft shadow-[inset_0_0_0_1px_var(--color-indigo)]' : 'border-line-strong bg-surface hover:bg-soft',
              )}>
                <input type="radio" name="cancel" checked={reason === r} onChange={() => { setReason(r); setError(undefined); }} className="size-5 accent-[var(--color-indigo)] focus:outline-none" />
                {r === 'otro' ? 'Other reason' : r}
              </label>
            ))}
          </div>
          {reason === 'otro' && <TextField className="mt-3" label="Reason" value={other} onChange={(e) => { setOther(e.target.value); setError(undefined); }} />}
        </fieldset>
        {error && <p role="alert" className="mt-3 text-[14px] font-medium text-danger">{error}</p>}
      </Dialog>
    </>
  );
}
