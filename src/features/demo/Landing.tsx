import { navigate, Link } from '../../lib/router';
import { driverActions } from '../../state/driver';
import { IconCar, IconColumns, IconList } from '../../ui/icons';
import { Button, Logo, Notice } from '../../ui/primitives';

const PATH = [
  'La conductora pide asistencia desde el móvil.',
  'El gestor recibe la solicitud e inicia la revisión.',
  'El gestor pide una aclaración concreta.',
  'La conductora responde desde su seguimiento.',
  'El gestor asigna una grúa simulada.',
  'La conductora ve el proveedor y el estado actualizado.',
  'El gestor marca la asistencia en camino y completa la atención.',
];

export function Landing() {
  const tryExample = () => {
    driverActions.loadExample();
    navigate(window.matchMedia('(min-width: 1100px)').matches ? '/dividida' : '/conductor/solicitud/fotos');
  };
  return (
    <main className="mx-auto w-full max-w-[960px] px-4 py-10 md:px-8 md:py-14">
      <Logo className="w-[220px] md:w-[280px]" />
      <p className="mt-4 text-[20px] font-medium">Right there with you.</p>
      <h1 className="mt-8 max-w-[680px] text-[32px] font-bold leading-[38px]">
        Asistencia al conductor que conecta a quien pide ayuda con quien la gestiona.
      </h1>
      <p className="mt-3 max-w-[640px] text-[17px] text-ink-2">
        Prototipo de una plataforma que contratan las mutuas. La conductora pide ayuda desde el móvil y el gestor
        revisa el mismo expediente desde su consola. Los cambios de uno aparecen en la vista del otro.
      </p>

      <Notice tone="neutral" className="mt-6 max-w-[680px]">
        Es una demostración con datos ficticios de «Mutua Demo». No envía solicitudes reales, no comprueba coberturas
        ni moviliza asistencia. Los proveedores y los tiempos son simulados.
      </Notice>

      <div className="mt-8 flex flex-wrap gap-3">
        <Button variant="primary" size="lg" onClick={tryExample}>Probar caso de ejemplo</Button>
      </div>

      <ul className="mt-6 grid gap-3 md:grid-cols-3">
        {[
          { to: '/conductor', icon: <IconCar />, title: 'Ver como conductora', body: 'Interfaz móvil para pedir ayuda con una mano y seguir el expediente.' },
          { to: '/gestor', icon: <IconList />, title: 'Ver como gestor', body: 'Bandeja de solicitudes y detalle del expediente con las acciones válidas.' },
          { to: '/dividida', icon: <IconColumns />, title: 'Vista dividida', body: 'Las dos vistas a la vez, para ver cómo viaja cada cambio.' },
        ].map((c) => (
          <li key={c.to}>
            <Link to={c.to} className="flex h-full flex-col rounded-[var(--radius-ui)] border border-line bg-surface p-5 hover:border-indigo">
              <span className="flex items-center gap-2 text-[18px] font-bold">{c.icon}{c.title}</span>
              <span className="mt-1 text-[15px] text-ink-2">{c.body}</span>
            </Link>
          </li>
        ))}
      </ul>

      <section aria-labelledby="path-h" className="mt-10 max-w-[680px]">
        <h2 id="path-h" className="text-[24px] font-bold leading-[30px]">Recorrido sugerido</h2>
        <ol className="mt-3 flex flex-col gap-2">
          {PATH.map((s, i) => (
            <li key={s} className="flex gap-3 text-[16px]">
              <span className="flex size-7 shrink-0 items-center justify-center rounded-[6px] bg-soft font-semibold tabular">{i + 1}</span>
              <span className="pt-0.5">{s}</span>
            </li>
          ))}
        </ol>
        <p className="mt-4 text-[15px] text-ink-2">
          También puedes abrir la conductora y el gestor en dos pestañas: se sincronizan. Los controles de demo permiten
          provocar un error de envío, iniciar un caso sin fotos o reiniciar los datos.{' '}
          <Link to="/acerca" className="font-medium text-ink underline underline-offset-2">Alcance y limitaciones</Link>
        </p>
      </section>
    </main>
  );
}
