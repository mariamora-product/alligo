import clsx from 'clsx';
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { availableActions, FINAL_STATUSES, MAX_MESSAGE, openClarification } from '../../domain/machine';
import { CancelCase, NoProvider, ReopenCase, ReviseEta } from './CaseOps';
import { CAN_CONTINUE_LABEL, INCIDENT_LABEL, PHOTO_VIEW_LABEL, ROLE_LABEL, helpNoun, vehicleTypeLabel } from '../../domain/labels';
import { PROVIDERS } from '../../domain/seed';
import { CREW_RELAY_PHONE, crewFor, PROVIDERS as PROVIDER_LIST, TAXI_COMPANIES, TAXI_RELAY_PHONE, providerEstimate, taxiCompany, taxiPhone, telHref } from '../../domain/providers';
import { RATING_LABEL } from '../../domain/rating';
import type { Case, CaseAction, PhotoRef } from '../../domain/types';
import { isTowLate, nextStepDeadline, STEP_NAME } from '../../domain/sla';
import { taxiStatus, towStatus } from '../../domain/tow';
import { TowMap } from '../driver/TowMap';
import { occupantsLabel, seatsNeeded, taxiLabel, taxiSuggested } from '../../domain/occupants';
import { policyActive } from '../../domain/policy';
import { canSendUpdate, unseenUpdates } from '../../domain/updates';
import { CoverageSummary } from '../../ui/Coverage';
import { track, type AnalyticsEvent } from '../../lib/analytics';
import { Link } from '../../lib/router';
import { fmtAge, fmtDateTime, fmtTime, fmtLate } from '../../lib/time';
import { useNow } from '../../lib/useNow';
import { repo, useCase, useCases } from '../../state/cases';
import { byUrgency, HURT_LABEL } from '../../domain/priority';
import { IconCar, IconChevronLeft, IconChevronRight, IconClock, IconColumns, IconEdit, IconHeadset, IconPhone, IconPin } from '../../ui/icons';
import { AttentionIndicator, Button, Counter, Dialog, LinkButton, Notice, Select, StatusTag, TextAction, TextArea, TextField, textActionCls, EmptyState } from '../../ui/primitives';
import { PhotoThumb } from '../../ui/PhotoThumb';
import { MessageThread } from '../../ui/MessageThread';
import { messageThread, unseenAnswers } from '../../domain/messages';
import { toast } from '../../ui/toast';

const QUICK_QUESTIONS = [
  'Which direction of the road are you on?',
  'Is there a landmark nearby (exit, petrol station, number)?',
  'Is the car on the hard shoulder or in a traffic lane?',
  'Can you add a photo of the damage if it’s safe to take one?',
];

/** Single place where manager actions are executed: in-flight guard, latest-state validation, feedback. */
function useCaseAction(c: Case) {
  const [pending, setPending] = useState<CaseAction['type'] | null>(null);
  const [error, setError] = useState<string>();
  const run = async (action: CaseAction, done: string, event?: AnalyticsEvent) => {
    if (pending) return false; // ignore double clicks while a request is in flight
    setPending(action.type);
    setError(undefined);
    const r = await repo.apply(c.id, action, 'gestor');
    setPending(null);
    if (!r.ok) {
      setError(r.error);
      return false;
    }
    if (event) track(event, { caseId: c.id });
    toast(done);
    return true;
  };
  return { pending, error, run, clearError: () => setError(undefined) };
}

