import { navigate } from '../../lib/router';
import { track } from '../../lib/analytics';
import { driverActions, useDriver } from '../../state/driver';
import { IconCar, IconChevronRight, IconPhone } from '../../ui/icons';
import { BackLink, PageHeading } from './layout';

/**
 * A short orientation question, not a diagnosis. The emergency option is the call
 * to 112 itself (one tap); the phone asks to confirm, so nothing is automatic.
 */
export function SafetyCheck() {
  const called = useDriver((s) => !!s.draft.incident.emergencyCalled);
  return (
    <>
      <BackLink to="/driver">Home</BackLink>
      {/* The question is the heading: it's the only thing to read on this screen. */}
      <PageHeading eyebrow="Before you start">Is anyone hurt or in immediate danger?</PageHeading>
      <div className="flex flex-col gap-3">
        {/* One tap: the link itself is the call. The phone shows its own confirmation; nothing is
            dialled automatically and the app stays on this screen, so after the call she can ask for the tow. */}
        <a
          href="tel:112"
          onClick={() => { track('emergency_call_tapped'); driverActions.markEmergencyCalled(); }}
          className="flex min-h-20 items-center gap-4 rounded-[var(--radius-ui)] border border-[var(--color-danger)] bg-[var(--color-danger-bg)] px-4 py-3 hover:bg-[var(--color-danger-bg-hover)]"
        >
          <span aria-hidden="true" className="flex size-12 shrink-0 items-center justify-center rounded-[var(--radius-ui)] bg-[var(--color-danger)] text-white"><IconPhone size={22} /></span>
          <span className="flex-1">
            <span className="block text-[17px] font-semibold">Yes · Call 112</span>
            <span className="block text-[15px] text-ink-2">Injuries, fire or danger on the road</span>
          </span>
        </a>
        <button
          className="flex min-h-20 items-center gap-4 rounded-[var(--radius-ui)] border border-line-strong bg-surface px-4 py-3 text-left hover:bg-hover active:bg-pressed"
          onClick={() => { driverActions.passSafetyCheck(); navigate('/driver/request/location'); }}
        >
          <span aria-hidden="true" className="flex size-12 shrink-0 items-center justify-center rounded-[var(--radius-ui)] bg-indigo text-white"><IconCar size={27} /></span>
          <span className="flex-1">
            {/* After the call the same button reads as the next step, not as «No». */}
            <span className="block text-[17px] font-semibold">{called ? 'I’ve called 112 · Ask for help with the car' : 'No, I need help with the car'}</span>
            <span className="block text-[15px] text-ink-2">{called ? 'We’ll tell the agent you called 112' : 'Breakdown, accident without injuries or another problem'}</span>
          </span>
          <IconChevronRight className="shrink-0" />
        </button>
      </div>
      <p className="mt-6 text-[15px] text-ink-2">
        This question only helps point you the right way; it doesn’t assess your situation.
      </p>
    </>
  );
}
