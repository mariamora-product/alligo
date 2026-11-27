import { useEffect, useRef } from 'react';
import { useOnline } from '../../lib/network';
import { toast } from '../../ui/toast';
import { useCaseUpdates } from './notify';
import { navigate, OPENED_WITHOUT_ROUTE, useRoute } from '../../lib/router';
import { driverActions, driverStore, useDriver } from '../../state/driver';
import { CaseTracking } from './CaseTracking';
import { Legal } from './Legal';
import { DriverHome } from './DriverHome';
import { DriverFrame } from './layout';
import { PhotosStep } from './PhotosStep';
import { DetailsStep, LocationStep } from './RequestSteps';
import { ReviewStep } from './ReviewStep';
import { SafetyCheck } from './SafetyCheck';
import { DriverAccount } from './DriverAccount';

/** Routes under #/driver. Each screen is keyed by path so focus moves to its heading. */
export function DriverApp() {
  const { segments, path } = useRoute();

  // Typing on a phone: drop the sticky action bar into the flow so it never covers the field (see index.css).
  useEffect(() => {
    const isField = (t: EventTarget | null) =>
      t instanceof HTMLTextAreaElement || t instanceof HTMLSelectElement ||
      (t instanceof HTMLInputElement && !['checkbox', 'radio', 'button', 'submit', 'file'].includes(t.type));
    const on = (e: FocusEvent) => { if (isField(e.target)) document.body.classList.add('is-typing'); };
    // Moving focus from a field to the bar's own button must not move the bar under the pointer mid-click:
    // keep the layout until focus leaves the bar too.
    const inBar = (t: EventTarget | null) => t instanceof Element && !!t.closest('.action-bar');
    const off = (e: FocusEvent) => { if (!isField(e.relatedTarget) && !inBar(e.relatedTarget)) document.body.classList.remove('is-typing'); };
    document.addEventListener('focusin', on);
    document.addEventListener('focusout', off);
    return () => { document.removeEventListener('focusin', on); document.removeEventListener('focusout', off); document.body.classList.remove('is-typing'); };
  }, []);
  const [, a, b] = segments;

  // «Moment zero»: opening the insurer's link with nothing in progress lands
  // straight on the first question, as if she had just tapped «I need help».
  useCaseUpdates();

  // Queued request (sent without coverage): send it as soon as there is signal again.
  const online = useOnline();
  const queued = useDriver((s) => !!s.queuedAt);
  const sending = useRef(false);
  useEffect(() => {
    if (!queued || !online || sending.current) return;
    sending.current = true;
    driverActions.submit()
      .then((c) => { toast('Signal back: your request has been sent.'); navigate(`/driver/case/${c.id}`, { replace: true }); })
      .catch(() => { /* still no luck: stays queued, retried on the next change */ })
      .finally(() => { sending.current = false; });
  }, [queued, online]);

  useEffect(() => {
    const { myCaseIds, draft } = driverStore.get();
    const started = !!(draft.location.address || draft.incident.description || draft.incident.type || draft.photos.length);
    if (OPENED_WITHOUT_ROUTE && myCaseIds.length === 0 && !started) navigate('/driver/check', { replace: true });
  }, []);
  let screen = <DriverHome />;
  if (a === 'check') screen = <SafetyCheck />;
  else if (a === 'request') {
    screen = b === 'details' ? <DetailsStep /> : b === 'photos' ? <PhotosStep /> : b === 'review' ? <ReviewStep /> : <LocationStep />;
  } else if (a === 'case' && b) screen = <CaseTracking id={b} />;
  else if (a === 'privacy' || a === 'terms') screen = <Legal page={a} />;
  else if (a === 'account') screen = <DriverAccount />;
  return <DriverFrame><div key={path} className="flex flex-1 flex-col">{screen}</div></DriverFrame>;
}
