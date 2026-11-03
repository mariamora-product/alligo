import { useEffect, useRef, useState, type FormEvent } from 'react';
import clsx from 'clsx';
import { canEditPhotos, MAX_MESSAGE, openClarification } from '../../domain/machine';
import { CAN_CONTINUE_LABEL, DRIVER_PROGRESS, INCIDENT_LABEL, PHOTO_VIEW_LABEL, STATUS_COPY } from '../../domain/labels';
import type { Case } from '../../domain/types';
import { track } from '../../lib/analytics';
import { fmtDateTime, fmtTime } from '../../lib/time';
import { repo, useCase } from '../../state/cases';
import { driverActions, useDriver } from '../../state/driver';
import { IconCheck, IconPlus, IconQuestion, IconTruck, STATUS_ICON } from '../../ui/icons';
import { Button, DemoTag, Notice, Spinner, TextArea } from '../../ui/primitives';
import { PhotoThumb } from '../../ui/PhotoThumb';
import { toast } from '../../ui/toast';
import { usePicker } from './PhotosStep';
import { BackLink, PageHeading } from './layout';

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
        <p>Puede que la demo se haya reiniciado. Vuelve al inicio para pedir asistencia.</p>
      </>
    );
  }

  const copy = STATUS_COPY[c.status];
  const Icon = STATUS_ICON[copy.icon];

  return (
    <>
      <BackLink to="/conductor">Inicio</BackLink>
      <StatusAnnouncer c={c} />
      <PageHeading eyebrow={<>Solicitud <span className="tabular">{c.id}</span></>}>
        <span className="flex items-start gap-3"><Icon size={30} className="mt-0.5 shrink-0" /> {copy.driver}</span>
      </PageHeading>
      {!mine && <Notice tone="neutral" className="mb-4">Estás viendo una solicitud de ejemplo creada por otra persona.</Notice>}

      <p className="text-[17px]">{copy.next}</p>

      {c.status === 'needs_information' && <ClarificationAnswer c={c} />}
      {c.assignment && <AssignmentCard c={c} />}

      <Progress c={c} />
      <PhotosSection c={c} />

      <details className="group mt-6 rounded-[var(--radius-ui)] border border-line bg-surface">
        <summary className="flex min-h-12 cursor-pointer items-center px-4 font-semibold">Resumen de tu solicitud</summary>
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 border-t border-line px-4 py-3 text-[15px]">
          <dt className="text-ink-2">Ubicación</dt><dd>{c.location.address}{c.location.reference && <span className="block text-ink-2">{c.location.reference}</span>}</dd>
          <dt className="text-ink-2">Incidencia</dt><dd>{c.incident.type && INCIDENT_LABEL[c.incident.type]}{c.incident.canContinue && ` · ${CAN_CONTINUE_LABEL[c.incident.canContinue]}`}</dd>
          <dt className="text-ink-2">Descripción</dt><dd>{c.incident.description}</dd>
          <dt className="text-ink-2">Teléfono</dt><dd className="tabular">{c.contact.phone}</dd>
          <dt className="text-ink-2">Vehículo</dt><dd>{c.vehicle.make} {c.vehicle.model} · <span className="tabular">{c.vehicle.plate}</span></dd>
          <dt className="text-ink-2">Enviada</dt><dd>{c.submittedAt && fmtDateTime(c.submittedAt)}</dd>
        </dl>
      </details>

      {c.status !== 'completed' && (
        <p className="mt-6 text-[14px] text-ink-2">Si la situación cambia y hay peligro, llama al 112.</p>
      )}
    </>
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
      <p className="flex items-center gap-2 text-[14px] font-semibold text-ink-2"><IconQuestion size={18} /> El gestor de Mutua Demo pregunta:</p>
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
  return (
    <section aria-labelledby="asist" className="mt-5 rounded-[var(--radius-ui)] border border-line bg-surface p-4">
      <div className="flex items-start justify-between gap-2">
        <h2 id="asist" className="flex items-center gap-2 text-[18px] font-bold"><IconTruck /> Tu asistencia</h2>
        <DemoTag>Simulado</DemoTag>
      </div>
      <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-[15px]">
        <dt className="text-ink-2">Proveedor</dt><dd className="font-semibold">{a.providerName}</dd>
        <dt className="text-ink-2">Llegada estimada</dt>
        <dd className="font-semibold">{c.status === 'completed' ? '—' : a.eta ? `Hacia las ${fmtTime(a.eta)}` : 'Pendiente de confirmar'}</dd>
      </dl>
      <p className="mt-2 text-[13px] text-ink-2">Proveedor y hora son datos simulados de la demostración.</p>
    </section>
  );
}

function Progress({ c }: { c: Case }) {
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
          return (
            <li key={s} className="relative flex gap-3 pb-4 last:pb-0" aria-current={current ? 'step' : undefined}>
              {i < DRIVER_PROGRESS.length - 1 && <span aria-hidden="true" className={clsx('absolute left-[11px] top-6 h-full w-0.5', done ? 'bg-indigo' : 'bg-line')} />}
              <span aria-hidden="true" className={clsx(
                'relative z-10 flex size-6 shrink-0 items-center justify-center rounded-full border-2',
                done ? 'border-indigo bg-indigo text-white' : current ? 'border-indigo bg-surface' : 'border-line-strong bg-surface',
              )}>
                {done ? <IconCheck size={14} /> : current ? <span className="size-2.5 rounded-full bg-coral" /> : null}
              </span>
              <span className={clsx('text-[15px]', !done && !current && 'text-ink-2')}>
                <span className={clsx(current && 'font-semibold')}>{label}</span>
                <span className="sr-only">{done ? ' (hecho)' : current ? ' (ahora)' : ' (pendiente)'}</span>
                {when && (done || current) && <span className="block text-[13px] text-ink-2">{fmtTime(when)}</span>}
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

