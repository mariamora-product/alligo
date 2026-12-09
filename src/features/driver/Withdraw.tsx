import { helpNoun } from '../../domain/labels';
import { useEffect, useRef, useState } from 'react';
import type { Case } from '../../domain/types';
import { track } from '../../lib/analytics';
import { repo } from '../../state/cases';
import { Button, Dialog, Option, Options, TextField } from '../../ui/primitives';
import { IconClock, IconTruck } from '../../ui/icons';
import { CANCEL_REASONS, DRIVER_CODES, NO_REASON, REOPEN_WINDOW_MIN, cancellationFacts, type CancelCode } from '../../domain/cancellation';
import { useNow } from '../../lib/useNow';

/** «I no longer need help»: a red text action, no box, the same rule as «Cancel the service» in the console (16m), a confirmation and an optional one-tap reason. The tow is stood down by the manager. */
export function Withdraw({ c }: { c: Case }) {
  const [open, setOpen] = useState(false);
  const [code, setCode] = useState<CancelCode | undefined>();
  const [other, setOther] = useState('');
  const [error, setError] = useState<string>();
  const [sending, setSending] = useState(false);
  const now = useNow(30_000);
  const etaLeft = c.assignment?.eta ? Math.round((Date.parse(c.assignment.eta) - now) / 60_000) : null;

  const confirm = async () => {
    // The reason is optional: a person stopping help shouldn't be held up by a form. «Another reason» only needs text if chosen.
    const text = !code ? NO_REASON : code === 'other' ? other.trim() || CANCEL_REASONS.other.driver! : CANCEL_REASONS[code].driver!;
    setSending(true);
    const r = await repo.apply(c.id, { type: 'withdraw', reason: text, code }, 'conductor');
    setSending(false);
    if (!r.ok) return setError(r.error);
    track('request_withdrawn', cancellationFacts(c, 'conductor', code));
    setOpen(false);
  };

  return (
    <>
      <Button variant="ghost-danger" block onClick={() => { setOpen(true); setCode(undefined); setOther(''); setError(undefined); }}>
        I no longer need help
      </Button>
      <Dialog open={open} onClose={() => setOpen(false)} title="Cancel your request?"
        footer={<>
          <Button variant="secondary" onClick={() => setOpen(false)}>Keep waiting</Button>
          <Button variant="danger" loading={sending} onClick={confirm}>Yes, cancel</Button>
        </>}>
        <p>{c.assignment
          ? `A tow from ${c.assignment.providerName} is already assigned. We’ll let them know not to come.`
          : 'We’ll stop looking for help for you.'} You can reopen it in the next {REOPEN_WINDOW_MIN} minutes.</p>
        <fieldset className="mt-4">
          <legend className="mb-2 text-[15px] font-semibold">Why? <span className="font-normal text-ink-2">(optional)</span></legend>
          <Options>
            {DRIVER_CODES.flatMap((r) => {
              const item = <Option key={r} name="withdraw" value={r} checked={code === r} onChange={(v) => { setCode(v as CancelCode); setError(undefined); }}>{CANCEL_REASONS[r].driver}</Option>;
              return r === 'too_long' && code === 'too_long' ? [item, <HelpIsClose key="close" c={c} etaLeft={etaLeft} />] : [item];
            })}
          </Options>
          {code === 'other' && <TextField className="mt-3" label="Tell us why" optional value={other} onChange={(e) => { setOther(e.target.value); setError(undefined); }} />}
        </fieldset>
        {error && <p role="alert" className="mt-3 text-[15px] font-medium text-danger">{error}</p>}
      </Dialog>
    </>
  );
}

/**
 * Shown right under «It’s taking too long», where the eye already is.
 * Not an info note: it is the one fact that can change the decision, so it gets
 * the alert colour, the tow icon and the minutes as the headline.
 */
function HelpIsClose({ c, etaLeft }: { c: Case; etaLeft: number | null }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => { ref.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }, []);
  const noun = helpNoun(c);
  const title = !c.assignment ? `We’re still finding you a ${noun}`
    : etaLeft != null && etaLeft > 0 ? `Your ${noun} is ${etaLeft} min away` : `Your ${noun} is about to arrive`;
  return (
    <div ref={ref} role="status" className="flex gap-3 rounded-[var(--radius-ui)] bg-[var(--color-alert-bg)] p-4">
      <span className="grid size-10 shrink-0 place-items-center rounded-full bg-surface text-[var(--color-alert-ink)]">
        {c.assignment ? <IconTruck size={24} /> : <IconClock size={24} />}
      </span>
      <div className="min-w-0 text-[16px]">
        <p className="text-[18px] font-bold leading-6 text-ink">{title}</p>
        <p className="mt-1 text-ink">{c.assignment
          ? `${c.assignment.providerName} is on the way. If you cancel, they turn back, and a new tow could take longer.`
          : 'You can call Solana Mutual to ask how long it will be.'}</p>
      </div>
    </div>
  );
}
