import { DEMO_DRIVER } from '../../domain/seed';
import { STATUS_COPY } from '../../domain/labels';
import { navigate, Link } from '../../lib/router';
import { fmtAge } from '../../lib/time';
import { useNow } from '../../lib/useNow';
import { useCases } from '../../state/cases';
import { useDriver } from '../../state/driver';
import { IconCar, IconChevronRight, IconShield } from '../../ui/icons';
import { Button, DemoTag, StatusTag } from '../../ui/primitives';
import { PageHeading } from './layout';

export function DriverHome() {
  const now = useNow();
  const myIds = useDriver((s) => s.myCaseIds);
  const draft = useDriver((s) => s.draft);
  const cases = useCases();
  const mine = myIds.map((id) => cases.find((c) => c.id === id)).filter((c) => !!c);
  const active = mine.find((c) => c.status !== 'completed');
  const draftStarted = !!(draft.location.address || draft.incident.description || draft.incident.type || draft.photos.length);
  const { vehicle, policy } = DEMO_DRIVER;

  return (
    <>
      <PageHeading eyebrow="Hola, Lucía">¿En qué te ayudamos?</PageHeading>

      {active && (
        <Link to={`/conductor/expediente/${active.id}`}
          className="mb-4 block rounded-[var(--radius-ui)] border-2 border-indigo bg-surface p-4 hover:bg-soft">
          <span className="flex items-center justify-between gap-3">
            <span>
              <span className="block text-[14px] font-medium text-ink-2">Tienes una solicitud en curso · {active.id}</span>
              <span className="mt-1 block text-[18px] font-semibold">{STATUS_COPY[active.status].driver}</span>
            </span>
            <IconChevronRight />
          </span>
          <span className="mt-2 block text-[15px] text-ink">Ver seguimiento</span>
        </Link>
      )}

      <section aria-labelledby="veh" className="rounded-[var(--radius-ui)] border border-line bg-surface p-4">
        <div className="flex items-start justify-between gap-3">
          <h2 id="veh" className="flex items-center gap-2 text-[18px] font-bold"><IconCar /> Tu vehículo</h2>
          <DemoTag>Demo</DemoTag>
        </div>
        <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-[15px]">
          <dt className="text-ink-2">Coche</dt><dd>{vehicle.make} {vehicle.model} · {vehicle.color} · {vehicle.year}</dd>
          <dt className="text-ink-2">Matrícula</dt><dd className="tabular">{vehicle.plate}</dd>
          <dt className="text-ink-2">Mutua</dt><dd>{policy.insurer}</dd>
          <dt className="text-ink-2">Póliza</dt><dd className="tabular">{policy.number}</dd>
          <dt className="sr-only">Origen</dt><dd className="sr-only">Datos de demostración</dd>
        </dl>
        <p className="mt-3 flex items-start gap-2 text-[13px] text-ink-2">
          <IconShield size={16} className="mt-0.5 shrink-0" />
          La cobertura no se comprueba en esta demostración.
        </p>
      </section>

      <div className="mt-6 flex flex-col gap-2">
        {draftStarted ? (
          <>
            <Button variant="primary" size="lg" block onClick={() => navigate('/conductor/solicitud/ubicacion')}>
              Continuar mi solicitud
            </Button>
            <p className="text-center text-[14px] text-ink-2">Tus datos siguen guardados en este dispositivo.</p>
          </>
        ) : (
          <Button variant="primary" size="lg" block onClick={() => navigate('/conductor/comprobacion')}>
            Necesito asistencia
          </Button>
        )}
      </div>

      {mine.length > 0 && (
        <section aria-labelledby="mine" className="mt-8">
          <h2 id="mine" className="mb-2 text-[18px] font-bold">Tus solicitudes</h2>
          <ul className="divide-y divide-line rounded-[var(--radius-ui)] border border-line bg-surface">
            {mine.map((c) => (
              <li key={c.id}>
                <Link to={`/conductor/expediente/${c.id}`} className="flex min-h-14 items-center justify-between gap-3 px-4 py-3 hover:bg-soft">
                  <span>
                    <span className="block font-semibold tabular">{c.id}</span>
                    <span className="block text-[13px] text-ink-2">Enviada {fmtAge(c.submittedAt ?? c.createdAt, now)}</span>
                  </span>
                  <StatusTag status={c.status} audience="driver" />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <p className="mt-auto pt-10 text-center font-medium text-ink-2">Right there with you.</p>
    </>
  );
}
