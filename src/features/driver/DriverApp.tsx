import { useEffect } from 'react';
import { navigate, OPENED_WITHOUT_ROUTE, useRoute } from '../../lib/router';
import { driverStore } from '../../state/driver';
import { CaseTracking } from './CaseTracking';
import { DriverHome } from './DriverHome';
import { DriverFrame } from './layout';
import { PhotosStep } from './PhotosStep';
import { DetailsStep, LocationStep } from './RequestSteps';
import { ReviewStep } from './ReviewStep';
import { Emergency, SafetyCheck } from './SafetyCheck';

/** Routes under #/conductor. Each screen is keyed by path so focus moves to its heading. */
export function DriverApp() {
  const { segments, path } = useRoute();
  const [, a, b] = segments;

  // «Momento cero»: opening the insurer's link with nothing in progress lands
  // straight on the first question, as if she had just tapped «Necesito asistencia».
  useEffect(() => {
    const { myCaseIds, draft } = driverStore.get();
    const started = !!(draft.location.address || draft.incident.description || draft.incident.type || draft.photos.length);
    if (OPENED_WITHOUT_ROUTE && myCaseIds.length === 0 && !started) navigate('/conductor/comprobacion', { replace: true });
  }, []);
  let screen = <DriverHome />;
  if (a === 'comprobacion') screen = <SafetyCheck />;
  else if (a === 'emergencia') screen = <Emergency />;
  else if (a === 'solicitud') {
    screen = b === 'detalles' ? <DetailsStep /> : b === 'fotos' ? <PhotosStep /> : b === 'revisar' ? <ReviewStep /> : <LocationStep />;
  } else if (a === 'expediente' && b) screen = <CaseTracking id={b} />;
  return <DriverFrame><div key={path} className="flex flex-1 flex-col">{screen}</div></DriverFrame>;
}
