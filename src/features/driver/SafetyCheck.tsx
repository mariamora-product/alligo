import { useEffect } from 'react';
import { navigate } from '../../lib/router';
import { track } from '../../lib/analytics';
import { driverActions } from '../../state/driver';
import { IconCar, IconChevronRight, IconPhone } from '../../ui/icons';
import { Button, LinkButton, Notice } from '../../ui/primitives';
import { BackLink, PageHeading } from './layout';

/**
 * A short orientation question, not a diagnosis. The emergency branch stops the
 * form and points to emergency services; it never calls anyone automatically.
 */
export function SafetyCheck() {
  return (
    <>
      <BackLink to="/conductor">Inicio</BackLink>
      <PageHeading>Antes de empezar</PageHeading>
      <p className="mb-4 text-[17px]">¿Hay alguien herido o en peligro inmediato?</p>
      <div className="flex flex-col gap-3">
        {/* One tap: the phone asks to confirm the call (never automatic). When she comes back, the
            app shows the emergency screen so she can ask for the tow once everyone is safe. */}
        <a
          href="tel:112"
          onClick={() => { window.setTimeout(() => navigate('/conductor/emergencia'), 300); }}
          className="on-dark flex min-h-16 items-center gap-3 rounded-[var(--radius-ui)] bg-indigo px-4 py-3.5 text-white hover:bg-indigo-hover"
        >
          <span aria-hidden="true" className="flex size-10 shrink-0 items-center justify-center rounded-[var(--radius-ui)] bg-white text-indigo"><IconPhone size={22} /></span>
          <span className="flex-1">
            <span className="block text-[18px] font-semibold">Sí · Llamar al 112</span>
            <span className="block text-[14px] text-white/85">Personas heridas, fuego o peligro en la vía</span>
          </span>
        </a>
        <button
          className="flex min-h-16 items-center gap-3 rounded-[var(--radius-ui)] border border-line-strong bg-surface px-4 py-3 text-left hover:bg-soft"
          onClick={() => { driverActions.passSafetyCheck(); navigate('/conductor/solicitud/ubicacion'); }}
        >
          <span aria-hidden="true" className="flex size-10 shrink-0 items-center justify-center rounded-[var(--radius-ui)] bg-soft text-indigo"><IconCar size={22} /></span>
          <span className="flex-1">
            <span className="block text-[17px] font-semibold">No, necesito ayuda con el vehículo</span>
            <span className="block text-[14px] text-ink-2">Avería, accidente sin heridos u otro problema</span>
          </span>
          <IconChevronRight className="shrink-0" />
        </button>
      </div>
      <p className="mt-6 text-[14px] text-ink-2">
        Esta pregunta solo sirve para orientarte, no valora tu situación.
      </p>
    </>
  );
}

export function Emergency() {
  useEffect(() => track('emergency_branch_shown'), []);
  return (
    <>
      <BackLink to="/conductor/comprobacion" />
      <PageHeading>Llama a emergencias</PageHeading>
      <p className="text-[17px]">
        En España y en el resto de la Unión Europea el número de emergencias es el <strong>112</strong>.
        Si estás en otro país, usa su número local.
      </p>
      <LinkButton href="tel:112" variant="primary" size="lg" block className="mt-5" icon={<IconPhone />}>
        Llamar al 112
      </LinkButton>
      <Notice tone="neutral" className="mt-5">
        allígo no avisa a los servicios de emergencia ni llama por ti. Sigue las indicaciones de quien te atienda.
      </Notice>
      <div className="mt-8 border-t border-line pt-5">
        <p className="text-[15px]">Cuando la situación esté atendida y estéis a salvo, puedes pedir asistencia para el vehículo.</p>
        <Button variant="secondary" block className="mt-3"
          onClick={() => { driverActions.passSafetyCheck(); navigate('/conductor/solicitud/ubicacion'); }}>
          Pedir asistencia para el vehículo
        </Button>
      </div>
    </>
  );
}
