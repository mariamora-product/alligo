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

/** Routes under #/conductor. Each screen is keyed by path so focus moves to its heading. */
export function DriverApp() {
  const { segments, path } = useRoute();

  // Typing on a phone: drop the sticky action bar into the flow so it never covers the field (see index.css).
  useEffect(() => {
    const isField = (t: EventTarget | null) =>
      t instanceof HTMLTextAreaElement || t instanceof HTMLSelectElement ||
      (t instanceof HTMLInputElement && !['checkbox', 'radio', 'button', 'submit', 'file'].includes(t.type));
    const on = (e: FocusEvent) => { if (isField(e.target)) document.body.classList.add('is-typing'); };
    const off = (e: FocusEvent) => { if (!isField(e.relatedTarget)) document.body.classList.remove('is-typing'); };
    document.addEventListener('focusin', on);
    document.addEventListener('focusout', off);
    return () => { document.removeEventListener('focusin', on); document.removeEventListener('focusout', off); document.body.classList.remove('is-typing'); };
  }, []);
  const [, a, b] = segments;

  // «Momento cero»: opening the insurer's link with nothing in progress lands
  // straight on the first question, as if she had just tapped «Necesito asistencia».
  useCaseUpdates();

  // Queued request (sent without coverage): send it as soon as there is signal again.
  const online = useOnline();
  const queued = useDriver((s) => !!s.queuedAt);
  const sending = useRef(false);
  useEffect(() => {
    if (!queued || !online || sending.current) return;
    sending.current = true;
    driverActions.submit()
      .then((c) => { toast('Señal recuperada: tu solicitud se ha enviado.'); navigate(`/conductor/expediente/${c.id}`, { replace: true }); })
      .catch(() => { /* still no luck: stays queued, retried on the next change */ })
      .finally(() => { sending.current = false; });
  }, [queued, online]);

  useEffect(() => {
    const { myCaseIds, draft } = driverStore.get();
    const started = !!(draft.location.address || draft.incident.description || draft.incident.type || draft.photos.length);
    if (OPENED_WITHOUT_ROUTE && myCaseIds.length === 0 && !started) navigate('/conductor/comprobacion', { replace: true });
  }, []);
  let screen = <DriverHome />;
  if (a === 'comprobacion') screen = <SafetyCheck />;
  else if (a === 'solicitud') {
    screen = b === 'detalles' ? <DetailsStep /> : b === 'fotos' ? <PhotosStep /> : b === 'revisar' ? <ReviewStep /> : <LocationStep />;
  } else if (a === 'expediente' && b) screen = <CaseTracking id={b} />;
  else if (a === 'privacidad' || a === 'condiciones') screen = <Legal page={a} />;
  return <DriverFrame><div key={path} className="flex flex-1 flex-col">{screen}</div></DriverFrame>;
}
