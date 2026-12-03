import { useState, type FormEvent } from 'react';
import clsx from 'clsx';
import { isTowLate } from '../../domain/sla';
import { helpNoun } from '../../domain/labels';
import type { Case } from '../../domain/types';
import { track } from '../../lib/analytics';
import { fmtTime } from '../../lib/time';
import { useNow } from '../../lib/useNow';
import { repo } from '../../state/cases';
import { Button, Option, Options, Dialog, TextAction, TextField } from '../../ui/primitives';
import { toast } from '../../ui/toast';
import { IconClockFading, IconTruck } from '../../ui/icons';
import { AGENT_GROUPS, CANCEL_REASONS, REOPEN_WINDOW_MIN, cancellationFacts, type CancelCode } from '../../domain/cancellation';
import { canReopen } from '../../domain/machine';

/** Tow late or time changed: one field, «new arrival in N min». Prominent only when it's actually late. */
export function ReviseEta({ c, inline = false }: { c: Case; inline?: boolean }) {
  const now = useNow(15_000);
  const late = isTowLate(c, now);
  // The provider gave no time: as prominent as a late tow, because the driver is waiting without one.
  const missing = (c.status === 'assigned' || c.status === 'en_route') && !c.assignment?.eta;
  const prominent = late || missing;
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
    toast(`${c.id}: ${missing ? 'arrival time' : 'new time'} sent to ${name}`);
    setOpen(false); setMins('');
  };

  const form = (
    // Field and button on one row, at every width: the short «Send» leaves room for the field on a phone.
    // Inline (opened from the action row): it drops to its own line under the row, and «Cancel the service» keeps its place.
    <form onSubmit={save} noValidate className={clsx('flex basis-full items-end gap-x-3', prominent ? 'mt-3' : 'order-last my-2')}>
      <TextField className="min-w-0 flex-1 sm:w-48 sm:flex-none" label={missing ? 'Arrival, in minutes' : 'New arrival, in minutes'} inputMode="numeric" value={mins} error={error}
        onChange={(e) => { setMins(e.target.value); setError(undefined); }} />
      <Button type="submit" variant={prominent ? 'dark' : 'secondary'} loading={saving} className="mb-[1px] shrink-0">Send</Button>
      {!prominent && <TextAction className="self-end! mb-[1px]" onClick={() => { setOpen(false); setMins(''); setError(undefined); }}>Don’t change</TextAction>}
    </form>
  );

  // Late: a prominent block in the step itself. Otherwise: a quiet text action in the secondary row.
  if (prominent !== !inline) return null;
  if (missing) {
    return (
      <div className="mt-4 rounded-[var(--radius-ui)] bg-[var(--color-accent-bg)] p-4">
        <p className="flex items-center gap-2 text-[15px] font-semibold"><IconClockFading size={18} className="shrink-0" />No arrival time yet</p>
        <p className="mt-1 text-[15px]">{c.assignment!.providerName} hasn’t given one. {name} sees “Arrival time to be confirmed”: ask the provider, then send it below.</p>
        {form}
      </div>
    );
  }
  if (late) {
    return (
      <div className="mt-4 rounded-[var(--radius-ui)] bg-[var(--color-accent-bg)] p-4">
        <p className="flex items-center gap-2 text-[15px] font-semibold"><IconTruck size={18} className="shrink-0" />The {helpNoun(c)} is running late</p>
        <p className="mt-1 text-[15px]">It was due at {fmtTime(c.assignment!.eta!)}. {name} sees “Running late”: confirm the time with the provider, then send it below.</p>
        {form}
      </div>
    );
  }
  return !open ? <TextAction onClick={() => setOpen(true)}>Change arrival time</TextAction> : form;
}

/** No provider nearby: tell the driver now, keep looking, assign when one appears. */
export function NoProvider({ c }: { c: Case }) {
  const [busy, setBusy] = useState(false);
  const name = c.contact.name.split(' ')[0];
  if (c.searching) {
    return (
      <p className="mt-3 rounded-[var(--radius-ui)] bg-[var(--color-accent-bg)] p-3 text-[14px]">
        Looking for a provider since {fmtTime(c.searching.since)}. {name} sees “Still looking for a tow”. When you find one, assign it here.
      </p>
    );
  }
  return (
    <TextAction disabled={busy} className="mt-2" onClick={async () => {
      setBusy(true);
      const r = await repo.markSearching(c.id, '');
      setBusy(false);
      if (r.ok) { track('no_provider_marked', { caseId: c.id }); toast(`${c.id}: driver told we’re still looking`); }
    }}>
      No provider available right now
    </TextAction>
  );
}

