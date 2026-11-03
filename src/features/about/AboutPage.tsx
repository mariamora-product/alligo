import type { ReactNode } from 'react';

function Block({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-8">
      <h2 className="text-[24px] font-bold leading-[30px]">{title}</h2>
      <div className="mt-2 flex flex-col gap-2 text-[16px]">{children}</div>
    </section>
  );
}

/** What the demo is, what is simulated and what is deliberately out of scope. No empty screens elsewhere. */
export function AboutPage() {
  return (
    <main className="mx-auto w-full max-w-[760px] px-4 py-10 md:px-8">
      <h1 className="text-[32px] font-bold leading-[38px]">Alcance y limitaciones</h1>
      <p className="mt-3 text-[17px] text-ink-2">
        allígo es un prototipo de portfolio. Las decisiones de producto son hipótesis de diseño, no conclusiones de
        investigación. No afirma reducir tiempos, costes ni llamadas: son resultados que habría que medir.
      </p>

      <Block title="Qué es simulado">
        <ul className="list-disc pl-5">
          <li>Una única mutua ficticia, «Mutua Demo», con póliza y vehículo precargados. La cobertura no se comprueba.</li>
          <li>Proveedores de grúa y horas de llegada: inventados. No se moviliza ninguna asistencia.</li>
          <li>El selector de rol es una herramienta de presentación, no un inicio de sesión.</li>
          <li>La ubicación GPS no se convierte en dirección (sin APIs externas). La «ubicación de ejemplo» está marcada como simulada.</li>
          <li>Los envíos tienen una latencia simulada y pueden fallar a propósito desde los controles de demo.</li>
        </ul>
      </Block>

      <Block title="Dónde viven los datos">
        <p>
          Todo se guarda en este navegador: los expedientes en localStorage y las fotos en IndexedDB. Si abres la
          conductora y el gestor en dos pestañas del mismo navegador, los cambios se sincronizan. En otro navegador o
          dispositivo no se ven: no hay servidor.
        </p>
      </Block>

      <Block title="Fuera del MVP">
        <p>No se han construido pantallas vacías para aparentar amplitud. Quedan fuera:</p>
        <ul className="list-disc pl-5">
          <li>Varias aseguradoras y permisos empresariales avanzados.</li>
          <li>Facturación, gestión completa de siniestros, indemnizaciones y peritación automática.</li>
          <li>Diagnóstico de daños, cálculo de costes o decisión de cobertura con IA.</li>
          <li>Chat en tiempo real y panel de analítica.</li>
          <li>Integraciones con aseguradoras, mapas de pago y despacho real de grúas.</li>
        </ul>
      </Block>
    </main>
  );
}
