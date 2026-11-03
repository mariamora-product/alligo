import { useRoute } from '../../lib/router';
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
  let screen = <DriverHome />;
  if (a === 'comprobacion') screen = <SafetyCheck />;
  else if (a === 'emergencia') screen = <Emergency />;
  else if (a === 'solicitud') {
    screen = b === 'detalles' ? <DetailsStep /> : b === 'fotos' ? <PhotosStep /> : b === 'revisar' ? <ReviewStep /> : <LocationStep />;
  } else if (a === 'expediente' && b) screen = <CaseTracking id={b} />;
  return <DriverFrame><div key={path} className="flex flex-1 flex-col">{screen}</div></DriverFrame>;
}