/** Stop a request: a reason is required (the agent knows it), grouped by who decided, and the driver sees it. */
/** `end`: at the far right of the step's action row, away from the primary action (text aligned to the card edge). */
export function CancelCase({ c, asButton, end, className }: { c: Case; asButton?: boolean; end?: boolean; className?: string }) {
  const [open, setOpen] = useState(false);
  const [code, setCode] = useState<CancelCode | undefined>();
  const [other, setOther] = useState('');
  const [error, setError] = useState<string>();
  const [saving, setSaving] = useState(false);
  const name = c.contact.name.split(' ')[0];
  const confirm = async () => {
    if (!code) return setError('Choose a reason.');
    const text = code === 'other' ? other.trim() : CANCEL_REASONS[code].agent;
    if (text.length < 2) return setError(`Write the reason. ${name} will see it.`);
    setSaving(true);
    const r = await repo.apply(c.id, { type: 'cancel', reason: text, code }, 'gestor');
    setSaving(false);
    if (!r.ok) return setError(r.error);
    track('request_cancelled', cancellationFacts(c, 'gestor', code));
    toast(`${c.id}: cancelled`);
    setOpen(false);
  };
  return (
    <>
      {/* Destructive: red text so it never reads as just another option. */}
      {/* Red words that look like a quiet button: a soft red fill on hover, never an underline. */}
      <Button variant="ghost-danger" className={clsx(end ? 'ml-auto -mr-4' : '-ml-4', asButton ? className : 'self-start')}
        onClick={() => { setOpen(true); setCode(undefined); setOther(''); setError(undefined); }}>Cancel the service</Button>
      <Dialog open={open} onClose={() => setOpen(false)} title={`Are you sure you want to cancel the service for ${c.id}?`}
        footer={<>
          <Button variant="secondary" onClick={() => setOpen(false)}>No, keep it</Button>
          <Button variant="danger" loading={saving} onClick={confirm}>Yes, cancel the service</Button>
        </>}>
        <p><strong>Help stops now.</strong> {name} will see that the service is cancelled and why.{c.assignment ? ` Let ${c.assignment.providerName} know so they don’t go.` : ''} If it was a mistake, it can be reopened in the next {REOPEN_WINDOW_MIN} minutes.</p>
        <div className="mt-4" role="group" aria-labelledby="cancel-reason">
          <p id="cancel-reason" className="mb-1 text-[14px] font-semibold">Reason</p>
          <Options labelledBy="cancel-reason" className="gap-1.5!">
            {AGENT_GROUPS.map((g) => [
              <p key={g.label} className="mb-0.5 mt-2 text-[13px] text-ink-2">{g.label}</p>,
              ...g.codes.map((r) => <Option key={r} name="cancel" value={r} checked={code === r} onChange={(v) => { setCode(v as CancelCode); setError(undefined); }} compact>{CANCEL_REASONS[r].agent}</Option>),
            ])}
            <span className="mt-2" /><Option name="cancel" value="other" checked={code === 'other'} onChange={(v) => { setCode(v as CancelCode); setError(undefined); }} compact>{CANCEL_REASONS.other.agent}</Option>
          </Options>
          {code === 'other' && <TextField className="mt-3" label={`Reason ${name} will see`} value={other} onChange={(e) => { setOther(e.target.value); setError(undefined); }} />}
        </div>
        {error && <p role="alert" className="mt-3 text-[14px] font-medium text-danger">{error}</p>}
      </Dialog>
    </>
  );
}


/** Cancelled by mistake: the agent can bring it back for a few minutes. */
export function ReopenCase({ c }: { c: Case }) {
  const [busy, setBusy] = useState(false);
  if (!canReopen(c)) return null;
  return (
    <TextAction disabled={busy} className="mt-2" onClick={async () => {
      setBusy(true);
      const r = await repo.apply(c.id, { type: 'reopen' }, 'gestor');
      setBusy(false);
      if (r.ok) { track('request_reopened', { caseId: c.id, by: 'agent' }); toast(`${c.id}: reopened`); }
    }}>
      Reopen the case
    </TextAction>
  );
}