export function CaseDetail({ id, queueOpen, onToggleQueue }: { id: string; queueOpen?: boolean; onToggleQueue?: () => void }) {
  const c = useCase(id);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => { headingRef.current?.focus(); setScrolled(false); }, [id]);
  // Opening the case reads the driver's answers: she sees two blue ticks, as when a chat is opened.
  const unseen = c ? unseenAnswers(c).length : 0;
  useEffect(() => { if (unseen) void repo.markAnswersSeen(id); }, [id, unseen]);
  // After an action the button that was pressed disappears: move focus to the new next step instead of losing it.
  const stepKey = c ? `${c.status}:${unseenUpdates(c).length}` : '';
  const prev = useRef({ id, stepKey });
  useEffect(() => {
    const changedHere = prev.current.id === id && prev.current.stepKey !== stepKey;
    prev.current = { id, stepKey };
    if (changedHere) (document.getElementById('notice-h') ?? document.getElementById('next-h'))?.focus();
  }, [id, stepKey]);

  if (!c) {
    return (
      <div className="px-4 py-6 md:px-8">
        <Link to="/console" className="inline-flex min-h-11 items-center gap-1 font-medium"><IconChevronLeft size={18} /> Cases</Link>
        <EmptyState art="not-found" className="mt-10" title={<h1 className="text-[22px] font-bold">We can’t find case {id}</h1>}>
          <p className="mt-1 text-ink-2">Check the key or go back to the cases.</p>
        </EmptyState>
      </div>
    );
  }

  return (
    <article aria-labelledby="case-h" className="flex min-h-0 flex-1 flex-col lg:flex-row">
      {/* Centre pane: what the case needs now. Scrolls on its own; the case header stays in view. */}
      <div className="min-w-0 flex-1 scrollbar-thin lg:overflow-y-auto" onScroll={(e) => setScrolled(e.currentTarget.scrollTop > 4)}>
        {/* Frosted header: the case scrolls underneath, blurred, so you keep a sense of where you are.
            Once scrolled it lifts with a soft shadow. Text on it stays ≥ 4.5:1 (canvas at 72 % + heavy blur). */}
        <div className={clsx('border-b px-4 pb-4 pt-3 transition-[box-shadow,background-color,border-color] duration-200 md:px-8 lg:sticky lg:top-0 lg:z-10',
          scrolled
            ? 'border-line/70 bg-canvas/72 shadow-[0_6px_20px_-8px_rgba(34,39,73,0.22)] backdrop-blur-xl backdrop-saturate-150'
            : 'border-line bg-canvas')}>
          <div className="mb-1 flex min-h-11 flex-wrap items-center justify-between gap-x-6">
            <Link to="/console" className={clsx(textActionCls, '-ml-3 gap-1 lg:hidden')}>
              <IconChevronLeft size={18} /> Cases
            </Link>
            <span className="hidden items-center gap-x-6 lg:flex">
              {onToggleQueue && (
                <span className="xl:hidden">
                  <TextAction icon={<IconColumns size={18} />} aria-expanded={queueOpen} onClick={onToggleQueue}>
                    {queueOpen ? 'Hide cases' : 'Show cases'}
                  </TextAction>
                </span>
              )}
              {/* Jira's breadcrumb: where this case sits, and the way back to that list. */}
              <nav aria-label="Breadcrumb">
                <ol className="flex items-center gap-1.5 text-[14px] text-ink-2">
                  <li><Link to="/console" className="rounded-[3px] hover:text-ink">Cases</Link></li>
                  <li className="flex items-center gap-1.5"><span aria-hidden="true">/</span><span aria-current="page" className="font-medium text-ink tabular">{c.id}</span></li>
                </ol>
              </nav>
            </span>
            <NextCaseLink currentId={c.id} />
          </div>
          <header className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <h1 id="case-h" ref={headingRef} tabIndex={-1} className="text-[28px] font-bold leading-9 tabular outline-none">{c.id}</h1>
            <StatusTag status={c.status} />
            <p className="text-[14px] text-ink-2">
              {vehicleTypeLabel(c.vehicle)} · {c.vehicle.plate} · {c.incident.type && INCIDENT_LABEL[c.incident.type]} · received {fmtAge(c.submittedAt ?? c.createdAt)}
            </p>
            {c.incident.emergencyCalled && <AttentionIndicator kind="hurt" className="text-[14px]">{HURT_LABEL}</AttentionIndicator>}
            {/* Below 1024 px the rail falls to the end of the page: the driver's phone comes up here, where the agent
                needs it first (they are usually on a call). From 1024 px it is the first thing in the rail. */}
            <p className="w-full text-[15px] lg:hidden"><span className="font-medium">{c.contact.name}</span> · <PhoneLink n={c.contact.phone} /></p>
          </header>
        </div>
        <div className="flex flex-col gap-4 px-4 py-5 md:px-8">
          {/* An unread notice IS the next step: one protagonist, one primary action. */}
          {unseenUpdates(c).length ? <UpdatesNotice c={c} /> : <NextStep c={c} />}
          {/* Below 1024 px the rail falls to the end of the page: the conversation comes up, right after the next step. */}
          <Messages c={c} id="msg-main" className="rounded-[var(--radius-ui)] border border-line bg-surface p-5 lg:hidden" headingClass="text-[18px]" />
          <Details c={c} />
        </div>
      </div>

      {/* Right rail: who to call, who is helping, what happened. Scrolls on its own. */}
      <aside aria-label="Case context"
        className="shrink-0 border-t border-line bg-surface px-4 py-5 scrollbar-thin md:px-6 lg:w-[360px] lg:overflow-y-auto lg:border-l lg:border-t-0">
        <Rail c={c} />
      </aside>
    </article>
  );
}

// ── Driver updates sent after the request: the manager reads and acts ───────

function UpdatesNotice({ c }: { c: Case }) {
  const pending = unseenUpdates(c);
  const [busy, setBusy] = useState<string | null>(null);
  const [fixing, setFixing] = useState<string | null>(null);
  if (!pending.length) return null;
  const name = c.contact.name.split(' ')[0];
  return (
    <section aria-labelledby="notice-h"
      className={clsx('rounded-[var(--radius-ui)] border border-line bg-surface p-5',
        pending.some((u) => u.urgent) ? 'shadow-[inset_3px_0_0_var(--color-attn-critical)]' : 'shadow-[inset_3px_0_0_var(--color-indigo)]')}>
      <h2 id="notice-h" tabIndex={-1} className="text-[20px] font-bold outline-none">Next step</h2>
      <p className="mt-1 text-ink-2">Read {name}’s {pending.length > 1 ? 'notices' : 'notice'} before anything else.</p>
      {pending.map((u) => (
        // The driver's words in the same grey block as «No arrival time yet»: what she said stands apart from the
        // instructions around it, and its actions sit inside the block.
        <div key={u.id} role="status" className="mt-4 rounded-[var(--radius-ui)] bg-[var(--color-accent-bg)] p-4">
          <p className="flex flex-wrap items-center gap-x-2 text-[15px] font-semibold">
            {u.urgent ? <AttentionIndicator kind="urgent">Urgent notice from {name}</AttentionIndicator> : <span className="font-semibold">Notice from {name}</span>}
            <span className="font-normal text-ink-2">{fmtTime(u.at)}</span>
          </p>
          <p className="mt-1 text-[18px] leading-7">“{u.text}”</p>
          {u.photoId ? <PhotoMistake c={c} updateId={u.id} photoId={u.photoId} /> : <>
          <p className="mt-1 text-[14px] text-ink-2">Changes you save show up in {name}’s tracking.</p>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <Button variant="dark" loading={busy === u.id} onClick={async () => {
              setBusy(u.id);
              await repo.markUpdateSeen(c.id, u.id);
              setBusy(null);
              track('driver_update_seen', { caseId: c.id });
            }}>Mark as read</Button>
            <Button variant="secondary" onClick={() => setFixing(u.id)}>Edit details</Button>
            <LinkButton href={`tel:${c.contact.phone.replace(/\s/g, '')}`} variant="secondary" icon={<IconPhone size={18} />}>
              Call {name}
            </LinkButton>
          </div>
          </>}
        </div>
      ))}
      <CorrectionDialog c={c} open={!!fixing} updateId={fixing ?? undefined} onClose={() => setFixing(null)} />
    </section>
  );
}

