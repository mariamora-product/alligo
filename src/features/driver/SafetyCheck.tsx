import { navigate } from '../../lib/router';
import { track } from '../../lib/analytics';
import { driverActions } from '../../state/driver';
import { IconCar, IconChevronRight, IconPhone } from '../../ui/icons';
import { BackLink, PageHeading } from './layout';

/**
 * A short orientation question, not a diagnosis. The emergency option is the call
 * to 112 itself (one tap); the phone asks to confirm, so nothing is automatic.
 */
export function SafetyCheck() {
  return (
    <>
      <BackLink to="/conductor">Inicio</BackLink>
      <PageHeading>Antes de empezar</PageHeading>
      <p className="mb-4 text-[17px]">¿Hay alguien herido o en peligro inmediato?</p>
      <div className="flex flex-col gap-3">
        {/* One tap: the link itself is the call. The phone shows its own confirmation; nothing is
            dialled automatically and the app stays on this screen, so after the call she can ask for the tow. */}
        <a
          href="tel:112"
          onClick={() => track('emergency_call_tapped')}
          className="flex min-h-16 items-center gap-3 rounded-[var(--radius-ui)] border-2 border-coral bg-surface px-4 py-3.5 shadow-[0_2px_10px_rgba(255,78,69,0.14)] hover:bg-soft"
        >
          <span aria-hidden="true" className="flex size-10 shrink-0 items-center justify-center rounded-[var(--radius-ui)] bg-coral text-ink"><IconPhone size={22} /></span>
          <span className="flex-1">
            <span className="block text-[18px] font-semibold">Sí · Llamar al 112</span>
            <span className="block text-[14px] text-ink-2">Personas heridas, fuego o peligro en la vía</span>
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
