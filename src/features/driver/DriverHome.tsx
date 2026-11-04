import { FINAL_STATUSES } from '../../domain/machine';
import { useDriverPolicy } from '../../state/demo';
import { INSURER_PHONE, telHref } from '../../domain/providers';
import { DEMO_DRIVER } from '../../domain/seed';
import { STATUS_COPY } from '../../domain/labels';
import { navigate, Link } from '../../lib/router';
import { fmtAge } from '../../lib/time';
import { useNow } from '../../lib/useNow';
import { useCases } from '../../state/cases';
import { useDriver } from '../../state/driver';
import { IconCar, IconChevronRight, IconPhone } from '../../ui/icons';
import { Button, LinkButton, Notice, StatusTag } from '../../ui/primitives';
import { ActionBar, PageHeading } from './layout';
import { CoverageSummary } from '../../ui/Coverage';
import { policyActive } from '../../domain/policy';
import { InsurerLine } from './CaseTracking';

export function DriverHome() {
  const now = useNow();
  const myIds = useDriver((s) => s.myCaseIds);
  const draft = useDriver((s) => s.draft);
  const cases = useCases();
  const mine = myIds.map((id) => cases.find((c) => c.id === id)).filter((c) => !!c);
  const active = mine.find((c) => !FINAL_STATUSES.includes(c.status));
  // The request in progress already has its card at the top; the list keeps only the rest.
  const others = mine.filter((c) => c !== active);
  const draftStarted = !!(draft.location.address || draft.incident.description || draft.incident.type || draft.photos.length);
  const { vehicle } = DEMO_DRIVER;
  const policy = useDriverPolicy(DEMO_DRIVER.policy);
  const lapsed = !policyActive(policy);

  return (
    <>
      <PageHeading eyebrow="Hola, María">¿En qué te ayudamos?</PageHeading>

      {/* A lapsed policy never blocks asking for help: the insurer decides cover, often with a cost. */}
      {lapsed && (
        <Notice tone="error" className="mb-4" title={`Tu póliza venció el ${policy.validUntil.split('-').reverse().join('/')}`}
          action={<LinkButton href={telHref(INSURER_PHONE)} variant="secondary" icon={<IconPhone size={18} />}>Llamar a Mutua Solana</LinkButton>}>
          Puedes pedir asistencia igualmente: Mutua Solana te dirá si está cubierta o si tiene coste. Para renovarla, llama o entra en tu área de cliente.
        </Notice>
      )}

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
        <div className="mt-2 flex items-center gap-4">
          {vehicle.photo && (
            <img src={`./${vehicle.photo}`} alt={`${vehicle.make} ${vehicle.model} ${vehicle.color.toLowerCase()}`}
              className="aspect-[3/2] w-[132px] shrink-0 object-contain" />
          )}
          <dl className="min-w-0 text-[15px]">
            <dt className="sr-only">Coche</dt><dd className="font-semibold">{vehicle.make} {vehicle.model}</dd>
            <dt className="sr-only">Color y año</dt><dd className="text-ink-2">{vehicle.color} · {vehicle.year}</dd>
            <dt className="sr-only">Matrícula</dt><dd className="tabular">{vehicle.plate}</dd>
            <dt className="sr-only">Póliza</dt><dd className="text-[14px] text-ink-2">Póliza <span className="whitespace-nowrap tabular">{policy.number}</span></dd>
          </dl>
        </div>
        <details className="group mt-4 border-t border-line pt-1">
          <summary className="-mx-1 flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 rounded-[var(--radius-ui)] px-1 hover:bg-soft [&::-webkit-details-marker]:hidden">
            <span>
              <span className="block text-[15px] font-semibold">Tu asistencia en carretera</span>
              <span className="block text-[13px] text-ink-2">{policyActive(policy) ? `Vigente hasta el ${policy.validUntil.split('-').reverse().join('/')}` : 'Póliza vencida'}</span>
            </span>
            <IconChevronRight size={18} className="shrink-0 transition-transform group-open:rotate-90" />
          </summary>
          <div className="pb-1 pt-2">
            <CoverageSummary policy={policy} hideValidity />
            <p className="mt-3 text-[13px] text-ink-2">Pagos, renovación y el resto de tu póliza, en el área de cliente de Mutua Solana.</p>
          </div>
        </details>
      </section>
      {!lapsed && <div className="mt-4 text-center"><InsurerLine /></div>}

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

      <div className="pb-2 pt-8 text-center">
        <p className="font-medium text-ink-2">Right there with you.</p>
      </div>
      {/* Sticky at the bottom, like «Continuar» in the rest of the flow: always within thumb reach.
          One request at a time: while one is in progress, its card at the top is the action. */}
      {!active && (
        <ActionBar>
          {draftStarted ? (
            <>
              <Button variant="primary" size="lg" block onClick={() => navigate('/conductor/solicitud/ubicacion')}>
                Continuar mi solicitud
              </Button>
              <p className="text-center text-[13px] text-ink-2">Tus datos siguen guardados en este dispositivo.</p>
            </>
          ) : (
            <Button variant="primary" size="lg" block onClick={() => navigate('/conductor/comprobacion')}>
              Necesito asistencia
            </Button>
          )}
        </ActionBar>
      )}
    </>
  );
}