/**
 * «A photo was sent by mistake»: the agent sees it and decides. Remove it if it adds nothing; keep it if it is part
 * of the claim (an accident). Either way the notice is read and the driver sees what was done.
 */
function PhotoMistake({ c, updateId, photoId }: { c: Case; updateId: string; photoId: string }) {
  const [busy, setBusy] = useState<'remove' | 'keep' | null>(null);
  const photo = c.photos.find((p) => p.id === photoId);
  const done = async (kind: 'remove' | 'keep') => {
    setBusy(kind);
    if (kind === 'remove') await repo.removePhoto(c.id, photoId, 'gestor');
    await repo.markUpdateSeen(c.id, updateId, kind === 'remove' ? 'Photo removed' : 'Photo kept: it’s needed for the claim');
    setBusy(null);
    toast(`${c.id}: ${kind === 'remove' ? 'photo removed' : 'photo kept'}`);
  };
  return (
    <>
      {photo && <PhotoThumb photo={photo} className="mt-3 size-24 rounded-[6px]" alt={`The photo: ${PHOTO_VIEW_LABEL[photo.view]}`} />}
      <p className="mt-2 text-[13px] text-ink-2">Remove it if it adds nothing. Keep it if it’s part of the claim; {c.contact.name.split(' ')[0]} sees which.</p>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <Button variant="dark" loading={busy === 'remove'} onClick={() => done('remove')}>{photo ? 'Remove the photo' : 'Mark as read'}</Button>
        {photo && <Button variant="secondary" loading={busy === 'keep'} onClick={() => done('keep')}>Keep it</Button>}
      </div>
    </>
  );
}

/** Correct place or people after a notice or a call. Only what changed is saved and shown to the driver. */
function CorrectionDialog({ c, open, updateId, onClose }: { c: Case; open: boolean; updateId?: string; onClose: () => void }) {
  const [address, setAddress] = useState(c.location.address);
  const [reference, setReference] = useState(c.location.reference);
  const [occupants, setOccupants] = useState(c.incident.occupants ?? 1);
  const [children, setChildren] = useState(c.incident.children ?? 0);
  const [error, setError] = useState<string>();
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    if (!open) return;
    setAddress(c.location.address); setReference(c.location.reference);
    setOccupants(c.incident.occupants ?? 1); setChildren(c.incident.children ?? 0); setError(undefined);
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  const save = async () => {
    setSaving(true);
    const r = await repo.correct(c.id, { address, reference, occupants, children: Math.min(children, occupants - 1) }, updateId);
    setSaving(false);
    if (!r.ok) return setError(r.error);
    toast(`${c.id}: details corrected`);
    onClose();
  };
  return (
    <Dialog open={open} onClose={onClose} title={`Edit details of ${c.id}`}
      footer={<>
        <Button variant="secondary" onClick={onClose}>Cancel</Button>
        <Button variant="dark" loading={saving} onClick={save}>Save changes</Button>
      </>}>
      <div className="flex flex-col gap-4">
        <TextField label="Address or kilometre point" value={address} onChange={(e) => { setAddress(e.target.value); setError(undefined); }} />
        <TextField label="Landmark" optional value={reference} onChange={(e) => setReference(e.target.value)} />
        <div className="grid grid-cols-2 gap-3">
          <Select label="People" value={occupants} onChange={(e) => { setOccupants(Number(e.target.value)); setError(undefined); }}>
            {Array.from({ length: 9 }, (_, i) => i + 1).map((n) => <option key={n} value={n}>{n}</option>)}
          </Select>
          <Select label="Children in a child seat" value={Math.min(children, occupants - 1)} onChange={(e) => { setChildren(Number(e.target.value)); setError(undefined); }}>
            {Array.from({ length: occupants }, (_, i) => i).map((n) => <option key={n} value={n}>{n}</option>)}
          </Select>
        </div>
        <p className="text-[13px] text-ink-2">If you change the address, the map stops showing the previous GPS position.</p>
        {error && <p role="alert" className="text-[14px] font-medium text-danger">{error}</p>}
      </div>
    </Dialog>
  );
}

// ── Next step: only the actions the state machine allows ────────────────────

