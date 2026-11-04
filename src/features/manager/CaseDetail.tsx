import clsx from 'clsx';
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { availableActions, FINAL_STATUSES, MAX_MESSAGE, openClarification } from '../../domain/machine';
import { CancelCase, NoProvider, ReviseEta } from './CaseOps';
import { CAN_CONTINUE_LABEL, INCIDENT_LABEL, PHOTO_VIEW_LABEL, ROLE_LABEL } from '../../domain/labels';
import { PROVIDERS } from '../../domain/seed';
import { providerEstimate } from '../../domain/providers';
import { RATING_LABEL } from '../../domain/rating';
import type { Case, CaseAction, CaseStatus, PhotoRef } from '../../domain/types';
import { nextStepDeadline } from '../../domain/sla';
import { towStatus } from '../../domain/tow';
import { TowMap } from '../driver/TowMap';
import { occupantsLabel, taxiLabel, taxiSuggested } from '../../domain/occupants';
import { policyActive } from '../../domain/policy';
import { canSendUpdate, unseenUpdates } from '../../domain/updates';
import { CoverageSummary } from '../../ui/Coverage';
import { track, type AnalyticsEvent } from '../../lib/analytics';
import { Link } from '../../lib/router';
import { fmtAge, fmtDateTime, fmtTime } from '../../lib/time';
import { useNow } from '../../lib/useNow';
import { repo, useCase } from '../../state/cases';
import { IconCar, IconChevronLeft, IconClock, IconEdit, IconHeadset, IconPhone, IconPin, IconTruck } from '../../ui/icons';
import { AlertText, Button, Dialog, LinkButton, Notice, Select, StatusTag, TextAction, TextArea, TextField, textActionCls } from '../../ui/primitives';
import { PhotoThumb } from '../../ui/PhotoThumb';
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

