import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import clsx from 'clsx';
import { canEditPhotos, canReopen, FINAL_STATUSES, MAX_MESSAGE, openClarification } from '../../domain/machine';
import { NO_REASON, REOPEN_WINDOW_MIN } from '../../domain/cancellation';
import { isTowLate, nextStepDeadline, TARGET_COPY } from '../../domain/sla';
import { towStatus } from '../../domain/tow';
import { occupantsLabel, seatsNeeded } from '../../domain/occupants';
import { TowMap } from './TowMap';
import { askPermission, usePermission } from './notify';
import { useNow } from '../../lib/useNow';
import type { CaseStatus } from '../../domain/types';
import { CAN_CONTINUE_LABEL, DRIVER_PROGRESS, INCIDENT_LABEL, PHOTO_VIEW_LABEL, STATUS_COPY } from '../../domain/labels';
import type { Case } from '../../domain/types';
import { track } from '../../lib/analytics';
import { fmtDateTime, fmtTime } from '../../lib/time';
import { repo, useCase } from '../../state/cases';
import { driverActions, useDriver } from '../../state/driver';
import { IconSummary, IconChevronDown, IconBell, IconCar, IconCheck, IconChevronRight, IconClock, IconTruck, IconX } from '../../ui/icons';
import { AttentionIndicator, Button, Dialog, Notice, Spinner, TextArea } from '../../ui/primitives';
import { INSURER_PHONE, telHref } from '../../domain/providers';
import { PhotoThumb } from '../../ui/PhotoThumb';
import { toast } from '../../ui/toast';
import { usePicker } from './PhotosStep';
import { BackLink, PageHeading } from './layout';
import { DriverUpdates, UpdatesList } from './DriverUpdates';
import { unseenUpdates } from '../../domain/updates';
import { Withdraw } from './Withdraw';
import { navigate } from '../../lib/router';
import { RateService } from './RateService';

/**
 * Case follow-up for the driver. It reads the shared case, so it updates when
 * the manager acts (also from another tab) and works when reopened later.
 */
export function CaseTracking({ id }: { id: string }) {
  const c = useCase(id);
  const mine = useDriver((s) => s.myCaseIds.includes(id));

  if (!c) {
    return (
      <>
        <BackLink to="/driver">Home</BackLink>
        <PageHeading>We can’t find this request</PageHeading>
        <p>Check the link or go back home to ask for help.</p>
      </>
    );
  }

  const closed = FINAL_STATUSES.includes(c.status);
  // «Still looking for a tow» is not a status of its own: it is «reviewing» with a note, told plainly.
  const searching = c.status === 'reviewing' && !!c.searching;
  const copy = searching
    ? { driver: 'Still looking for a tow', next: 'There isn’t one available nearby right now. We’ll let you know as soon as we have one; you don’t need to do anything.' }
    : STATUS_COPY[c.status];

  return (
    <>
      <BackLink to="/driver">Home</BackLink>
      <StatusAnnouncer c={c} />
      <PageHeading eyebrow={<>Request <span className="tabular">{c.id}</span></>}>
        {copy.driver}
      </PageHeading>
      {!mine && <Notice tone="neutral" className="mb-4">This request wasn’t sent from this device.</Notice>}

      <p className="text-[17px]">{c.status === 'cancelled' && mine && canReopen(c) ? 'No help will be sent.' : copy.next}</p>
      {searching && (
        <Notice tone="neutral" className="mt-4" title="In the meantime">
          Stay somewhere safe, off the road. If you’re in danger, call{' '}
          <a href="tel:112" className="font-semibold underline underline-offset-2">112</a>.
        </Notice>
      )}
      {c.status === 'cancelled' && c.cancellation && (
        <Notice tone="neutral" className="mt-4"
          title={c.cancellation.by === 'conductor' ? 'You cancelled it' : c.cancellation.onBehalf ? 'Cancelled at your request' : 'Solana Mutual cancelled it'}
          action={<div className="flex flex-wrap gap-2">
            {mine && canReopen(c) && <ReopenButton c={c} />}
            <Button variant="secondary" onClick={() => navigate('/driver')}>Back home</Button>
          </div>}>
          {c.cancellation.reason === NO_REASON ? 'No reason given' : <>Reason: “{c.cancellation.reason}”</>}{c.cancellation.afterAssignment && c.cancellation.by === 'conductor' ? '. We’ve told the tow not to come.' : '.'}
          {mine && canReopen(c) && <> Changed your mind? You can reopen it for {REOPEN_WINDOW_MIN} minutes after cancelling.</>}
        </Notice>
      )}

      {mine && !closed && <NotifyOptIn />}
      {c.status === 'needs_information' && <ClarificationAnswer c={c} />}
      <RateService c={c} canWrite={mine} />
      {c.assignment && <AssignmentCard c={c} />}
      <DriverUpdates c={c} canWrite={mine} />
      {mine && <PhotoAdder c={c} />}

      {c.status !== 'cancelled' && <Progress c={c} />}

      <SentDetails c={c} />

      {!closed && (
        <div className="mt-6 flex flex-col gap-2">
          {mine && <div className="mb-4"><Withdraw c={c} /></div>}
          <InsurerLine />
          <p className="text-[14px] text-ink-2">
            If things change and there’s danger, call{' '}
            <a href="tel:112" className="inline-flex min-h-6 items-center font-semibold text-ink underline underline-offset-2">112</a>.
          </p>
        </div>
      )}
    </>
  );
}