function NextStep({ c }: { c: Case }) {
  const actions = availableActions(c, 'gestor');
  const act = useCaseAction(c);
  const [confirmDone, setConfirmDone] = useState(false);
  // One primary per card: while the tow is late or has no time, sending the time is the job; completing steps back.
  const towLate = isTowLate(c, useNow(15_000)) || ((c.status === 'assigned' || c.status === 'en_route') && !c.assignment?.eta);

  return (
    <section aria-labelledby="next-h" className="rounded-[var(--radius-ui)] border border-line bg-surface p-5 shadow-[inset_3px_0_0_var(--color-indigo)]">
      <h2 id="next-h" tabIndex={-1} className="text-[20px] font-bold outline-none">{FINAL_STATUSES.includes(c.status) ? 'Case closed' : 'Next step'}</h2>
      {/* No icon: the status tag above already says where the case is. One column, sub-sections hang from the title. */}
      <div>
      <Deadline c={c} />

      {c.status === 'submitted' && (
        <>
          <p className="mt-1 text-[15px]">Nobody has reviewed this case yet. When you start the review, the driver’s phone shows “In review” too.</p>
          <div className={ACTION_ROW}>
            <Button variant="dark" className={ROW_BTN} loading={act.pending === 'start_review'}
              onClick={() => act.run({ type: 'start_review' }, `${c.id}: review started`)}>
              Start review
            </Button>
            <CancelCase c={c} asButton end />
          </div>
        </>
      )}

      {c.status === 'reviewing' && (
        <div className="mt-4 flex max-w-[560px] flex-col">
          <AssignForm c={c} act={act} />
          <NoProvider c={c} />
          <AskDriver c={c} act={act} />
        </div>
      )}

      {c.status === 'needs_information' && (
        <div className="mt-1 text-[15px]">
          <p>Waiting for a reply since {fmtTime(openClarification(c)?.requestedAt ?? c.updatedAt)}.</p>
          <p className="mt-2 rounded-[var(--radius-ui)] bg-[var(--color-accent-bg)] p-3"><span className="font-semibold">Question sent:</span> {openClarification(c)?.message}</p>
          <p className="mt-2 text-ink-2">When {c.contact.name.split(' ')[0]} replies, the case goes back to “In review”.</p>
        </div>
      )}

      {c.status === 'assigned' && (
        <>
          <p className="mt-1 text-[15px]">{c.assignment?.providerName} has the job. Confirm when the {helpNoun(c)} has set off.</p>
          <div className={ACTION_ROW}>
            <Button variant={towLate ? "secondary" : "dark"} className={ROW_BTN} loading={act.pending === "mark_en_route"}
              onClick={() => act.run({ type: 'mark_en_route' }, `${c.id}: ${helpNoun(c)} on its way`, 'assistance_en_route')}>
              Mark as on its way
            </Button>
            <ReviseEta c={c} inline />
            <CancelCase c={c} asButton end />
          </div>
          <ReviseEta c={c} />
        </>
      )}

      {c.status === 'en_route' && (
        <>
          {/* In production the arrival is automatic (the truck enters a radius around her); here the agent marks it
              when the provider calls. Completing comes after, only once the tow is there. */}
          <p className="mt-1 text-[15px]">When the provider tells you the {helpNoun(c)} is with {c.contact.name.split(' ')[0]}, mark it as arrived.</p>
          <ReviseEta c={c} />
          <div className={ACTION_ROW}>
            <Button variant={towLate ? 'secondary' : 'dark'} className={ROW_BTN} loading={act.pending === 'mark_on_scene'}
              onClick={() => act.run({ type: 'mark_on_scene' }, `${c.id}: ${helpNoun(c)} arrived`, 'tow_on_scene')}>
              Mark as arrived
            </Button>
            <ReviseEta c={c} inline />
            <CancelCase c={c} asButton end />
          </div>
        </>
      )}

      {c.status === 'on_scene' && (
        <>
          <p className="mt-1 text-[15px]">The {helpNoun(c)} is with {c.contact.name.split(' ')[0]}. When the provider confirms the job is done, close the case.</p>
          <div className={ACTION_ROW}>
            <Button variant="dark" className={ROW_BTN} onClick={() => setConfirmDone(true)}>Complete the service</Button>
            <CancelCase c={c} asButton end />
          </div>
          <Dialog open={confirmDone} onClose={() => setConfirmDone(false)} title={`Complete ${c.id}?`}
            footer={
              <>
                <Button variant="secondary" onClick={() => setConfirmDone(false)}>Cancel</Button>
                <Button variant="dark" loading={act.pending === 'complete'}
                  onClick={async () => { if (await act.run({ type: 'complete' }, `${c.id}: completed`, 'case_completed')) setConfirmDone(false); }}>
                  Yes, complete
                </Button>
              </>
            }>
            The driver’s tracking will show “Completed” and the case will be closed. This can’t be undone.
          </Dialog>
        </>
      )}

      {c.status === 'completed' && <p className="mt-1 text-[15px]">The service is complete. Nothing else to do here.</p>}
      {/* The next case is already offered at the top of the page; not repeated here. */}
      {c.status === 'cancelled' && c.cancellation && (
        <p className="mt-1 text-[15px]">
          {c.cancellation.by === 'conductor' ? `${c.contact.name.split(' ')[0]} no longer needs help` : c.cancellation.onBehalf ? `Cancelled by the agent at ${c.contact.name.split(' ')[0]}’s request` : 'Cancelled by the agent'}: “{c.cancellation.reason}”.
          {c.cancellation.by === 'conductor' && c.cancellation.afterAssignment && c.assignment && ` Let ${c.assignment.providerName} know so they don’t go.`}
        </p>
      )}
      {c.status === 'cancelled' && <ReopenCase c={c} />}
      {/* One row per step (16l): the primary action, then what is sometimes needed («Change arrival time»), and
          «Cancel the service» at the far right, away from the primary. With a form (review) or a wait, Cancel stays
          in a quiet row of its own under it. */}
      {(c.status === 'reviewing' || c.status === 'needs_information') && (
        <div className="mt-4 flex flex-wrap items-center justify-center gap-x-6 border-t border-line pt-2 sm:justify-end">
          <CancelCase c={c} asButton end />
        </div>
      )}

      {actions.length === 0 && c.status !== 'needs_information' && !FINAL_STATUSES.includes(c.status) && (
        <p className="mt-1 text-ink-2">No actions available in this status.</p>
      )}

      {act.error && <Notice tone="error" className="mt-4" title="The change wasn’t applied">{act.error}</Notice>}
      </div>
    </section>
  );
}


/** Service target for the step this case is waiting on, as the driver also sees it. */
function Deadline({ c }: { c: Case }) {
  const now = useNow(15_000);
  const d = nextStepDeadline(c);
  if (!d) return null;
  const late = now > d.dueAt;
  const due = fmtTime(new Date(d.dueAt).toISOString());
  return (
    <p className="mt-1 text-[14px] text-ink-2">
      {/* The same words as the inbox: «Set-off 43 min overdue», then when it was due and the target. */}
      {late
        ? <><AttentionIndicator kind="overdue" className="mr-2 align-[-2px]">{STEP_NAME[d.step]} {fmtLate(now - d.dueAt)} overdue</AttentionIndicator>due <span className="font-semibold text-ink tabular">{due}</span></>
        : <>{STEP_NAME[d.step]} due by <span className="font-semibold text-ink tabular">{due}</span></>}
      {' '}· target {d.targetMin} min
    </p>
  );
}