export function CaseDetail({ id, showBack }: { id: string; showBack: boolean }) {
  const c = useCase(id);
  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => { headingRef.current?.focus(); }, [id]);

  if (!c) {
    return (
      <div>
        <Link to="/console" className="inline-flex min-h-11 items-center gap-1 font-medium"><IconChevronLeft size={18} /> Requests</Link>
        <h1 className="mt-2 text-[24px] font-bold">We can’t find case {id}</h1>
        <p className="mt-1 text-ink-2">Check the ID or go back to the inbox.</p>
      </div>
    );
  }

  return (
    <article aria-labelledby="case-h">
      {showBack && (
        <Link to="/console" className={clsx(textActionCls, 'mb-1 gap-1')}>
          <IconChevronLeft size={18} /> Requests
        </Link>
      )}
      <header className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <h1 id="case-h" ref={headingRef} tabIndex={-1} className="text-[28px] font-bold leading-9 tabular outline-none">{c.id}</h1>
        <StatusTag status={c.status} />
        <p className="text-[14px] text-ink-2">
          {c.vehicle.plate} · {c.incident.type && INCIDENT_LABEL[c.incident.type]} · received {fmtAge(c.submittedAt ?? c.createdAt)}
        </p>
      </header>

      <div className="mt-5 grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(320px,380px)]">
        <div className="flex min-w-0 flex-col gap-4">
          <UpdatesNotice c={c} />
          <NextStep c={c} />
          <Details c={c} />
        </div>
        <Timeline c={c} />
      </div>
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
    <section aria-label={`Notices from ${name}`} className="flex flex-col gap-2">
      {pending.map((u) => (
        <div key={u.id} role="status"
          className={clsx('rounded-[var(--radius-ui)] p-4', u.urgent ? 'bg-[var(--color-alert-bg)]' : 'bg-[var(--color-info-bg)]')}>
          <p className="flex flex-wrap items-center gap-x-2 text-[14px] font-semibold">
            {u.urgent ? <AlertText>Urgent notice · the tow is on its way</AlertText> : <span>Notice from {name}</span>}
            <span className="font-normal text-ink-2">{fmtTime(u.at)}</span>
          </p>
          <p className="mt-1 text-[16px]">“{u.text}”</p>
          <p className="mt-1 text-[13px] text-ink-2">If the location or the people change, edit the details: {name} will see it in her tracking. Let the provider know too if one is assigned.</p>
          <div className="mt-3 flex flex-wrap gap-2">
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
        </div>
      ))}
      <CorrectionDialog c={c} open={!!fixing} updateId={fixing ?? undefined} onClose={() => setFixing(null)} />
    </section>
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
        <Button variant="primary" loading={saving} onClick={save}>Save changes</Button>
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

  return (
    <section aria-labelledby="next-h" className="rounded-[var(--radius-ui)] border-2 border-indigo bg-surface p-5">
      <h2 id="next-h" className="text-[20px] font-bold">Next step</h2>
      {/* No icon: the status tag above already says where the case is. One column, sub-sections hang from the title. */}
      <div>
      <Deadline c={c} />

      {c.status === 'submitted' && (
        <>
          <p className="mt-1 text-[15px]">Nobody has reviewed this request yet. When you start the review, the phone shows “We’re reviewing your request”.</p>
          <Button variant="primary" className="mt-3" loading={act.pending === 'start_review'}
            onClick={() => act.run({ type: 'start_review' }, `Review started on ${c.id}`)}>
            Start review
          </Button>
        </>
      )}

      {c.status === 'reviewing' && (
        <div className="mt-4 grid gap-6 lg:grid-cols-2 lg:gap-8">
          <div className="flex flex-col"><AssignForm c={c} act={act} /><NoProvider c={c} /></div>
          <div className="border-t border-line pt-5 lg:border-l lg:border-t-0 lg:pl-8 lg:pt-0"><ClarifyForm c={c} act={act} /></div>
        </div>
      )}

      {c.status === 'needs_information' && (
        <div className="mt-1 text-[15px]">
          <p>Waiting for a reply since {fmtTime(openClarification(c)?.requestedAt ?? c.updatedAt)}.</p>
          <p className="mt-2 rounded-[var(--radius-ui)] bg-soft p-3"><span className="font-semibold">Question sent:</span> {openClarification(c)?.message}</p>
          <p className="mt-2 text-ink-2">When she replies, the case goes back to “In review”.</p>
        </div>
      )}

      {c.status === 'assigned' && (
        <>
          <p className="mt-1 text-[15px]">{c.assignment?.providerName} has the job. Confirm when the provider has set off.</p>
          <Button variant="primary" className="mt-3" icon={<IconTruck />} loading={act.pending === 'mark_en_route'}
            onClick={() => act.run({ type: 'mark_en_route' }, `${c.id}: help on the way`, 'assistance_en_route')}>
            Mark help as on the way
          </Button>
          <ReviseEta c={c} />
        </>
      )}

      {c.status === 'en_route' && (
        <>
          <p className="mt-1 text-[15px]">When the provider confirms the job is done, close the case.</p>
          <ReviseEta c={c} />
          <Button variant="primary" className="mt-3" onClick={() => setConfirmDone(true)}>Complete the service</Button>
          <Dialog open={confirmDone} onClose={() => setConfirmDone(false)} title={`Complete ${c.id}?`}
            footer={
              <>
                <Button variant="secondary" onClick={() => setConfirmDone(false)}>Cancel</Button>
                <Button variant="primary" loading={act.pending === 'complete'}
                  onClick={async () => { if (await act.run({ type: 'complete' }, `${c.id} completed`, 'case_completed')) setConfirmDone(false); }}>
                  Yes, complete
                </Button>
              </>
            }>
            The tracking will show “Service completed” and the case will be closed. This can’t be undone.
          </Dialog>
        </>
      )}

      {c.status === 'completed' && <p className="mt-1 text-[15px]">Case closed. No further actions.</p>}
      {c.status === 'cancelled' && c.cancellation && (
        <p className="mt-1 text-[15px]">
          {c.cancellation.by === 'conductor' ? `${c.contact.name.split(' ')[0]} no longer needs help` : 'Cancelled by the agent'}: “{c.cancellation.reason}”.
          {c.cancellation.by === 'conductor' && c.cancellation.afterAssignment && c.assignment && ` Let ${c.assignment.providerName} know so they don’t go.`}
        </p>
      )}
      {/* Secondary actions: one quiet row under the primary one, same style and spacing in every status. */}
      {!FINAL_STATUSES.includes(c.status) && (
        <div className="mt-4 flex flex-wrap items-center gap-x-6 border-t border-line pt-2">
          {(c.status === 'assigned' || c.status === 'en_route') && <ReviseEta c={c} inline />}
          <CancelCase c={c} />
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

const DEADLINE_LABEL: Partial<Record<CaseStatus, string>> = { reviewing: 'Start review', assigned: 'Assign', en_route: 'Provider sets off' };

/** Service target for the step this case is waiting on, as the driver also sees it. */
function Deadline({ c }: { c: Case }) {
  const now = useNow(15_000);
  const d = nextStepDeadline(c);
  if (!d) return null;
  const late = now > d.dueAt;
  const due = fmtTime(new Date(d.dueAt).toISOString());
  return (
    <p className="mt-1 text-[14px] text-ink-2">
      {late && <AlertText className="mr-2">Overdue ·</AlertText>}
      {DEADLINE_LABEL[d.step]} by <span className="font-semibold text-ink tabular">{due}</span> · target {d.targetMin} min
    </p>
  );
}

type Act = ReturnType<typeof useCaseAction>;

function AssignForm({ c, act }: { c: Case; act: Act }) {
  const [provider, setProvider] = useState('');
  const taxiHint = taxiSuggested(c);
  const [taxi, setTaxi] = useState(taxiHint.suggested);
  const [eta, setEta] = useState('');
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
    await act.run({ type: 'assign', providerId: p.id, providerName: p.name, etaMinutes: mins, taxi }, `${c.id} assigned to ${p.name}${taxi ? ' with a taxi' : ''}`, 'assistance_assigned');
  };

  return (
    <form onSubmit={submit} noValidate aria-labelledby="assign-h" className="flex flex-col gap-3">
      <h3 id="assign-h" className="font-sans text-[16px] font-semibold">Assign help</h3>
      {c.photos.length === 0 && <p className="text-[14px] text-ink-2">No photos. They aren’t needed to assign.</p>}
      <Select label="Provider" value={provider} error={errors.provider}
        onChange={(e) => {
          const id = e.target.value;
          // Prefill the provider's own estimate unless the manager already typed one of their own.
          const prev = providerEstimate(provider, c.id);
          if (!eta || (prev != null && eta === String(prev))) setEta(id ? String(providerEstimate(id, c.id) ?? '') : '');
          setProvider(id);
        }}
        hint="Providers in the Solana Mutual assistance network.">
        <option value="">Choose a provider</option>
        {PROVIDERS.map((p) => <option key={p.id} value={p.id}>{p.name} · about {providerEstimate(p.id, c.id)} min</option>)}
      </Select>
      <TextField label="Estimated arrival, in minutes" optional inputMode="numeric" value={eta} onChange={(e) => setEta(e.target.value)}
        error={errors.eta} hint={provider ? 'This is the provider’s estimate. Change it if they told you otherwise.' : 'Choosing a provider fills in their estimate. If you leave it empty, it shows “To be confirmed”.'} />
      <div>
        {c.policy.coverage && !policyActive(c.policy) && (
          <p className="mb-2 text-[14px] font-medium text-danger">The policy expired on {c.policy.validUntil.split('-').reverse().join('/')}. Confirm cover before assigning.</p>
        )}
        {taxiHint.suggested && (
          <p className="mb-2 text-[14px] font-medium">{taxiHint.reason}</p>
        )}
        <label className="flex min-h-11 cursor-pointer items-center gap-3">
          <input type="checkbox" checked={taxi} onChange={(e) => setTaxi(e.target.checked)} className="size-5 accent-[var(--color-indigo)]" />
          <span className="text-[15px]">Also send a {taxiLabel(c).replace(/^Taxi/, 'taxi')}</span>
        </label>
        {c.policy.coverage && taxi && !c.policy.coverage.taxi && (
          <p className="mt-1 text-[14px] text-ink-2">This customer’s policy doesn’t include a taxi: it will be outside the cover.</p>
        )}
      </div>
      <Button type="submit" variant="primary" className="self-start" loading={act.pending === 'assign'}>Assign provider</Button>
    </form>
  );
}

function ClarifyForm({ c, act }: { c: Case; act: Act }) {
  const [msg, setMsg] = useState('');
  const [error, setError] = useState<string>();

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (msg.trim().length < 5) return setError('Write exactly what you need to know.');
    const ok = await act.run({ type: 'request_information', message: msg }, `Question sent on ${c.id}`, 'clarification_requested');
    if (ok) setMsg('');
  };

  return (
    <form onSubmit={submit} noValidate aria-labelledby="clar-h" className="flex flex-col gap-3">
      <h3 id="clar-h" className="font-sans text-[16px] font-semibold">Missing a detail?</h3>
      <TextArea label="Question" rows={3} value={msg} counter={MAX_MESSAGE} error={error}
        hint="One specific question. It appears in the tracking on her phone."
        onChange={(e) => { setMsg(e.target.value); if (error) setError(undefined); }} />
      <div>
        <p className="mb-1.5 text-[13px] text-ink-2" id="quick-h">Common questions</p>
        <ul aria-labelledby="quick-h" className="flex flex-wrap gap-1.5">
          {QUICK_QUESTIONS.map((q) => (
            <li key={q}>
              <button type="button" onClick={() => { setMsg(q); setError(undefined); }}
                className="min-h-11 rounded-[var(--radius-ui)] border border-line bg-surface px-3 py-1.5 text-left text-[13px] hover:bg-soft">
                {q}
              </button>
            </li>
          ))}
        </ul>
      </div>
      <Button type="submit" variant="secondary" className="self-start" loading={act.pending === 'request_information'}>Ask the question</Button>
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

const SOURCE_LABEL = { manual: 'Typed in the request', geolocation: 'Phone GPS position', demo: 'Shared location', gestor: 'Edited by the agent' } as const;

function Details({ c }: { c: Case }) {
  const [zoom, setZoom] = useState<PhotoRef | null>(null);
  const [fixing, setFixing] = useState(false);
  return (
    <>
      <div className="grid gap-4 md:grid-cols-2">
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
            <TowMap driver={c.location.coords} truck={c.status === 'en_route' ? towStatus(c).truck : undefined} start={towStatus(c).start}
              className="mt-3 h-48 w-full rounded-[6px] border border-line" label="Map with the driver’s position" />
          )}
        </Panel>
        <Panel title="Contact">
          <p className="font-medium">{c.contact.name}</p>
          <a href={`tel:${c.contact.phone.replace(/\s/g, '')}`} className="mt-1 inline-flex min-h-11 items-center gap-2 tabular underline underline-offset-2">
            <IconPhone size={18} /> {c.contact.phone}
          </a>
        </Panel>
      </div>

      <Panel title="Problem">
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-[15px]">
          <dt className="text-ink-2">Type</dt><dd className="font-medium">{c.incident.type && INCIDENT_LABEL[c.incident.type]}</dd>
          <dt className="text-ink-2">Can it be driven?</dt><dd className="font-medium">{c.incident.canContinue && CAN_CONTINUE_LABEL[c.incident.canContinue]}</dd>
          <dt className="text-ink-2">People</dt><dd className="font-medium">{occupantsLabel(c)}</dd>
          <dt className="text-ink-2">Description</dt><dd>{c.incident.description}</dd>
        </dl>
      </Panel>

      {c.clarifications.length > 0 && (
        <Panel title="Questions">
          <ul className="flex flex-col gap-3">
            {c.clarifications.map((q) => (
              <li key={q.id} className="text-[15px]">
                <p><span className="font-semibold">Agent ({fmtTime(q.requestedAt)}):</span> {q.message}</p>
                <p className="mt-0.5">
                  <span className="font-semibold">Driver{q.answeredAt && ` (${fmtTime(q.answeredAt)})`}:</span>{' '}
                  {q.answer ?? <span className="text-ink-2">No answer yet</span>}
                </p>
              </li>
            ))}
          </ul>
        </Panel>
      )}

      <Panel title={`Photos (${c.photos.length})`}>
        {c.photos.length ? (
          <ul className="grid grid-cols-[repeat(auto-fill,minmax(120px,1fr))] gap-2">
            {c.photos.map((p) => (
              <li key={p.id}>
                <button onClick={() => setZoom(p)} className="block w-full text-left" aria-label={`Enlarge photo: ${PHOTO_VIEW_LABEL[p.view]}`}>
                  <PhotoThumb photo={p} className="aspect-[4/3] w-full rounded-[6px]" />
                  <span className="mt-1 block text-[13px] text-ink-2">{PHOTO_VIEW_LABEL[p.view]}</span>
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-[15px] text-ink-2">No photos provided. Help can still be assigned.</p>
        )}
        <Dialog open={!!zoom} onClose={() => setZoom(null)} title={zoom ? PHOTO_VIEW_LABEL[zoom.view] : ''}
          footer={<Button variant="secondary" onClick={() => setZoom(null)}>Close</Button>}>
          {zoom && <PhotoThumb photo={zoom} className="w-full rounded-[6px]" />}
        </Dialog>
      </Panel>

      <div className="grid gap-4 md:grid-cols-2">
        <Panel title="Vehicle and policy">
          {c.vehicle.photo && (
            <img src={`./${c.vehicle.photo}`} alt={`${c.vehicle.make} ${c.vehicle.model} ${c.vehicle.color.toLowerCase()}`}
              className="mb-3 aspect-[3/2] w-full max-w-[280px] object-contain" />
          )}
          <p className="font-medium">{c.vehicle.make} {c.vehicle.model} · {c.vehicle.color} · {c.vehicle.year}</p>
          <p className="tabular">{c.vehicle.plate}</p>
          <p className="mt-1 text-[14px] text-ink-2">{c.policy.insurer} · policy <span className="tabular">{c.policy.number}</span></p>
          {c.policy.coverage && <div className="mt-3 border-t border-line pt-3"><CoverageSummary policy={c.policy} compact /></div>}
        </Panel>
        <Panel title="Assistance">
          {c.assignment ? (
            <>
              <p className="font-medium">{c.assignment.providerName}</p>
              {c.assignment.crew && <p className="text-[15px]">{c.assignment.crew.driverName} · {c.assignment.crew.truckType} · <span className="tabular">{c.assignment.crew.truckPlate}</span></p>}
              <p className="text-[15px]">Estimated arrival: {c.assignment.eta ? fmtTime(c.assignment.eta) : 'To be confirmed'}</p>
              {c.assignment.taxi && <p className="text-[15px]">{taxiLabel(c)} for the passengers</p>}
              {c.rating && (
                <p className="mt-2 border-t border-line pt-2 text-[15px]">
                  <span className="font-semibold">Rating:</span> {RATING_LABEL[c.rating.score]} ({c.rating.score}/5)
                  {c.rating.comment && <span className="block text-ink-2">“{c.rating.comment}”</span>}
                </p>
              )}
              <p className="text-[13px] text-ink-2">Assigned {fmtDateTime(c.assignment.assignedAt)}</p>
            </>
          ) : (
            <p className="text-[15px] text-ink-2">Not assigned.</p>
          )}
        </Panel>
      </div>
      <CorrectionDialog c={c} open={fixing} onClose={() => setFixing(false)} />
    </>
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
    <section aria-labelledby="tl-h" className="self-start rounded-[var(--radius-ui)] border border-line bg-surface p-5 xl:sticky xl:top-4">
      <h2 id="tl-h" className="text-[18px] font-bold">Timeline</h2>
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
