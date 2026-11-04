import { useEffect, useRef, useState, type FormEvent } from 'react';
import clsx from 'clsx';
import { canEditPhotos, FINAL_STATUSES, MAX_MESSAGE, openClarification } from '../../domain/machine';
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
import { IconBell, IconCar, IconCheck, IconChevronRight, IconClock, IconPhone, IconPlus, IconTruck } from '../../ui/icons';
import { AlertText, Button, LinkButton, Notice, Spinner, TextArea } from '../../ui/primitives';
import { CREW_RELAY_PHONE, INSURER_PHONE, telHref } from '../../domain/providers';
import { PhotoThumb } from '../../ui/PhotoThumb';
import { toast } from '../../ui/toast';
import { usePicker } from './PhotosStep';
import { BackLink, PageHeading } from './layout';
import { DriverUpdates } from './DriverUpdates';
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
        <BackLink to="/conductor">Inicio</BackLink>
        <PageHeading>No encontramos esta solicitud</PageHeading>
        <p>Comprueba el enlace o vuelve al inicio para pedir asistencia.</p>
      </>
    );
  }

  const closed = FINAL_STATUSES.includes(c.status);
  // «Still looking for a tow» is not a status of its own: it is «reviewing» with a note, told plainly.
  const searching = c.status === 'reviewing' && !!c.searching;
  const copy = searching
    ? { driver: 'Seguimos buscando grúa', next: 'Ahora mismo no hay ninguna disponible cerca. Te avisamos en cuanto la tengamos; no hace falta que hagas nada.' }
    : STATUS_COPY[c.status];

  return (
    <>
      <BackLink to="/conductor">Inicio</BackLink>
      <StatusAnnouncer c={c} />
      <PageHeading eyebrow={<>Solicitud <span className="tabular">{c.id}</span></>}>
        {copy.driver}
      </PageHeading>
      {!mine && <Notice tone="neutral" className="mb-4">Esta solicitud no se envió desde este dispositivo.</Notice>}

      <p className="text-[17px]">{copy.next}</p>
      {searching && (
        <Notice tone="neutral" className="mt-4" title="Mientras tanto">
          Quédate en un lugar seguro, fuera de la calzada. Si estás en peligro, llama al{' '}
          <a href="tel:112" className="font-semibold underline underline-offset-2">112</a>.
        </Notice>
      )}
      {c.status === 'cancelled' && c.cancellation && (
        <Notice tone="neutral" className="mt-4"
          title={c.cancellation.by === 'conductor' ? 'La cancelaste tú' : 'La ha cancelado Mutua Solana'}
          action={<Button variant="secondary" onClick={() => navigate('/conductor')}>Volver al inicio</Button>}>
          Motivo: «{c.cancellation.reason}»{c.cancellation.afterAssignment && c.cancellation.by === 'conductor' ? '. Hemos avisado a la grúa para que no vaya.' : '.'}
        </Notice>
      )}

      {mine && !closed && <NotifyOptIn />}
      {c.status === 'needs_information' && <ClarificationAnswer c={c} />}
      <RateService c={c} canWrite={mine} />
      {c.assignment && <AssignmentCard c={c} />}
      <DriverUpdates c={c} canWrite={mine} />

      {c.status !== 'cancelled' && <Progress c={c} />}
      <PhotosSection c={c} />

      <details className="group mt-6 rounded-[var(--radius-ui)] border border-line bg-surface">
        <summary className="flex min-h-12 cursor-pointer items-center px-4 font-semibold">Resumen de tu solicitud</summary>
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 border-t border-line px-4 py-3 text-[15px]">
          <dt className="text-ink-2">Ubicación</dt><dd>{c.location.address}{c.location.reference && <span className="block text-ink-2">{c.location.reference}</span>}</dd>
          <dt className="text-ink-2">Incidencia</dt><dd>{c.incident.type && INCIDENT_LABEL[c.incident.type]}{c.incident.canContinue && ` · ${CAN_CONTINUE_LABEL[c.incident.canContinue]}`}</dd>
          <dt className="text-ink-2">Personas</dt><dd>{occupantsLabel(c)}</dd>
          <dt className="text-ink-2">Descripción</dt><dd>{c.incident.description}</dd>
          <dt className="text-ink-2">Teléfono</dt><dd className="tabular">{c.contact.phone}</dd>
          <dt className="text-ink-2">Vehículo</dt><dd>{c.vehicle.make} {c.vehicle.model} · <span className="tabular">{c.vehicle.plate}</span></dd>
          <dt className="text-ink-2">Enviada</dt><dd>{c.submittedAt && fmtDateTime(c.submittedAt)}</dd>
        </dl>
      </details>

      {!closed && (
        <div className="mt-6 flex flex-col gap-2">
          {mine && <Withdraw c={c} />}
          <InsurerLine />
          <p className="text-[14px] text-ink-2">
            Si la situación cambia y hay peligro, llama al{' '}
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
    return <p className="mt-3 flex items-center gap-2 text-[14px] text-ink-2"><IconBell size={18} className="shrink-0" /> Te avisaremos en este móvil cuando haya novedades.</p>;
  }
  return (
    <button onClick={askPermission}
      className="mt-4 flex min-h-12 w-full items-center gap-3 rounded-[var(--radius-ui)] border border-line bg-surface px-3.5 py-2.5 text-left hover:bg-soft">
      <IconBell size={20} className="shrink-0" />
      <span className="flex-1">
        <span className="block text-[15px] font-semibold">Avisarme de las novedades</span>
        <span className="block text-[13px] text-ink-2">Te avisamos cuando revisemos tu solicitud o la grúa salga.</span>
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
      setMsg(`Actualización: ${STATUS_COPY[c.status].driver}`);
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
    if (answer.trim().length < 2) return setError('Escribe una respuesta antes de enviarla.');
    setSending(true);
    setError(undefined);
    const r = await repo.apply(c.id, { type: 'answer_information', answer }, 'conductor');
    setSending(false);
    if (!r.ok) return setError(r.error);
    track('clarification_answered', { caseId: c.id });
    toast('Respuesta enviada. El gestor sigue con tu solicitud.');
  };

  return (
    <form onSubmit={send} noValidate className="mt-5 rounded-[var(--radius-ui)] border-2 border-indigo bg-surface p-4">
      <p className="text-[14px] font-semibold text-ink-2">El gestor de Mutua Solana pregunta:</p>
      <p className="mt-1 text-[17px] font-medium">{open.message}</p>
      <TextArea className="mt-4" label="Tu respuesta" rows={3} value={answer} counter={MAX_MESSAGE}
        onChange={(e) => { setAnswer(e.target.value); if (error) setError(undefined); }} error={error} />
      <Button type="submit" variant="primary" size="lg" block className="mt-3" loading={sending}>
        {sending ? 'Enviando…' : 'Enviar respuesta'}
      </Button>
    </form>
  );
}

function AssignmentCard({ c }: { c: Case }) {
  const a = c.assignment!;
  const now = useNow(10_000);
  const t = towStatus(c, now);
  const showMap = !!t.driver && c.status !== 'completed' && c.status !== 'cancelled';
  return (
    <section aria-labelledby="asist" className="mt-5 overflow-hidden rounded-[var(--radius-ui)] border border-line bg-surface">
      <div className="p-4">
        <h2 id="asist" className="flex items-center gap-2 text-[18px] font-bold"><IconTruck /> Tu grúa</h2>
        {c.status === 'en_route' && (
          <div className="mt-3">
            {isTowLate(c, now) ? (
              <>
                {/* Honest, not a countdown stuck at zero: say it is late and that a new time is coming. */}
                <p className="text-[28px] font-bold leading-8" style={{ fontFamily: 'var(--font-display)' }}>Va con retraso</p>
                <p className="mt-1 text-[15px]">
                  Estaba prevista hacia las {fmtTime(a.eta!)}. Mutua Solana está confirmando la nueva hora{a.crew ? ` con ${a.crew.driverName.split(' ')[0]}` : ''} y te avisará aquí.
                </p>
              </>
            ) : t.phase === 'arriving' ? (
              <p className="text-[28px] font-bold leading-8" style={{ fontFamily: 'var(--font-display)' }}>Está llegando</p>
            ) : t.minutesLeft != null ? (
              <p className="text-[28px] font-bold leading-8" style={{ fontFamily: 'var(--font-display)' }}>
                Llega en {t.minutesLeft} min
              </p>
            ) : (
              <p className="text-[22px] font-bold leading-7" style={{ fontFamily: 'var(--font-display)' }}>En camino</p>
            )}
            <p className={clsx('mt-1 text-[15px] text-ink-2', isTowLate(c, now) && 'hidden')}>
              {a.delayed && <AlertText className="mr-1.5">Con retraso ·</AlertText>}
              {a.eta ? `${a.delayed ? 'nueva hora: ' : 'Hacia las '}${a.delayed ? `hacia las ${fmtTime(a.eta)}` : fmtTime(a.eta)}` : 'Hora de llegada pendiente de confirmar'}
              {t.kmLeft != null && t.phase !== 'arriving' && ` · a ${t.kmLeft.toLocaleString('es-ES', { maximumFractionDigits: 1 })} km`}
            </p>
          </div>
        )}
        {c.status === 'assigned' && (
          <p className="mt-2 text-[15px]">
            Saldrá en breve. Llegada estimada: <span className="font-semibold">{a.eta ? `hacia las ${fmtTime(a.eta)}` : 'pendiente de confirmar'}</span>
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
            {c.status !== 'completed' && c.status !== 'cancelled' && (
              <LinkButton href={telHref(CREW_RELAY_PHONE)} variant="secondary" icon={<IconPhone size={18} />}
                aria-label={`Llamar a ${a.crew.driverName}`}>
                Llamar
              </LinkButton>
            )}
          </div>
        ) : (
          <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-[15px]">
            <dt className="text-ink-2">Proveedor</dt><dd className="font-semibold">{a.providerName}</dd>
          </dl>
        )}
        {a.taxi && (
          <p className="mt-3 flex items-start gap-2 rounded-[var(--radius-ui)] bg-soft p-3 text-[15px]">
            <IconCar size={18} className="mt-0.5 shrink-0" />
            {c.status === 'completed'
              ? `También fue un taxi${seatsNeeded(c) > 0 ? ` con ${seatsNeeded(c) === 1 ? 'una sillita' : `${seatsNeeded(c)} sillitas`}` : ''} para ti y tus acompañantes.`
              : seatsNeeded(c) > 0
              ? `También va un taxi con ${seatsNeeded(c) === 1 ? 'una sillita' : `${seatsNeeded(c)} sillitas`} para llevaros a ti y a tus acompañantes. La grúa se encarga del coche.`
              : 'También va un taxi para llevaros a ti y a tus acompañantes. La grúa se encarga del coche.'}
          </p>
        )}
      </div>
      {showMap && (
        <>
          <TowMap driver={t.driver!} truck={c.status === 'en_route' ? t.truck : undefined} start={t.start} className="h-56 w-full border-t border-line" />
          <ul className="flex gap-4 border-t border-line px-4 py-2 text-[13px] text-ink-2">
            <li className="flex items-center gap-1.5"><span aria-hidden="true" className="size-3 rounded-full border-2 border-white bg-coral shadow-[0_0_0_1px_var(--color-line)]" /> Tú</li>
            {c.status === 'en_route' && <li className="flex items-center gap-1.5"><span aria-hidden="true" className="size-3 rounded-[3px] bg-indigo" /> Grúa</li>}
          </ul>
        </>
      )}
    </section>
  );
}

/**
 * What the driver can expect for a pending step. The next step gets a concrete
 * time («antes de las 18:52») or, if it is late, a calm acknowledgement; later
 * steps get the usual time. Arrival always comes from the manager's ETA.
 */
function stepHint(c: Case, s: CaseStatus, isNext: boolean, now: number): string | null {
  const eta = c.assignment?.eta;
  if (s === 'completed') return eta && c.status !== 'en_route' ? `La grúa llega hacia las ${fmtTime(eta)}` : null;
  if (s === 'reviewing' && c.status === 'needs_information') return null;
  if (s === 'assigned' && c.searching && c.status === 'reviewing') return 'Buscando una grúa disponible cerca';
  if (isNext) {
    const d = nextStepDeadline(c);
    if (!d) return TARGET_COPY[s] ?? null;
    if (now > d.dueAt) return 'Está tardando más de lo habitual. Tu solicitud sigue en curso.';
    return `${TARGET_COPY[s]} · antes de las ${fmtTime(new Date(d.dueAt).toISOString())}`;
  }
  return TARGET_COPY[s] ?? null;
}

function Progress({ c }: { c: Case }) {
  const now = useNow(15_000);
  const idx = DRIVER_PROGRESS.indexOf(c.status === 'needs_information' ? 'reviewing' : c.status);
  return (
    <section aria-labelledby="prog" className="mt-6">
      <h2 id="prog" className="mb-2 text-[18px] font-bold">Seguimiento</h2>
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
                  <span className="flex size-6 items-center justify-center rounded-full bg-indigo shadow-[0_0_0_4px_var(--color-indigo-soft)]">
                    <span className="size-2 rounded-full bg-white" />
                  </span>
                ) : (
                  <span className="size-2.5 rounded-full bg-line-strong" />
                )}
              </span>
              <span className={clsx('text-[15px]', !done && !current && 'text-ink-2')}>
                <span className={clsx(current && 'font-semibold')}>{label}</span>
                <span className="sr-only">{done ? ' (hecho)' : current ? ' (ahora)' : ' (pendiente)'}</span>
                {when && (done || current) && <span className="block text-[13px] text-ink-2">{fmtTime(when)}</span>}
                {!done && !current && hint && (
                  <span className={clsx('mt-0.5 flex items-start gap-1 text-[13px]', isNext ? 'font-medium text-ink' : 'text-ink-2')}>
                    {isNext && <IconClock size={14} className="mt-[3px] shrink-0" />}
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

function PhotosSection({ c }: { c: Case }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const picker = usePicker(async (file) => {
    setBusy(true);
    setError(undefined);
    try {
      await driverActions.addCasePhoto(c.id, file, 'otra');
      toast('Foto añadida a tu solicitud.');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se ha podido subir la foto.');
    } finally {
      setBusy(false);
    }
  });
  const editable = canEditPhotos(c);

  return (
    <section aria-labelledby="fotos" className="mt-6">
      {picker.input}
      <h2 id="fotos" className="mb-2 text-[18px] font-bold">Fotos</h2>
      {c.photos.length ? (
        <ul className="mb-3 flex flex-wrap gap-2">
          {c.photos.map((p) => <li key={p.id}><PhotoThumb photo={p} className="size-20 rounded-[6px]" alt={`Foto: ${PHOTO_VIEW_LABEL[p.view]}`} /></li>)}
        </ul>
      ) : (
        <p className="mb-3 text-[15px] text-ink-2">Aún no hay fotos. No son necesarias para enviarte ayuda.</p>
      )}
      {editable && (
        busy ? <Spinner label="Subiendo foto…" /> : (
          <Button variant="secondary" icon={<IconPlus size={18} />} onClick={picker.open}>Añadir una foto</Button>
        )
      )}
      {error && <Notice tone="error" className="mt-3" action={<Button variant="secondary" onClick={picker.open}>Intentarlo de nuevo</Button>}>{error}</Notice>}
    </section>
  );
}

/** Always-available human channel. Quiet on purpose: the app is the main path, the phone is the fallback. */
export function InsurerLine() {
  return (
    <p className="text-[14px] text-ink-2">
      ¿Prefieres hablar con una persona? Mutua Solana te atiende 24 h en el{' '}
      <a className="inline-flex min-h-6 items-center font-semibold text-indigo underline underline-offset-2" href={telHref(INSURER_PHONE)}>
        {INSURER_PHONE}
      </a>.
    </p>
  );
}