/** Lets the driver opt in to system notifications. Hidden where the browser can't show them. */
function NotifyOptIn() {
  const perm = usePermission();
  if (perm === 'unsupported' || perm === 'denied') return null;
  if (perm === 'granted') {
    return <p className="mt-3 flex items-center gap-2 text-[14px] text-ink-2"><IconBell size={18} className="shrink-0" /> We’ll notify you on this phone when there’s news.</p>;
  }
  return (
    <button onClick={askPermission}
      className="mt-4 flex min-h-12 w-full items-center gap-3 rounded-[var(--radius-ui)] border border-line bg-surface px-3.5 py-2.5 text-left hover:bg-hover active:bg-pressed">
      <IconBell size={20} className="shrink-0" />
      <span className="flex-1">
        <span className="block text-[15px] font-semibold">Notify me of updates</span>
        <span className="block text-[13px] text-ink-2">We’ll tell you when we review your request or the tow sets off.</span>
      </span>
      <IconChevronRight size={18} className="shrink-0 text-ink-2" />
    </button>
  );
}

/** Announces status changes made by the manager while this screen is open. */
function StatusAnnouncer({ c }: { c: Case }) {
  const prev = useRef(c.status);
  const [msg, setMsg] = useState('');
  useEffect(() => {
    if (prev.current !== c.status) {
      setMsg(`Update: ${STATUS_COPY[c.status].driver}`);
      prev.current = c.status;
    }
  }, [c.status]);
  return <p className="sr-only" role="status" aria-live="polite">{msg}</p>;
}

function ClarificationAnswer({ c }: { c: Case }) {
  const open = openClarification(c);
  const [answer, setAnswer] = useState('');
  const [error, setError] = useState<string>();
  const [sending, setSending] = useState(false);
  if (!open) return null;

  const send = async (e: FormEvent) => {
    e.preventDefault();
    if (sending) return;
    if (answer.trim().length < 2) return setError('Write an answer before sending it.');
    setSending(true);
    setError(undefined);
    const r = await repo.apply(c.id, { type: 'answer_information', answer }, 'conductor');
    setSending(false);
    if (!r.ok) return setError(r.error);
    track('clarification_answered', { caseId: c.id });
    toast('Answer sent. The agent will carry on with your request.');
  };

  return (
    <form onSubmit={send} noValidate className="mt-5 rounded-[12px] bg-[var(--color-accent-bg)] p-4">
      <p className="text-[14px] font-semibold text-ink-2">The Solana Mutual agent asks:</p>
      <p className="mt-1 text-[17px] font-medium">{open.message}</p>
      <TextArea className="mt-4" label="Your answer" rows={3} value={answer} counter={MAX_MESSAGE}
        onChange={(e) => { setAnswer(e.target.value); if (error) setError(undefined); }} error={error} />
      <Button type="submit" variant="primary" size="lg" block className="mt-3" loading={sending}>
        {sending ? 'Sending…' : 'Send answer'}
      </Button>
    </form>
  );
}

