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
import { IconChevronLeft, IconPhone, IconPin, IconTruck } from '../../ui/icons';
import { AlertText, Button, Dialog, Notice, Select, StatusTag, TextArea, TextField } from '../../ui/primitives';
import { PhotoThumb } from '../../ui/PhotoThumb';
import { toast } from '../../ui/toast';

const QUICK_QUESTIONS = [
  '¿En qué sentido de la vía estás?',
  '¿Hay algún punto de referencia cerca (salida, gasolinera, número)?',
  '¿El coche está en el arcén o en un carril de circulación?',
  '¿Puedes añadir una foto del daño si es seguro hacerla?',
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
        <Link to="/gestor" className="inline-flex min-h-11 items-center gap-1 font-medium"><IconChevronLeft size={18} /> Solicitudes</Link>
        <h1 className="mt-2 text-[24px] font-bold">No encontramos el expediente {id}</h1>
        <p className="mt-1 text-ink-2">Comprueba el identificador o vuelve a la bandeja.</p>
      </div>
    );
  }

  return (
    <article aria-labelledby="case-h">
      {showBack && (
        <Link to="/gestor" className="-ml-2 mb-1 inline-flex min-h-11 items-center gap-1 rounded-[var(--radius-ui)] px-2 font-medium hover:bg-soft">
          <IconChevronLeft size={18} /> Solicitudes
        </Link>
      )}
      <header className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <h1 id="case-h" ref={headingRef} tabIndex={-1} className="text-[28px] font-bold leading-9 tabular outline-none">{c.id}</h1>
        <StatusTag status={c.status} />
        <p className="text-[14px] text-ink-2">
          {c.vehicle.plate} · {c.incident.type && INCIDENT_LABEL[c.incident.type]} · recibida {fmtAge(c.submittedAt ?? c.createdAt)}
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
    <section aria-label={`Avisos de ${name}`} className="flex flex-col gap-2">
      {pending.map((u) => (
        <div key={u.id} role="status"
          className={clsx('rounded-[var(--radius-ui)] p-4', u.urgent ? 'bg-[var(--color-alert-bg)]' : 'bg-[var(--color-info-bg)]')}>
          <p className="flex flex-wrap items-center gap-x-2 text-[14px] font-semibold">
            {u.urgent ? <AlertText>Aviso urgente · la grúa va de camino</AlertText> : <span>Aviso de {name}</span>}
            <span className="font-normal text-ink-2">{fmtTime(u.at)}</span>
          </p>
          <p className="mt-1 text-[16px]">«{u.text}»</p>
          <p className="mt-1 text-[13px] text-ink-2">Si cambia la ubicación o las personas, corrige los datos: {name} lo verá en su seguimiento. Avisa también al proveedor si ya está asignado.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button variant="dark" loading={busy === u.id} onClick={async () => {
              setBusy(u.id);
              await repo.markUpdateSeen(c.id, u.id);
              setBusy(null);
              track('driver_update_seen', { caseId: c.id });
            }}>Marcar como visto</Button>
            <Button variant="secondary" onClick={() => setFixing(u.id)}>Corregir datos</Button>
            <a href={`tel:${c.contact.phone.replace(/\s/g, '')}`} className="inline-flex min-h-11 items-center gap-2 rounded-[var(--radius-ui)] border border-line-strong bg-surface px-4 font-medium hover:bg-soft">
              <IconPhone size={18} /> Llamar a {name}
            </a>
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
    toast(`${c.id}: datos corregidos`);
    onClose();
  };
  return (
    <Dialog open={open} onClose={onClose} title={`Corregir datos de ${c.id}`}
      footer={<>
        <Button variant="secondary" onClick={onClose}>Cancelar</Button>
        <Button variant="primary" loading={saving} onClick={save}>Guardar cambios</Button>
      </>}>
      <div className="flex flex-col gap-4">
        <TextField label="Dirección o punto kilométrico" value={address} onChange={(e) => { setAddress(e.target.value); setError(undefined); }} />
        <TextField label="Referencia" optional value={reference} onChange={(e) => setReference(e.target.value)} />
        <div className="grid grid-cols-2 gap-3">
          <Select label="Personas" value={occupants} onChange={(e) => { setOccupants(Number(e.target.value)); setError(undefined); }}>
            {Array.from({ length: 9 }, (_, i) => i + 1).map((n) => <option key={n} value={n}>{n}</option>)}
          </Select>
          <Select label="Niños con sillita" value={Math.min(children, occupants - 1)} onChange={(e) => { setChildren(Number(e.target.value)); setError(undefined); }}>
            {Array.from({ length: occupants }, (_, i) => i).map((n) => <option key={n} value={n}>{n}</option>)}
          </Select>
        </div>
        <p className="text-[13px] text-ink-2">Si cambias la dirección, el mapa deja de mostrar la posición GPS anterior.</p>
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
      <h2 id="next-h" className="text-[20px] font-bold">Siguiente paso</h2>
      {/* No icon: the status tag above already says where the case is. One column, sub-sections hang from the title. */}
      <div>
      <Deadline c={c} />

      {c.status === 'submitted' && (
        <>
          <p className="mt-1 text-[15px]">Nadie ha revisado aún esta solicitud. Al iniciar la revisión, en el móvil verán «Estamos revisando tu solicitud».</p>
          <Button variant="primary" className="mt-3" loading={act.pending === 'start_review'}
            onClick={() => act.run({ type: 'start_review' }, `Revisión iniciada en ${c.id}`)}>
            Iniciar revisión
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
          <p>Esperando respuesta desde las {fmtTime(openClarification(c)?.requestedAt ?? c.updatedAt)}.</p>
          <p className="mt-2 rounded-[var(--radius-ui)] bg-soft p-3"><span className="font-semibold">Pregunta enviada:</span> {openClarification(c)?.message}</p>
          <p className="mt-2 text-ink-2">Cuando responda, el expediente vuelve a «En revisión».</p>
        </div>
      )}

      {c.status === 'assigned' && (
        <>
          <p className="mt-1 text-[15px]">{c.assignment?.providerName} tiene el servicio. Confirma cuando el proveedor haya salido.</p>
          <Button variant="primary" className="mt-3" icon={<IconTruck />} loading={act.pending === 'mark_en_route'}
            onClick={() => act.run({ type: 'mark_en_route' }, `${c.id}: asistencia en camino`, 'assistance_en_route')}>
            Marcar asistencia en camino
          </Button>
          <ReviseEta c={c} />
        </>
      )}

      {c.status === 'en_route' && (
        <>
          <p className="mt-1 text-[15px]">Cuando el proveedor confirme que ha terminado, cierra el expediente.</p>
          <ReviseEta c={c} />
          <Button variant="primary" className="mt-3" onClick={() => setConfirmDone(true)}>Completar la atención</Button>
          <Dialog open={confirmDone} onClose={() => setConfirmDone(false)} title={`¿Completar ${c.id}?`}
            footer={
              <>
                <Button variant="secondary" onClick={() => setConfirmDone(false)}>Cancelar</Button>
                <Button variant="primary" loading={act.pending === 'complete'}
                  onClick={async () => { if (await act.run({ type: 'complete' }, `${c.id} completado`, 'case_completed')) setConfirmDone(false); }}>
                  Sí, completar
                </Button>
              </>
            }>
            En el seguimiento aparecerá «Atención completada» y el expediente quedará cerrado. No se puede deshacer.
          </Dialog>
        </>
      )}

      {c.status === 'completed' && <p className="mt-1 text-[15px]">Expediente cerrado. No hay más acciones.</p>}
      {c.status === 'cancelled' && c.cancellation && (
        <p className="mt-1 text-[15px]">
          {c.cancellation.by === 'conductor' ? `${c.contact.name.split(' ')[0]} ya no necesita ayuda` : 'Cancelada por el gestor'}: «{c.cancellation.reason}».
          {c.cancellation.by === 'conductor' && c.cancellation.afterAssignment && c.assignment && ` Avisa a ${c.assignment.providerName} para que no vaya.`}
        </p>
      )}
      {!FINAL_STATUSES.includes(c.status) && <CancelCase c={c} />}

      {actions.length === 0 && c.status !== 'needs_information' && !FINAL_STATUSES.includes(c.status) && (
        <p className="mt-1 text-ink-2">No hay acciones disponibles en este estado.</p>
      )}

      {act.error && <Notice tone="error" className="mt-4" title="No se ha aplicado el cambio">{act.error}</Notice>}
      </div>
    </section>
  );
}

const DEADLINE_LABEL: Partial<Record<CaseStatus, string>> = { reviewing: 'Iniciar revisión', assigned: 'Asignar', en_route: 'Salida del proveedor' };

/** Service target for the step this case is waiting on, as the driver also sees it. */
function Deadline({ c }: { c: Case }) {
  const now = useNow(15_000);
  const d = nextStepDeadline(c);
  if (!d) return null;
  const late = now > d.dueAt;
  const due = fmtTime(new Date(d.dueAt).toISOString());
  return (
    <p className="mt-1 text-[14px] text-ink-2">
      {late && <AlertText className="mr-2">Fuera de plazo ·</AlertText>}
      {DEADLINE_LABEL[d.step]} antes de las <span className="font-semibold text-ink tabular">{due}</span> · objetivo {d.targetMin} min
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
    if (!provider) errs.provider = 'Elige un proveedor.';
    const mins = eta.trim() ? Number(eta) : null;
    if (mins != null && (!Number.isInteger(mins) || mins < 5 || mins > 240)) errs.eta = 'Escribe un número entero entre 5 y 240, o déjalo vacío.';
    setErrors(errs);
    if (Object.keys(errs).length) return;
    const p = PROVIDERS.find((x) => x.id === provider)!;
    await act.run({ type: 'assign', providerId: p.id, providerName: p.name, etaMinutes: mins, taxi }, `${c.id} asignado a ${p.name}${taxi ? ' con taxi' : ''}`, 'assistance_assigned');
  };

  return (
    <form onSubmit={submit} noValidate aria-labelledby="assign-h" className="flex flex-col gap-3">
      <h3 id="assign-h" className="font-sans text-[16px] font-semibold">Asignar asistencia</h3>
      {c.photos.length === 0 && <p className="text-[14px] text-ink-2">No hay fotos. No son necesarias para asignar.</p>}
      <Select label="Proveedor" value={provider} error={errors.provider}
        onChange={(e) => {
          const id = e.target.value;
          // Prefill the provider's own estimate unless the manager already typed one of their own.
          const prev = providerEstimate(provider, c.id);
          if (!eta || (prev != null && eta === String(prev))) setEta(id ? String(providerEstimate(id, c.id) ?? '') : '');
          setProvider(id);
        }}
        hint="Proveedores de la red de asistencia de Mutua Solana.">
        <option value="">Elige un proveedor</option>
        {PROVIDERS.map((p) => <option key={p.id} value={p.id}>{p.name} · unos {providerEstimate(p.id, c.id)} min</option>)}
      </Select>
      <TextField label="Llegada estimada, en minutos" optional inputMode="numeric" value={eta} onChange={(e) => setEta(e.target.value)}
        error={errors.eta} hint={provider ? 'Es la estimación del proveedor. Cámbiala si te ha dicho otra cosa.' : 'Al elegir proveedor se rellena con su estimación. Si lo dejas vacío, se verá «Pendiente de confirmar».'} />
      <div>
        {c.policy.coverage && !policyActive(c.policy) && (
          <p className="mb-2 text-[14px] font-medium text-danger">La póliza venció el {c.policy.validUntil.split('-').reverse().join('/')}. Confirma la cobertura antes de asignar.</p>
        )}
        {taxiHint.suggested && (
          <p className="mb-2 text-[14px] font-medium">{taxiHint.reason}</p>
        )}
        <label className="flex min-h-11 cursor-pointer items-center gap-3">
          <input type="checkbox" checked={taxi} onChange={(e) => setTaxi(e.target.checked)} className="size-5 accent-[var(--color-indigo)]" />
          <span className="text-[15px]">Enviar también un {taxiLabel(c).replace(/^Taxi/, 'taxi')}</span>
        </label>
        {c.policy.coverage && taxi && !c.policy.coverage.taxi && (
          <p className="mt-1 text-[14px] text-ink-2">La póliza de este cliente no incluye taxi: quedará fuera de la cobertura.</p>
        )}
      </div>
      <Button type="submit" variant="primary" className="self-start" loading={act.pending === 'assign'}>Asignar proveedor</Button>
    </form>
  );
}

function ClarifyForm({ c, act }: { c: Case; act: Act }) {
  const [msg, setMsg] = useState('');
  const [error, setError] = useState<string>();

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (msg.trim().length < 5) return setError('Escribe qué dato necesitas, de forma concreta.');
    const ok = await act.run({ type: 'request_information', message: msg }, `Aclaración solicitada en ${c.id}`, 'clarification_requested');
    if (ok) setMsg('');
  };

  return (
    <form onSubmit={submit} noValidate aria-labelledby="clar-h" className="flex flex-col gap-3">
      <h3 id="clar-h" className="font-sans text-[16px] font-semibold">¿Falta algún dato?</h3>
      <TextArea label="Pregunta" rows={3} value={msg} counter={MAX_MESSAGE} error={error}
        hint="Una sola pregunta concreta. Aparecerá en el seguimiento del móvil."
        onChange={(e) => { setMsg(e.target.value); if (error) setError(undefined); }} />
      <div>
        <p className="mb-1.5 text-[13px] text-ink-2" id="quick-h">Preguntas frecuentes</p>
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
      <Button type="submit" variant="secondary" className="self-start" loading={act.pending === 'request_information'}>Solicitar aclaración</Button>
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

const SOURCE_LABEL = { manual: 'Escrita en la solicitud', geolocation: 'Posición GPS del móvil', demo: 'Ubicación compartida', gestor: 'Corregida por el gestor' } as const;

function Details({ c }: { c: Case }) {
  const [zoom, setZoom] = useState<PhotoRef | null>(null);
  const [fixing, setFixing] = useState(false);
  return (
    <>
      <div className="grid gap-4 md:grid-cols-2">
        <Panel title="Ubicación" aside={canSendUpdate(c) && (
          <button onClick={() => setFixing(true)} className="inline-flex min-h-11 items-center rounded-[var(--radius-ui)] px-2 text-[14px] font-medium underline underline-offset-2 hover:bg-soft">
            Corregir
          </button>
        )}>
          <p className="flex items-start gap-2 font-medium"><IconPin size={18} className="mt-1 shrink-0" />{c.location.address}</p>
          {c.location.reference && <p className="mt-1 text-[15px]">Referencia: {c.location.reference}</p>}
          <p className="mt-1 text-[13px] text-ink-2">
            {SOURCE_LABEL[c.location.source]}
            {c.location.coords && ` · ${c.location.coords.lat.toFixed(5)}, ${c.location.coords.lng.toFixed(5)}`}
          </p>
          {c.location.coords && (
            <TowMap driver={c.location.coords} truck={c.status === 'en_route' ? towStatus(c).truck : undefined} start={towStatus(c).start}
              className="mt-3 h-48 w-full rounded-[6px] border border-line" label="Mapa con la posición de la conductora" />
          )}
        </Panel>
        <Panel title="Contacto">
          <p className="font-medium">{c.contact.name}</p>
          <a href={`tel:${c.contact.phone.replace(/\s/g, '')}`} className="mt-1 inline-flex min-h-11 items-center gap-2 tabular underline underline-offset-2">
            <IconPhone size={18} /> {c.contact.phone}
          </a>
        </Panel>
      </div>

      <Panel title="Incidencia">
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-[15px]">
          <dt className="text-ink-2">Tipo</dt><dd className="font-medium">{c.incident.type && INCIDENT_LABEL[c.incident.type]}</dd>
          <dt className="text-ink-2">¿Puede circular?</dt><dd className="font-medium">{c.incident.canContinue && CAN_CONTINUE_LABEL[c.incident.canContinue]}</dd>
          <dt className="text-ink-2">Personas</dt><dd className="font-medium">{occupantsLabel(c)}</dd>
          <dt className="text-ink-2">Descripción</dt><dd>{c.incident.description}</dd>
        </dl>
      </Panel>

      {c.clarifications.length > 0 && (
        <Panel title="Aclaraciones">
          <ul className="flex flex-col gap-3">
            {c.clarifications.map((q) => (
              <li key={q.id} className="text-[15px]">
                <p><span className="font-semibold">Gestor ({fmtTime(q.requestedAt)}):</span> {q.message}</p>
                <p className="mt-0.5">
                  <span className="font-semibold">Conductor{q.answeredAt && ` (${fmtTime(q.answeredAt)})`}:</span>{' '}
                  {q.answer ?? <span className="text-ink-2">Sin respuesta todavía</span>}
                </p>
              </li>
            ))}
          </ul>
        </Panel>
      )}

      <Panel title={`Fotos (${c.photos.length})`}>
        {c.photos.length ? (
          <ul className="grid grid-cols-[repeat(auto-fill,minmax(120px,1fr))] gap-2">
            {c.photos.map((p) => (
              <li key={p.id}>
                <button onClick={() => setZoom(p)} className="block w-full text-left" aria-label={`Ampliar foto: ${PHOTO_VIEW_LABEL[p.view]}`}>
                  <PhotoThumb photo={p} className="aspect-[4/3] w-full rounded-[6px]" />
                  <span className="mt-1 block text-[13px] text-ink-2">{PHOTO_VIEW_LABEL[p.view]}</span>
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-[15px] text-ink-2">No se han aportado fotos. Se puede asignar asistencia igualmente.</p>
        )}
        <Dialog open={!!zoom} onClose={() => setZoom(null)} title={zoom ? PHOTO_VIEW_LABEL[zoom.view] : ''}
          footer={<Button variant="secondary" onClick={() => setZoom(null)}>Cerrar</Button>}>
          {zoom && <PhotoThumb photo={zoom} className="w-full rounded-[6px]" />}
        </Dialog>
      </Panel>

      <div className="grid gap-4 md:grid-cols-2">
        <Panel title="Vehículo y póliza">
          {c.vehicle.photo && (
            <img src={`./${c.vehicle.photo}`} alt={`${c.vehicle.make} ${c.vehicle.model} ${c.vehicle.color.toLowerCase()}`}
              className="mb-3 aspect-[3/2] w-full max-w-[280px] object-contain" />
          )}
          <p className="font-medium">{c.vehicle.make} {c.vehicle.model} · {c.vehicle.color} · {c.vehicle.year}</p>
          <p className="tabular">{c.vehicle.plate}</p>
          <p className="mt-1 text-[14px] text-ink-2">{c.policy.insurer} · póliza <span className="tabular">{c.policy.number}</span></p>
          {c.policy.coverage && <div className="mt-3 border-t border-line pt-3"><CoverageSummary policy={c.policy} compact /></div>}
        </Panel>
        <Panel title="Asistencia">
          {c.assignment ? (
            <>
              <p className="font-medium">{c.assignment.providerName}</p>
              {c.assignment.crew && <p className="text-[15px]">{c.assignment.crew.driverName} · {c.assignment.crew.truckType} · <span className="tabular">{c.assignment.crew.truckPlate}</span></p>}
              <p className="text-[15px]">Llegada estimada: {c.assignment.eta ? fmtTime(c.assignment.eta) : 'Pendiente de confirmar'}</p>
              {c.assignment.taxi && <p className="text-[15px]">{taxiLabel(c)} para los ocupantes</p>}
              {c.rating && (
                <p className="mt-2 border-t border-line pt-2 text-[15px]">
                  <span className="font-semibold">Valoración:</span> {RATING_LABEL[c.rating.score]} ({c.rating.score}/5)
                  {c.rating.comment && <span className="block text-ink-2">«{c.rating.comment}»</span>}
                </p>
              )}
              <p className="text-[13px] text-ink-2">Asignado {fmtDateTime(c.assignment.assignedAt)}</p>
            </>
          ) : (
            <p className="text-[15px] text-ink-2">Sin asignar.</p>
          )}
        </Panel>
      </div>
      <CorrectionDialog c={c} open={fixing} onClose={() => setFixing(false)} />
    </>
  );
}

function Timeline({ c }: { c: Case }) {
  useNow(); // keep relative labels fresh
  const events = [...c.timeline].reverse();
  return (
    <section aria-labelledby="tl-h" className="self-start rounded-[var(--radius-ui)] border border-line bg-surface p-5 xl:sticky xl:top-4">
      <h2 id="tl-h" className="text-[18px] font-bold">Cronología</h2>
      <p className="text-[13px] text-ink-2">Quién hizo cada cambio y cuándo. Lo más reciente arriba.</p>
      <ol className="mt-3 flex flex-col">
        {events.map((e) => (
          <li key={e.id} className="border-l-2 border-line py-2 pl-4 first:border-indigo">
            <p className="text-[13px] text-ink-2">
              <time dateTime={e.at}>{fmtDateTime(e.at)}</time> · <span className="font-semibold text-ink">{ROLE_LABEL[e.role]}</span>
            </p>
            <p className="text-[15px]">{e.text}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}
