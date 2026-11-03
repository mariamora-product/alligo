import { useRef, useState, type ReactNode } from 'react';
import { CAN_CONTINUE_LABEL, INCIDENT_LABEL, PHOTO_VIEW_LABEL } from '../../domain/labels';
import { validateDraft } from '../../domain/validation';
import { track } from '../../lib/analytics';
import { Link, navigate } from '../../lib/router';
import { driverActions, useDriver } from '../../state/driver';
import { IconEdit, IconSend } from '../../ui/icons';
import { Button, DemoTag, Notice } from '../../ui/primitives';
import { PhotoThumb } from '../../ui/PhotoThumb';
import { ActionBar, PageHeading, Stepper } from './layout';

function Block({ title, edit, children }: { title: string; edit?: string; children: ReactNode }) {
  return (
    <section className="border-b border-line py-4 first:pt-0">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-[17px] font-bold">{title}</h2>
        {edit && (
          <Link to={edit} className="-mr-2 inline-flex min-h-11 items-center gap-1.5 rounded-[var(--radius-ui)] px-2 text-[15px] font-semibold hover:bg-soft"
            aria-label={`Editar ${title.toLowerCase()}`}>
            <IconEdit size={18} /> Editar
          </Link>
        )}
      </div>
      <div className="mt-1.5 text-[15px]">{children}</div>
    </section>
  );
}

export function ReviewStep() {
  const draft = useDriver((s) => s.draft);
  const [state, setState] = useState<'idle' | 'sending' | 'failed'>('idle');
  const attempts = useRef(0);
  const errors = validateDraft(draft);
  const missing = Object.keys(errors).length > 0;
  const { location, incident, contact, vehicle, policy, photos } = draft;

  const send = async () => {
    if (state === 'sending' || missing) return; // never two requests in flight
    attempts.current += 1;
    if (attempts.current > 1) track('submit_retried', { attempt: attempts.current });
    setState('sending');
    try {
      const c = await driverActions.submit();
      navigate(`/conductor/expediente/${c.id}`, { replace: true });
    } catch {
      track('submit_failed', { attempt: attempts.current });
      setState('failed');
    }
  };

  return (
    <div className="flex flex-1 flex-col">
      <Stepper current="revisar" />
      <PageHeading>Revisa y envía</PageHeading>

      {missing && (
        <Notice tone="error" className="mb-4" title="Falta algún dato">
          <ul className="mt-1 list-disc pl-5">
            {errors.address && <li><Link to="/conductor/solicitud/ubicacion" className="underline">Añade dónde estás</Link></li>}
            {(errors.type || errors.canContinue || errors.description || errors.phone) && (
              <li><Link to="/conductor/solicitud/detalles" className="underline">Completa qué ha pasado y el teléfono</Link></li>
            )}
          </ul>
        </Notice>
      )}

      <div>
        <Block title="Ubicación" edit="/conductor/solicitud/ubicacion">
          <p>{location.address || <span className="text-ink-2">Sin indicar</span>}</p>
          {location.reference && <p className="text-ink-2">{location.reference}</p>}
        </Block>
        <Block title="Qué ha pasado" edit="/conductor/solicitud/detalles">
          <p>
            {incident.type ? INCIDENT_LABEL[incident.type] : 'Sin indicar'}
            {incident.canContinue && ` · ${CAN_CONTINUE_LABEL[incident.canContinue]}`}
          </p>
          {incident.description && <p className="text-ink-2">{incident.description}</p>}
        </Block>
        <Block title="Contacto" edit="/conductor/solicitud/detalles">
          <p className="tabular">{contact.phone}</p>
        </Block>
        <Block title="Fotos" edit="/conductor/solicitud/fotos">
          {photos.length ? (
            <ul className="mt-1 flex flex-wrap gap-2">
              {photos.map((p) => (
                <li key={p.id}><PhotoThumb photo={p} className="size-16 rounded-[6px]" alt={`Foto: ${PHOTO_VIEW_LABEL[p.view]}`} /></li>
              ))}
            </ul>
          ) : (
            <p className="text-ink-2">Sin fotos. Puedes añadirlas después de enviar.</p>
          )}
        </Block>
        <Block title="Vehículo y póliza">
          <p>{vehicle.make} {vehicle.model} · <span className="tabular">{vehicle.plate}</span></p>
          <p className="flex items-center gap-2 text-ink-2">{policy.insurer} · <span className="tabular">{policy.number}</span> <DemoTag /></p>
        </Block>
      </div>


      <p className="mt-4 text-[14px] text-ink-2">
        Demostración: la solicitud no llega a ninguna mutua real ni moviliza asistencia.
      </p>

      <ActionBar>
        {state === 'failed' && (
          <Notice tone="error" title="No se ha enviado. Tus datos siguen guardados.">
            Vuelve a intentarlo. No se creará una solicitud duplicada.
          </Notice>
        )}
        <Button variant="primary" size="lg" block icon={<IconSend />} loading={state === 'sending'} disabled={missing} onClick={send}>
          {state === 'sending' ? 'Enviando…' : state === 'failed' ? 'Reintentar el envío' : 'Enviar solicitud de asistencia'}
        </Button>
      </ActionBar>
    </div>
  );
}
