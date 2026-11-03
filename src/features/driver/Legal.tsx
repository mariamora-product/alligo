import { BackLink, PageHeading } from './layout';

/** Short, plain-language legal pages, as any insurer's app has. Content is illustrative. */
export function Legal({ page }: { page: 'privacidad' | 'condiciones' }) {
  return (
    <>
      <BackLink to="/conductor">Inicio</BackLink>
      {page === 'privacidad' ? (
        <>
          <PageHeading>Privacidad</PageHeading>
          <div className="flex flex-col gap-4 text-[15px]">
            <p>Mutua Solana trata tus datos para prestarte la asistencia en carretera incluida en tu póliza.</p>
            <p><strong>Qué usamos.</strong> Tu ubicación, lo que nos cuentas de la incidencia, las fotos que decidas añadir y tu teléfono de contacto.</p>
            <p><strong>Quién lo ve.</strong> El equipo de asistencia de Mutua Solana y el proveedor que va a ayudarte, solo lo necesario para llegar hasta ti.</p>
            <p><strong>Cuánto tiempo.</strong> La ubicación deja de usarse cuando termina la asistencia. El resto se conserva según exige la normativa de seguros.</p>
            <p><strong>Tus derechos.</strong> Puedes pedir acceso, rectificación o supresión de tus datos a través de tu área de cliente.</p>
          </div>
        </>
      ) : (
        <>
          <PageHeading>Condiciones del servicio</PageHeading>
          <div className="flex flex-col gap-4 text-[15px]">
            <p>La asistencia en carretera está incluida en tu póliza de Mutua Solana, según las coberturas y límites que figuran en ella.</p>
            <p>Los tiempos que ves en la app son estimaciones y pueden cambiar por el tráfico, el tiempo o la disponibilidad de proveedores.</p>
            <p>En una emergencia con personas heridas o peligro en la vía, llama siempre al 112.</p>
          </div>
        </>
      )}
    </>
  );
}