type Act = ReturnType<typeof useCaseAction>;

function AssignForm({ c, act }: { c: Case; act: Act }) {
  const [provider, setProvider] = useState('');
  const taxiHint = taxiSuggested(c);
  const [taxi, setTaxi] = useState(taxiHint.suggested);
  const [taxiCo, setTaxiCo] = useState(() => taxiCompany(c.id));
  const [eta, setEta] = useState('');
  const chosen = PROVIDER_LIST.find((x) => x.id === provider);
  const [errors, setErrors] = useState<{ provider?: string; eta?: string }>({});

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const errs: typeof errors = {};
    if (!provider) errs.provider = 'Choose a provider.';
    const mins = eta.trim() ? Number(eta) : null;
    if (mins != null && (!Number.isInteger(mins) || mins < 5 || mins > 240)) errs.eta = 'Enter a whole number between 5 and 240, or leave it empty.';
    setErrors(errs);
    if (Object.keys(errs).length) return;
    const p = PROVIDERS.find((x) => x.id === provider)!;
    await act.run({ type: 'assign', providerId: p.id, providerName: p.name, etaMinutes: mins, taxi, taxiCompany: taxi ? taxiCo : undefined }, `${c.id}: assigned to ${p.name}${taxi ? `, with a taxi` : ''}`, 'assistance_assigned');
  };

  return (
    <form onSubmit={submit} noValidate aria-labelledby="assign-h" className="flex flex-col gap-3">
      <h3 id="assign-h" className="font-sans text-[16px] font-semibold">Assign a provider</h3>
      {c.photos.length === 0 && <p className="text-[14px] text-ink-2">No photos. They aren’t needed to assign.</p>}
      <Select label="Provider" value={provider} error={errors.provider}
        onChange={(e) => {
          const id = e.target.value;
          // Prefill the provider's own estimate unless the manager already typed one of their own.
          const prev = providerEstimate(provider, c.id);
          if (!eta || (prev != null && eta === String(prev))) setEta(id ? String(providerEstimate(id, c.id) ?? '') : '');
          setProvider(id);
          if (id) setErrors((x) => ({ ...x, provider: undefined }));
        }}
        hint="Providers in the Solana Mutual network, with the vehicle each sends for this case.">
        <option value="" disabled>Choose a provider</option>
        {PROVIDERS.map((p) => <option key={p.id} value={p.id}>{p.name} · {crewFor(p.id, c)?.truckType ?? 'Tow'} · about {providerEstimate(p.id, c.id)} min</option>)}
      </Select>
      {c.vehicle.type === 'motorbike' && <p className="-mt-1 text-[14px] font-medium">Motorbike: ask for a truck that can carry motorbikes (with wheel chocks).</p>}
      {c.vehicle.type === 'van' && <p className="-mt-1 text-[14px] font-medium">Van: check its weight with the provider; a light flatbed may not take it.</p>}
      {/* Assigning is a phone call first: the dispatch confirms they take the job and who goes. */}
      {chosen && (
        <p className="-mt-1 text-[14px]">Call {chosen.name} to confirm they take it: <PhoneLink n={chosen.phone} />
          {c.incident.canContinue !== 'si' && <span className="block text-ink-2">Where to: {c.contact.name.split(' ')[0]} agrees it with the tow driver on arrival; nearest suitable workshop by default{c.policy.coverage ? ` (cover up to ${c.policy.coverage.towKm} km)` : ''}.</span>}
        </p>
      )}
      <TextField label="Estimated arrival, in minutes" optional inputMode="numeric" value={eta} onChange={(e) => { setEta(e.target.value); setErrors((x) => ({ ...x, eta: undefined })); }}
        error={errors.eta} hint={provider ? 'This is the provider’s estimate. Change it if they told you otherwise.' : 'Choosing a provider fills in their estimate. If you leave it empty, it shows “To be confirmed”.'} />
      <div>
        {c.policy.coverage && !policyActive(c.policy) && (
          <p className="mb-2 text-[14px] font-medium text-danger">The policy expired on {c.policy.validUntil.split('-').reverse().join('/')}. Confirm cover before assigning.</p>
        )}
        {/* A taxi only when the tow truck's cab can't take everyone (more than 2, or children who need a seat). */}
        {taxiHint.suggested
          ? <p className="mb-2 text-[14px] font-medium">{taxiHint.reason}</p>
          : <p className="mb-1 text-[14px] text-ink-2">{occupantsLabel(c)}: {helpNoun(c) === 'tow' ? 'they fit in the tow truck’s cab' : 'the car is fixed on the spot'}, so no taxi is needed.</p>}
        <label className="flex min-h-11 cursor-pointer items-center gap-3">
          <input type="checkbox" checked={taxi} onChange={(e) => setTaxi(e.target.checked)} className="size-5 accent-[var(--color-indigo)]" />
          <span className="text-[15px]">{taxiHint.suggested ? `Also send a ${taxiLabel(c).replace(/^Taxi/, 'taxi')}` : 'Send a taxi anyway'}</span>
        </label>
        {taxi && (
          <div className="mt-2 flex flex-col gap-2">
            <Select label="Taxi company" value={taxiCo} onChange={(e) => setTaxiCo(e.target.value)}>
              {TAXI_COMPANIES.map((t) => <option key={t.name} value={t.name}>{t.name}</option>)}
            </Select>
            <p className="text-[14px]">{seatsNeeded(c) > 0 ? `Book it by phone, with ${seatsNeeded(c) === 1 ? 'the child seat' : `${seatsNeeded(c)} child seats`}:` : 'Book it by phone:'} <PhoneLink n={taxiPhone(taxiCo)!} /></p>
          </div>
        )}
        {c.policy.coverage && taxi && !c.policy.coverage.taxi && (
          <p className="mt-1 text-[14px] text-ink-2">This customer’s policy doesn’t include a taxi: it will be outside the cover.</p>
        )}
      </div>
      <Button type="submit" variant="dark" className="self-start" loading={act.pending === 'assign'}>Assign provider</Button>
    </form>
  );
}