function AssignmentCard({ c }: { c: Case }) {
  const a = c.assignment!;
  // Every second while the tow is on its way, so the truck is seen moving; every 10 s otherwise.
  const now = useNow(c.status === 'en_route' ? 1_000 : 10_000);
  const t = towStatus(c, now);
  const showMap = !!t.driver && c.status !== 'completed' && c.status !== 'cancelled';
  return (
    <section aria-labelledby="asist" className="mt-5 overflow-hidden rounded-[var(--radius-ui)] border border-line bg-surface">
      <div className="p-4">
        <h2 id="asist" className="flex items-center gap-2 text-[18px] font-bold"><IconTruck /> Your tow</h2>
        {c.status === 'en_route' && (
          <div className="mt-3">
            {isTowLate(c, now) ? (
              <>
                {/* Honest, not a countdown stuck at zero: say it is late and that a new time is coming. */}
                <p className="text-[28px] font-bold leading-8" style={{ fontFamily: 'var(--font-display)' }}>Running late</p>
                <p className="mt-1 text-[15px]">
                  It was due around {fmtTime(a.eta!)}. Solana Mutual is confirming the new time{a.crew ? ` with ${a.crew.driverName.split(' ')[0]}` : ''} and will let you know here.
                </p>
              </>
            ) : t.phase === 'arriving' ? (
              <p className="text-[28px] font-bold leading-8" style={{ fontFamily: 'var(--font-display)' }}>Arriving now</p>
            ) : t.minutesLeft != null ? (
              <p className="text-[28px] font-bold leading-8" style={{ fontFamily: 'var(--font-display)' }}>
                Arriving in {t.minutesLeft} min
              </p>
            ) : (
              <p className="text-[22px] font-bold leading-7" style={{ fontFamily: 'var(--font-display)' }}>On the way</p>
            )}
            <p className={clsx('mt-1 text-[15px] text-ink-2', isTowLate(c, now) && 'hidden')}>
              {a.delayed && <AttentionIndicator kind="late" className="mr-1.5">Running late</AttentionIndicator>}
              {a.eta ? `${a.delayed ? 'new time: around ' : 'Around '}${fmtTime(a.eta)}` : 'Solana Mutual is confirming the arrival time with the tow. You’ll see it here.'}
              {a.eta && t.kmLeft != null && t.phase !== 'arriving' && ` · ${t.kmLeft.toLocaleString('en-GB', { maximumFractionDigits: 1 })} km away`}
            </p>
          </div>
        )}
        {c.status === 'assigned' && (
          <p className="mt-2 text-[15px]">
            {a.eta
              ? <>Setting off shortly. Estimated arrival: <span className="font-semibold">around {fmtTime(a.eta)}</span></>
              : <>Setting off shortly. <span className="font-semibold">Arrival time to be confirmed</span>: you’ll see it here as soon as the tow gives it.</>}
          </p>
        )}
        {a.crew ? (
          <div className="mt-4 flex items-center gap-3 border-t border-line pt-4">
            <span aria-hidden="true" className="flex size-11 shrink-0 items-center justify-center rounded-full bg-indigo text-[15px] font-semibold text-white">
              {a.crew.driverName.split(' ').map((w) => w[0]).join('').slice(0, 2)}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-semibold">{a.crew.driverName}</span>
              <span className="block text-[14px] text-ink-2">{a.crew.truckType} · <span className="tabular">{a.crew.truckPlate}</span></span>
              <span className="block text-[13px] text-ink-2">{a.providerName}</span>
            </span>
          </div>
        ) : (
          <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-[15px]">
            <dt className="text-ink-2">Provider</dt><dd className="font-semibold">{a.providerName}</dd>
          </dl>
        )}
        {/* She doesn't call the tow or the taxi: they call her (a driver at the wheel shouldn't be picking up
            calls from customers). Anything else goes through Solana Mutual, whose number is on this screen. */}
        {(c.status === 'assigned' || c.status === 'en_route') && (
          <p className="mt-3 text-[14px] text-ink-2">{a.crew ? a.crew.driverName.split(' ')[0] : 'The tow driver'}{a.taxi ? ' and the taxi will' : ' will'} call you on <span className="tabular">{c.contact.phone}</span> if they need to find you.</p>
        )}
        {/* Where the car goes is agreed with the tow driver on the spot, not asked in the form. */}
        {c.status !== 'completed' && c.status !== 'cancelled' && c.incident.canContinue !== 'si' && (
          <p className="mt-3 text-[14px] text-ink-2">Want it taken to your own workshop? Tell the tow driver when they arrive{c.policy.coverage ? ` (covered up to ${c.policy.coverage.towKm} km)` : ''}. If not, they take it to the nearest suitable one.</p>
        )}
        {/* The taxi reads like the tow driver above: who and what for. */}
        {a.taxi && (
          <div className="mt-4 flex items-center gap-3 border-t border-line pt-4">
            <span aria-hidden="true" className="flex size-11 shrink-0 items-center justify-center rounded-full bg-indigo-soft text-indigo"><IconCar size={22} /></span>
            <span className="min-w-0 flex-1">
              <span className="block font-semibold">Taxi{a.taxiCompany ? ` · ${a.taxiCompany}` : ''}</span>
              <span className="block text-[14px] text-ink-2">
                {c.status === 'completed' ? 'Came for you and your passengers' : 'For you and your passengers'}
                {seatsNeeded(c) > 0 && `, with ${seatsNeeded(c) === 1 ? 'a child seat' : `${seatsNeeded(c)} child seats`}`}
              </span>
            </span>
          </div>
        )}
      </div>
      {showMap && (
        <>
          <TowMap driver={t.driver!} truck={c.status === 'en_route' ? t.truck : undefined} start={t.start} route={t.route} ahead={t.ahead} className="h-56 w-full border-t border-line" />
          <ul className="flex gap-4 border-t border-line px-4 py-2 text-[13px] text-ink-2">
            <li className="flex items-center gap-1.5"><span aria-hidden="true" className="size-3 rounded-full border-2 border-white bg-coral shadow-[0_0_0_1px_var(--color-line)]" /> You</li>
            {c.status === 'en_route' && <li className="flex items-center gap-1.5"><span aria-hidden="true" className="size-3 rounded-[3px] bg-indigo" /> Tow</li>}
          </ul>
        </>
      )}
    </section>
  );
}

