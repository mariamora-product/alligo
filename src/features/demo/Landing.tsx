import { IconArrowRight, IconCar, IconColumns, IconHeadset } from '../../ui/icons';
import { Logo } from '../../ui/primitives';

/**
 * Entry of the project: choose which product to open. Each choice opens a
 * self-contained product (driver app or insurer console); there is no role
 * switch inside either of them.
 */
export function Landing() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center bg-canvas px-4 py-12">
      <div className="w-full max-w-[720px]">
        <Logo className="mx-auto w-[180px]" />
        <h1 className="mt-10 text-center text-[32px] font-bold leading-[38px]">¿Qué quieres ver?</h1>
        <p className="mx-auto mt-2 max-w-[520px] text-center text-[17px] text-ink-2">
          Entra como quien pide ayuda en carretera o como quien la gestiona desde la mutua.
        </p>

        <ul className="mt-8 grid gap-4 sm:grid-cols-2">
          <li>
            <a href="./conductor.html" className="group flex h-full flex-col rounded-[var(--radius-ui)] border border-line bg-surface p-6 hover:border-indigo">
              <span aria-hidden="true" className="flex size-12 items-center justify-center rounded-[var(--radius-ui)] bg-indigo text-white"><IconCar size={24} /></span>
              <span className="mt-4 text-[22px] font-bold leading-7" style={{ fontFamily: 'var(--font-display)' }}>María, conductora</span>
              <span className="mt-1 text-[15px] text-ink-2">Se le ha parado el coche y pide ayuda desde el móvil.</span>
              <span className="mt-5 inline-flex items-center gap-1.5 font-semibold">Abrir la app <IconArrowRight size={18} className="transition-transform group-hover:translate-x-0.5" /></span>
            </a>
          </li>
          <li>
            <a href="./index.html#/gestor" className="group flex h-full flex-col rounded-[var(--radius-ui)] border border-line bg-surface p-6 hover:border-indigo">
              <span aria-hidden="true" className="flex size-12 items-center justify-center rounded-[var(--radius-ui)] bg-indigo text-white"><IconHeadset size={24} /></span>
              <span className="mt-4 text-[22px] font-bold leading-7" style={{ fontFamily: 'var(--font-display)' }}>Javier, gestor de Mutua Solana</span>
              <span className="mt-1 text-[15px] text-ink-2">Atiende las solicitudes en la consola.</span>
              <span className="mt-1 text-[13px] font-medium text-ink-2 lg:hidden">Mejor en ordenador</span>
              <span className="mt-5 inline-flex items-center gap-1.5 font-semibold">Abrir la consola <IconArrowRight size={18} className="transition-transform group-hover:translate-x-0.5" /></span>
            </a>
          </li>
        </ul>

        <p className="mt-6 hidden text-center lg:block">
          <a href="./index.html#/dividida" className="inline-flex min-h-11 items-center gap-2 text-[15px] font-medium text-ink-2 underline-offset-2 hover:text-ink hover:underline">
            <IconColumns size={18} /> Ver las dos a la vez
          </a>
        </p>
        <p className="mt-10 text-center font-medium text-ink-2">Right there with you.</p>
      </div>
    </main>
  );
}