/** Asking the driver is the exception, not a second form competing with «Assign». */
function AskDriver({ c, act }: { c: Case; act: Act }) {
  const [open, setOpen] = useState(false);
  // «Ask … a question» in the Messages rail opens this form, in the step where the action lives.
  useEffect(() => {
    const on = () => {
      setOpen(true);
      requestAnimationFrame(() => {
        const el = document.getElementById('clar-h');
        el?.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
        (el?.closest('form')?.querySelector('textarea') as HTMLTextAreaElement | null)?.focus({ preventScroll: true });
      });
    };
    window.addEventListener('alligo:ask-driver', on);
    return () => window.removeEventListener('alligo:ask-driver', on);
  }, []);
  // Asking starts from Messages («Ask … a question»), the only place it is offered; the form opens here.
  if (!open) return null;
  return <div className="mt-4 border-t border-line pt-4"><ClarifyForm c={c} act={act} onCancel={() => setOpen(false)} /></div>;
}

/** The most urgent open case after this one, so the agent doesn't have to go back to the list to choose. */
function NextCaseLink({ currentId, prominent }: { currentId: string; prominent?: boolean }) {
  const all = useCases();
  const next = all.filter((x) => x.id !== currentId && !['draft', 'completed', 'cancelled'].includes(x.status)).sort(byUrgency)[0];
  if (!next) return prominent ? <p className="mt-3 text-[15px] text-ink-2">No other open cases.</p> : null;
  return (
    <Link to={`/console/${next.id}`} className={clsx(textActionCls, 'gap-1', prominent && 'mt-3')}>
      Next most urgent: <span className="tabular">{next.id}</span> <IconChevronRight size={18} />
    </Link>
  );
}

function ClarifyForm({ c, act, onCancel }: { c: Case; act: Act; onCancel?: () => void }) {
  const [msg, setMsg] = useState('');
  const [error, setError] = useState<string>();

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (msg.trim().length < 5) return setError('Write exactly what you need to know.');
    const ok = await act.run({ type: 'request_information', message: msg }, `${c.id}: question sent`, 'clarification_requested');
    if (ok) setMsg('');
  };

  return (
    <form onSubmit={submit} noValidate aria-labelledby="clar-h" className="flex flex-col gap-3">
      <h3 id="clar-h" className="font-sans text-[16px] font-semibold">Ask {c.contact.name.split(' ')[0]} a question</h3>
      <TextArea label="Question" rows={3} value={msg} counter={MAX_MESSAGE} error={error}
        hint={`One specific question. It appears in the tracking on ${c.contact.name.split(' ')[0]}’s phone.`}
        onChange={(e) => { setMsg(e.target.value); if (error) setError(undefined); }} />
      <div>
        <p className="mb-1.5 text-[13px] text-ink-2" id="quick-h">Common questions</p>
        <ul aria-labelledby="quick-h" className="flex flex-wrap gap-1.5">
          {QUICK_QUESTIONS.map((q) => (
            <li key={q}>
              <button type="button" onClick={() => { setMsg(q); setError(undefined); }}
                className="min-h-11 rounded-[var(--radius-ui)] border border-line bg-surface px-3 py-1.5 text-left text-[13px] hover:bg-hover active:bg-pressed">
                {q}
              </button>
            </li>
          ))}
        </ul>
      </div>
      <div className="flex flex-wrap items-center gap-x-6">
        <Button type="submit" variant="secondary" loading={act.pending === 'request_information'}>Ask the question</Button>
        {onCancel && <TextAction onClick={onCancel}>Don’t ask</TextAction>}
      </div>
    </form>
  );
}

// ── Case information ─────────────────────────────────────────────────────────

function Panel({ title, children, aside }: { title: string; children: ReactNode; aside?: ReactNode }) {
  return (
    <section className="rounded-[var(--radius-ui)] border border-line bg-surface p-5">
      <div className="mb-2 flex items-center justify-between gap-2">
        <h2 className="text-[18px] font-bold">{title}</h2>
        {aside}
      </div>
      {children}
    </section>
  );
}

const SOURCE_LABEL = { manual: 'Typed by the driver', geolocation: 'Phone GPS position', demo: 'Shared location', gestor: 'Edited by the agent' } as const;