/**
 * What the driver can expect for a pending step. The next step gets a concrete
 * time («by 18:52») or, if it is late, a calm acknowledgement; later
 * steps get the usual time. Arrival always comes from the manager's ETA.
 */
function stepHint(c: Case, s: CaseStatus, isNext: boolean, now: number): string | null {
  const eta = c.assignment?.eta;
  if (s === 'completed') return eta && c.status !== 'en_route' ? `The tow arrives around ${fmtTime(eta)}` : null;
  if (s === 'reviewing' && c.status === 'needs_information') return null;
  if (s === 'assigned' && c.searching && c.status === 'reviewing') return 'Looking for an available tow nearby';
  if (isNext) {
    const d = nextStepDeadline(c);
    if (!d) return TARGET_COPY[s] ?? null;
    if (now > d.dueAt) return 'This is taking longer than usual. Your request is still in progress.';
    return `${TARGET_COPY[s]} · by ${fmtTime(new Date(d.dueAt).toISOString())}`;
  }
  return TARGET_COPY[s] ?? null;
}

function Progress({ c }: { c: Case }) {
  const now = useNow(15_000);
  const idx = DRIVER_PROGRESS.indexOf(c.status === 'needs_information' ? 'reviewing' : c.status);
  return (
    <section aria-labelledby="prog" className="mt-6">
      <h2 id="prog" className="mb-2 text-[18px] font-bold">Tracking</h2>
      <ol className="flex flex-col">
        {DRIVER_PROGRESS.map((s, i) => {
          const done = i < idx || c.status === 'completed';
          const current = i === idx && c.status !== 'completed';
          const label = s === 'reviewing' && c.status === 'needs_information' ? STATUS_COPY.needs_information.driver : STATUS_COPY[s].driver;
          const when = [...c.timeline].reverse().find((e) => e.to === s)?.at;
          const isNext = i === idx + 1 && c.status !== 'completed';
          const hint = stepHint(c, s, isNext, now);
          return (
            <li key={s} className="relative flex gap-3 pb-5 last:pb-0" aria-current={current ? 'step' : undefined}>
              {i < DRIVER_PROGRESS.length - 1 && <span aria-hidden="true" className={clsx('absolute left-[11px] top-6 h-full w-0.5', done ? 'bg-indigo' : 'bg-line')} />}
              {/* Done: check. Now: solid indigo with a white core. Pending: small grey dot. Not a form control. */}
              <span aria-hidden="true" className="relative z-10 flex size-6 shrink-0 items-center justify-center">
                {done ? (
                  <span className="flex size-6 items-center justify-center rounded-full bg-indigo text-white"><IconCheck size={14} /></span>
                ) : current ? (
                  <span className="relative flex size-6 items-center justify-center rounded-full bg-indigo shadow-[0_0_0_4px_var(--color-indigo-soft)]">
                    {/* A slow halo: the step is live, someone is on it. Static with reduced motion. */}
                    <span className="live-halo absolute inset-0 rounded-full bg-indigo" />
                    <span className="relative size-2 rounded-full bg-white" />
                  </span>
                ) : (
                  <span className="size-2.5 rounded-full bg-line-strong" />
                )}
              </span>
              <span className={clsx('text-[15px]', !done && !current && 'text-ink-2')}>
                <span className={clsx(current && 'font-semibold')}>{label}</span>
                <span className="sr-only">{done ? ' (done)' : current ? ' (now)' : ' (pending)'}</span>
                {when && (done || current) && <span className="block text-[13px] text-ink-2">{fmtTime(when)}</span>}
                {!done && !current && hint && (
                  <span className={clsx('mt-0.5 flex items-start gap-1.5 text-[13px] leading-5', isNext ? 'font-medium text-ink' : 'text-ink-2')}>
                    {isNext && <IconClock size={16} className="mt-0.5 shrink-0" />}
                    <span>{hint}</span>
                  </span>
                )}
              </span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

/**
 * Adding a photo after sending starts from «Add or correct something» (the one place for changes). The file
 * input lives here, outside the collapsed summary, so the camera opens whether or not the summary is open.
 */
function PhotoAdder({ c }: { c: Case }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const editable = canEditPhotos(c);
  const picker = usePicker(async (file) => {
    setBusy(true);
    setError(undefined);
    try {
      await driverActions.addCasePhoto(c.id, file, 'otra');
      toast('Photo added to your request.');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'We couldn’t upload the photo.');
    } finally {
      setBusy(false);
    }
  });
  useEffect(() => {
    const on = () => { if (editable) picker.open(); };
    window.addEventListener('alligo:add-photo', on);
    return () => window.removeEventListener('alligo:add-photo', on);
  });
  return (
    <>
      {picker.input}
      {busy && <div className="mt-3"><Spinner label="Uploading photo…" /></div>}
      {error && <Notice tone="error" className="mt-3" action={<Button variant="secondary" onClick={picker.open}>Try again</Button>}>{error}</Notice>}
    </>
  );
}

/** Photos in the summary: see them, and remove her own with the ✕. */
function PhotosSection({ c }: { c: Case }) {
  const [error, setError] = useState<string>();
  const editable = canEditPhotos(c);
  const [removing, setRemoving] = useState<string>();
  const [deleting, setDeleting] = useState(false);
  const remove = async () => {
    if (!removing) return;
    setDeleting(true);
    const r = await repo.removePhoto(c.id, removing, 'conductor');
    setDeleting(false);
    setRemoving(undefined);
    if (!r.ok) return setError(r.error);
    track('photo_removed', { stage: 'case' });
    toast('Photo removed from your request.');
  };

  return (
    <div>
      {c.photos.length ? (
        <ul className="flex flex-wrap gap-3 pt-1">
          {c.photos.map((p) => (
            <li key={p.id} className="relative">
              <PhotoThumb photo={p} className="size-20 rounded-[6px]" alt={`Photo: ${PHOTO_VIEW_LABEL[p.view]}`} />
              {/* Only her own photos, while the case is open. 32 px visible, 44 px to tap (the ::after). */}
              {editable && p.addedBy !== 'gestor' && (
                <button type="button" onClick={() => setRemoving(p.id)} aria-label={`Remove photo: ${PHOTO_VIEW_LABEL[p.view]}`}
                  className="absolute -right-2 -top-2 flex size-7 items-center justify-center rounded-full border-2 border-canvas bg-ink text-white shadow-sm after:absolute after:-inset-2 after:content-[''] hover:bg-indigo-hover">
                  <IconX size={14} strokeWidth={2.5} />
                </button>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <span>None</span>
      )}
      {error && <Notice tone="error" className="mt-3">{error}</Notice>}
      <Dialog open={!!removing} onClose={() => setRemoving(undefined)} title="Remove this photo?"
        footer={<>
          <Button variant="secondary" onClick={() => setRemoving(undefined)}>Keep it</Button>
          <Button variant="danger" loading={deleting} onClick={remove}>Remove</Button>
        </>}>
        <p>It will no longer be part of your request. The agent may already have seen it.</p>
      </Dialog>
    </div>
  );
}

/** Always-available human channel. Quiet on purpose: the app is the main path, the phone is the fallback. */
export function InsurerLine() {
  return (
    <p className="text-[14px] text-ink-2">
      Prefer to talk to someone? Solana Mutual is available 24/7 on{' '}
      <a className="inline-flex min-h-6 items-center font-semibold text-indigo underline underline-offset-2" href={telHref(INSURER_PHONE)}>
        {INSURER_PHONE}
      </a>.
    </p>
  );
}

/** Cancelled by mistake: bring the same request back, without filling it in again. */
function ReopenButton({ c }: { c: Case }) {
  const [busy, setBusy] = useState(false);
  return (
    <Button variant="primary" loading={busy} onClick={async () => {
      setBusy(true);
      const r = await repo.apply(c.id, { type: 'reopen' }, 'conductor');
      setBusy(false);
      if (r.ok) track('request_reopened', { caseId: c.id, by: 'driver' });
    }}>Reopen the request</Button>
  );
}

/**
 * What she sent, read-only. Changing anything starts from «Add or correct something» (one place, no duplicate
 * «Change» links here). The only direct action is the ✕ on her own photos: you remove a photo where you see it.
 */
function SentDetails({ c }: { c: Case }) {
  const updates = c.updates ?? [];
  // Open while something she added hasn't been read yet, and right after she adds something: she sees it landed.
  const [open, setOpen] = useState(() => unseenUpdates(c).length > 0);
  useEffect(() => {
    const on = () => setOpen(true);
    window.addEventListener('alligo:notice-sent', on);
    return () => window.removeEventListener('alligo:notice-sent', on);
  }, []);
  const row = (label: string, value: ReactNode) => (
    <div className="grid grid-cols-[96px_1fr] gap-x-3 py-1.5">
      <dt className="text-[14px] text-ink-2">{label}</dt>
      <dd className="text-[15px]">{value}</dd>
    </div>
  );
  return (
    // Collapsed: reference she rarely needs mid-breakdown.
    <details open={open} onToggle={(e) => setOpen(e.currentTarget.open)} className="group mt-6 rounded-[var(--radius-ui)] border border-line bg-surface">
      <summary className="flex min-h-16 cursor-pointer list-none items-center gap-3 rounded-[var(--radius-ui)] px-4 py-3 hover:bg-hover [&::-webkit-details-marker]:hidden">
        <span aria-hidden="true" className="flex size-10 shrink-0 items-center justify-center rounded-[var(--radius-ui)] bg-indigo-soft text-indigo"><IconSummary size={20} /></span>
        <span className="min-w-0 flex-1">
          <span className="block text-[17px] font-bold">What you sent</span>
          <span className="block text-[14px] text-ink-2">{c.photos.length ? `Location, problem, people · ${c.photos.length === 1 ? '1 photo' : `${c.photos.length} photos`}` : 'Location, problem, people and photos'}{updates.length > 0 && ` · ${updates.length === 1 ? '1 update' : `${updates.length} updates`}`}</span>
        </span>
        <IconChevronDown size={20} aria-hidden="true" className="shrink-0 text-ink-2 transition-transform group-open:rotate-180" />
      </summary>
      <dl className="border-t border-line px-4 py-2">
        {row('Location', <>{c.location.address}{c.location.reference && <span className="block text-ink-2">{c.location.reference}</span>}</>)}
        {row('Problem', <>{c.incident.type && INCIDENT_LABEL[c.incident.type]}{c.incident.canContinue && ` · ${CAN_CONTINUE_LABEL[c.incident.canContinue]}`}</>)}
        {row('People', occupantsLabel(c))}
        {row('Description', c.incident.description || '—')}
        {row('Phone', <span className="tabular">{c.contact.phone}</span>)}
        {row('Car', <>{c.vehicle.make} {c.vehicle.model} · <span className="tabular">{c.vehicle.plate}</span></>)}
        {row('Sent', c.submittedAt ? fmtDateTime(c.submittedAt) : '—')}
        {row('Photos', <PhotosSection c={c} />)}
      </dl>
      {updates.length > 0 && (
        <section aria-labelledby="added-h" className="border-t border-line px-4 py-3">
          <h3 id="added-h" className="mb-2 text-[12px] font-semibold uppercase tracking-[0.06em] text-ink-2">Added after sending</h3>
          <UpdatesList c={c} />
        </section>
      )}
    </details>
  );
}
