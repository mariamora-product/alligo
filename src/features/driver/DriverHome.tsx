import { DEMO_DRIVER } from '../../domain/seed';
import { STATUS_COPY } from '../../domain/labels';
import { navigate, Link } from '../../lib/router';
import { fmtAge } from '../../lib/time';
import { useNow } from '../../lib/useNow';
import { useCases } from '../../state/cases';
import { useDriver } from '../../state/driver';
import { IconCar, IconChevronRight } from '../../ui/icons';
import { Button, StatusTag } from '../../ui/primitives';
import { PageHeading } from './layout';
import { CoverageSummary } from '../../ui/Coverage';
import { InsurerLine } from './CaseTracking';

export function DriverHome() {
  const now = useNow();
  const myIds = useDriver((s) => s.myCaseIds);
  const draft = useDriver((s) => s.draft);
  const cases = useCases();
  const mine = myIds.map((id) => cases.find((c) => c.id === id)).filter((c) => !!c);
  const active = mine.find((c) => c.status !== 'completed');
  // The request in progress already has its card at the top; the list keeps only the rest.
  const others = mine.filter((c) => c !== active);
  const draftStarted = !!(draft.location.address || draft.incident.description || draft.incident.type || draft.photos.length);
  const { vehicle, policy } = DEMO_DRIVER;

  return (
    <>
      <PageHeading eyebrow="Hola, María">¿En qué te ayudamos?</PageHeading>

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
        <h2 id="veh" className="flex items-center gap-2 text-[18px] font-bold"><IconCar /> Tu vehículo</h2>
        {vehicle.photo && (
          <img src={`./${vehicle.photo}`} alt={`${vehicle.make} ${vehicle.model} ${vehicle.color.toLowerCase()}`}
            className="mx-auto mt-2 aspect-[3/2] w-full max-w-[340px] object-contain" />
        )}
        <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-[15px]">
          <dt className="text-ink-2">Coche</dt><dd>{vehicle.make} {vehicle.model} · {vehicle.color} · {vehicle.year}</dd>
          <dt className="text-ink-2">Matrícula</dt><dd className="tabular">{vehicle.plate}</dd>
          <dt className="text-ink-2">Mutua</dt><dd>{policy.insurer}</dd>
          <dt className="text-ink-2">Póliza</dt><dd className="tabular">{policy.number}</dd>
        </dl>
        <div className="mt-4 border-t border-line pt-4">
          <h3 className="mb-1 font-sans text-[15px] font-semibold">Tu asistencia en carretera</h3>
          <CoverageSummary policy={policy} />
          <p className="mt-3 text-[13px] text-ink-2">Pagos, renovación y el resto de tu póliza, en el área de cliente de Mutua Solana.</p>
        </div>
      </section>

      {/* One request at a time: while one is in progress, its card at the top is the main action. */}
      <div className="mt-6 flex flex-col gap-2">
        {active ? null : draftStarted ? (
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
        <div className="mt-2 text-center"><InsurerLine /></div>
      </div>

      {others.length > 0 && (
        <section aria-labelledby="mine" className="mt-8">
          <h2 id="mine" className="mb-2 text-[18px] font-bold">{active ? 'Solicitudes anteriores' : 'Tus solicitudes'}</h2>
          <ul className="divide-y divide-line rounded-[var(--radius-ui)] border border-line bg-surface">
            {others.map((c) => (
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

      <div className="mt-auto pt-10 text-center">
        <p className="font-medium text-ink-2">Right there with you.</p>
      </div>
    </>
  );
}