function Details({ c }: { c: Case }) {
  const [zoom, setZoom] = useState<PhotoRef | null>(null);
  const now = useNow(c.status === 'en_route' || !!c.assignment?.taxi ? 1_000 : 30_000);
  const tow = towStatus(c, now);
  const taxi = taxiStatus(c, now);
  const [fixing, setFixing] = useState(false);
  return (
    <>
      <Panel title="Location" aside={canSendUpdate(c) && (
          <TextAction icon={<IconEdit size={18} />} onClick={() => setFixing(true)} aria-label="Edit location">
            Edit
          </TextAction>
        )}>
          <p className="flex items-start gap-2 font-medium"><IconPin size={18} className="mt-1 shrink-0" />{c.location.address}</p>
          {c.location.reference && <p className="mt-1 text-[15px]">Landmark: {c.location.reference}</p>}
          <p className="mt-1 text-[13px] text-ink-2">
            {SOURCE_LABEL[c.location.source]}
            {c.location.coords && ` · ${c.location.coords.lat.toFixed(5)}, ${c.location.coords.lng.toFixed(5)}`}
          </p>
          {c.location.coords && (
            <TowMap driver={c.location.coords} here={c.status === 'on_scene'} truck={c.status === 'en_route' || c.status === 'on_scene' ? tow.truck : undefined} start={tow.start} route={tow.route} ahead={tow.ahead} taxi={taxi?.taxi} taxiAhead={taxi?.ahead}
              className="mt-3 h-56 w-full rounded-[6px] border border-line" label="Map with the driver’s position" />
          )}
      </Panel>

      <Panel title="Problem">
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-[15px]">
          <dt className="text-ink-2">Type</dt><dd className="font-medium">{c.incident.type && INCIDENT_LABEL[c.incident.type]}</dd>
          <dt className="text-ink-2">Needs</dt><dd className="font-medium">{c.incident.canContinue && CAN_CONTINUE_LABEL[c.incident.canContinue]}</dd>
          <dt className="text-ink-2">People</dt><dd className="font-medium">{occupantsLabel(c)}</dd>
          <dt className="text-ink-2">Description</dt><dd>{c.incident.description}</dd>
        </dl>
      </Panel>

      <Panel title={`Photos (${c.photos.length})`}>
        {c.photos.length ? (
          <ul className="grid grid-cols-[repeat(auto-fill,minmax(120px,1fr))] gap-2">
            {c.photos.map((p) => (
              <li key={p.id}>
                <button onClick={() => setZoom(p)} className="group block w-full rounded-[6px] text-left" aria-label={`Enlarge photo: ${PHOTO_VIEW_LABEL[p.view]}`}>
                  <PhotoThumb photo={p} className="aspect-[4/3] w-full rounded-[6px] transition-[filter,outline-color] outline outline-2 outline-transparent group-hover:outline-control-hover group-hover:brightness-95" />
                  <span className="mt-1 block text-[13px] text-ink-2">{PHOTO_VIEW_LABEL[p.view]}</span>
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-[15px] text-ink-2">{['submitted', 'reviewing', 'needs_information'].includes(c.status) ? 'No photos. They aren’t needed to assign a provider.' : 'No photos.'}</p>
        )}
        <Dialog open={!!zoom} onClose={() => setZoom(null)} title={zoom ? PHOTO_VIEW_LABEL[zoom.view] : ''}
          footer={<Button variant="secondary" onClick={() => setZoom(null)}>Close</Button>}>
          {zoom && <PhotoThumb photo={zoom} className="w-full rounded-[6px]" />}
        </Dialog>
      </Panel>

      <Panel title="Vehicle and policy">
          {c.vehicle.photo && (
            <img src={`./${c.vehicle.photo}`} alt={`${c.vehicle.make} ${c.vehicle.model} ${c.vehicle.color.toLowerCase()}`}
              className="mb-3 aspect-[3/2] w-full max-w-[280px] object-contain" />
          )}
          <p className="font-medium">{vehicleTypeLabel(c.vehicle)} · {c.vehicle.make} {c.vehicle.model} · {c.vehicle.color} · {c.vehicle.year}</p>
          <p className="tabular">{c.vehicle.plate}</p>
          <p className="mt-1 text-[14px] text-ink-2">{c.policy.insurer} · policy <span className="tabular">{c.policy.number}</span></p>
          {c.policy.coverage && <div className="mt-3 border-t border-line pt-3"><CoverageSummary policy={c.policy} compact /></div>}
        </Panel>
      <CorrectionDialog c={c} open={fixing} onClose={() => setFixing(false)} />
    </>
  );
}


/** Right rail: context the agent glances at while acting. Plain sections, no cards. */
function Rail({ c }: { c: Case }) {
  const providerPhone = PROVIDER_LIST.find((p) => p.id === c.assignment?.providerId)?.phone;
  const taxiCo = c.assignment?.taxiCompany ?? taxiCompany(c.id);
  return (
    <div className="flex flex-col gap-6">
      {/* Every value says who or what it is: an agent reads this while on the phone with one of them. */}
      <section aria-labelledby="contact-h" className="hidden lg:block">
        <h2 id="contact-h" className="text-[16px] font-bold">Driver</h2>
        <dl className={DL}>
          <dt className="text-ink-2">Name</dt><dd className="font-medium">{c.contact.name}</dd>
          <dt className="text-ink-2">Phone</dt><dd><PhoneLink n={c.contact.phone} /></dd>
        </dl>
      </section>
      <Messages c={c} id="msg-rail" className="hidden border-t border-line pt-5 lg:block" />
      {/* Below lg the rail starts here, under its own top border: no second divider. */}
      <section aria-labelledby="assist-h" className="border-line lg:border-t lg:pt-5">
        <h2 id="assist-h" className="text-[16px] font-bold">Assistance</h2>
        {c.assignment ? (
          <>
            <dl className={DL}>
              <dt className="text-ink-2">Company</dt><dd className="font-medium">{c.assignment.providerName}</dd>
              {providerPhone && <><dt className="text-ink-2">Dispatch</dt><dd><PhoneLink n={providerPhone} /></dd></>}
              {c.assignment.crew && <>
                <dt className="text-ink-2">{helpNoun(c) === 'tow' ? 'Tow driver' : 'Mechanic'}</dt><dd>{c.assignment.crew.driverName}</dd>
                <dt className="text-ink-2">Phone</dt><dd><PhoneLink n={CREW_RELAY_PHONE} /><span className="block text-[13px] text-ink-2">Relay line</span></dd>
                <dt className="text-ink-2">Vehicle</dt><dd>{c.assignment.crew.truckType} · <span className="tabular whitespace-nowrap">{c.assignment.crew.truckPlate}</span></dd>
              </>}
              <dt className="text-ink-2">Arrival</dt><dd className="tabular">{c.assignment.eta ? `Around ${fmtTime(c.assignment.eta)}` : 'To be confirmed'}</dd>
            </dl>
            {c.assignment.taxi && (
              <section aria-labelledby="taxi-h" className="mt-4">
                <h3 id="taxi-h" className="text-[15px] font-bold">Taxi</h3>
                <dl className={DL}>
                  <dt className="text-ink-2">Company</dt><dd className="font-medium">{taxiCo}</dd>
                  {taxiPhone(taxiCo) && <><dt className="text-ink-2">Bookings</dt><dd><PhoneLink n={taxiPhone(taxiCo)!} /></dd></>}
                  <dt className="text-ink-2">Driver’s phone</dt><dd><PhoneLink n={TAXI_RELAY_PHONE} /><span className="block text-[13px] text-ink-2">Relay line</span></dd>
                  <dt className="text-ink-2">Passengers</dt><dd>{occupantsLabel(c)}</dd>
                </dl>
              </section>
            )}
            {c.rating && (
              <p className="mt-3 border-t border-line pt-2 text-[15px]">
                <span className="font-semibold">Rating:</span> {RATING_LABEL[c.rating.score]} ({c.rating.score}/5)
                {c.rating.comment && <span className="block text-ink-2">“{c.rating.comment}”</span>}
              </p>
            )}
            <p className="mt-2 text-[13px] text-ink-2">Assigned {fmtDateTime(c.assignment.assignedAt)}</p>
          </>
        ) : (
          <p className="mt-1 text-[15px] text-ink-2">Not assigned yet.</p>
        )}
      </section>
      <div className="border-t border-line pt-5"><Timeline c={c} /></div>
    </div>
  );
}

/**
 * The conversation with the driver, in one thread: questions, answers and notices, oldest first.
 * Read-only here; writing stays where the action is (Next step), so this only offers the way there.
 */
function Messages({ c, id, className, headingClass = 'text-[16px]' }: { c: Case; id: string; className: string; headingClass?: string }) {
  const name = c.contact.name.split(' ')[0];
  const canAsk = availableActions(c, 'gestor').includes('request_information');
  const count = messageThread(c).length;
  // The red counter means «unread»: the driver's notices and answers the agent hasn't opened, never the agent's own question.
  const unread = messageThread(c).filter((m) => m.author === 'conductor' && !m.seenAt).length;
  return (
    <section aria-labelledby={id} className={className}>
      <h2 id={id} className={clsx(headingClass, 'font-bold')}><span className="inline-flex items-center gap-2">Messages{unread > 0 && <Counter n={unread} label={unread === 1 ? 'unread message' : 'unread messages'} />}</span></h2>
      {count === 0 && <p className="mt-1 text-[15px] text-ink-2">No messages yet. Questions you ask and notices from {name} appear here.</p>}
      <MessageThread c={c} audience="manager" className="mt-3" />
      {canAsk && (
        <TextAction className="mt-2" onClick={() => window.dispatchEvent(new Event('alligo:ask-driver'))}>Ask {name} a question</TextAction>
      )}
    </section>
  );
}

function RoleAvatar({ role }: { role: Case['timeline'][number]['role'] }) {
  const cls = role === 'gestor' ? 'bg-indigo text-white' : role === 'conductor' ? 'bg-indigo-soft text-indigo' : 'bg-soft text-ink-2';
  const icon = role === 'gestor' ? <IconHeadset size={15} /> : role === 'conductor' ? <IconCar size={15} /> : <IconClock size={15} />;
  return <span aria-hidden="true" className={clsx('relative z-[1] flex size-7 shrink-0 items-center justify-center rounded-full', cls)}>{icon}</span>;
}

function Timeline({ c }: { c: Case }) {
  useNow(); // keep relative labels fresh
  const events = [...c.timeline].reverse();
  return (
    <section aria-labelledby="tl-h">
      <h2 id="tl-h" className="text-[16px] font-bold">Timeline</h2>
      <p className="text-[13px] text-ink-2">Who changed what and when. Newest first.</p>
      {/* Each entry carries who did it: an avatar (same icons as the start screen) plus the name or role,
          so driver and agent read apart at a glance. Colour is never the only cue. */}
      <ol className="mt-4 flex flex-col">
        {events.map((e, i) => (
          <li key={e.id} className="relative flex gap-3 pb-4 last:pb-0">
            {i < events.length - 1 && <span aria-hidden="true" className="absolute bottom-0 left-[13px] top-7 w-px bg-line" />}
            <RoleAvatar role={e.role} />
            <div className="min-w-0 flex-1">
              <p className="text-[13px] text-ink-2">
                <span className="font-semibold text-ink">{e.role === 'conductor' ? `${c.contact.name.split(' ')[0]} · Driver` : ROLE_LABEL[e.role]}</span>
                {' · '}<time dateTime={e.at}>{fmtDateTime(e.at)}</time>
              </p>
              <p className="text-[15px]">{e.text}</p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}

/** Next step: the main action, then «Cancel the service» as red text beside it (never a second button). */
// Phones: the primary takes the width and what is left on the line under it is centred under it.
const ACTION_ROW = 'mt-3 flex flex-wrap items-center gap-2 max-sm:justify-center';
// Phones: the primary takes the full width; the quiet actions share the line under it.
const ROW_BTN = 'max-sm:basis-full';

const DL = 'mt-2 grid grid-cols-[104px_1fr] gap-x-3 gap-y-1.5 text-[15px] leading-6';
/** Masked relay numbers: the agent calls through the insurer's line, as the driver does. */
function PhoneLink({ n }: { n: string }) {
  return <a href={telHref(n)} className="tabular underline underline-offset-2"><IconPhone size={16} className="mr-1.5 inline-block align-[-2px]" />{n}</a>;
}
