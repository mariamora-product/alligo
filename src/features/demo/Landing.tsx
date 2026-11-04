import { IconArrowRight, IconCar, IconColumns, IconHeadset } from '../../ui/icons';
import { AnimatedLogo } from '../../ui/AnimatedLogo';

/**
 * Entry of the project: choose which product to open. Each choice opens a
 * self-contained product (driver app or insurer console); there is no role
 * switch inside either of them.
 */
export function Landing() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center bg-canvas px-4 py-12">
      <div className="w-full max-w-[720px]">
        <AnimatedLogo className="mx-auto w-[180px]" />
        <h1 className="mt-10 text-center text-[32px] font-bold leading-[38px]">What would you like to see?</h1>
        <p className="mx-auto mt-2 max-w-[520px] text-center text-[17px] text-ink-2">
          Step in as the person asking for roadside help, or as the insurer’s agent handling it.
        </p>

        <ul className="mt-8 grid gap-4 sm:grid-cols-2">
          <li>
            <a href="./driver.html" className="group flex h-full flex-col rounded-[var(--radius-ui)] border border-line bg-surface p-6 hover:border-indigo">
              <span aria-hidden="true" className="flex size-12 items-center justify-center rounded-[var(--radius-ui)] bg-indigo text-white"><IconCar size={24} /></span>
              <span className="mt-4 text-[22px] font-bold leading-7" style={{ fontFamily: 'var(--font-display)' }}>María, driver</span>
              <span className="mt-1 text-[15px] text-ink-2">Her car has broken down and she asks for help from her phone.</span>
              <span className="mt-auto inline-flex items-center gap-1.5 pt-5 font-semibold">Open the app <IconArrowRight size={18} className="transition-transform group-hover:translate-x-0.5" /></span>
            </a>
          </li>
          <li>
            <a href="./index.html#/console" className="group flex h-full flex-col rounded-[var(--radius-ui)] border border-line bg-surface p-6 hover:border-indigo">
              <span className="flex items-start justify-between gap-3">
                <span aria-hidden="true" className="flex size-12 items-center justify-center rounded-[var(--radius-ui)] bg-indigo text-white"><IconHeadset size={24} /></span>
                <span className="rounded-full bg-soft px-2.5 py-1 text-[12px] font-medium text-ink-2 lg:hidden">Best on a computer</span>
              </span>
              <span className="mt-4 text-[22px] font-bold leading-7" style={{ fontFamily: 'var(--font-display)' }}>Javier, Solana Mutual agent</span>
              <span className="mt-1 text-[15px] text-ink-2">Handles requests in the console.</span>
              <span className="mt-auto inline-flex items-center gap-1.5 pt-5 font-semibold">Open the console <IconArrowRight size={18} className="transition-transform group-hover:translate-x-0.5" /></span>
            </a>
          </li>
        </ul>

        <p className="mt-6 hidden text-center lg:block">
          <a href="./index.html#/split" className="inline-flex min-h-11 items-center gap-2 text-[15px] font-medium text-ink-2 underline-offset-2 hover:text-ink hover:underline">
            <IconColumns size={18} /> See both side by side
          </a>
        </p>
        <p className="mt-10 text-center font-medium text-ink-2">Right there with you.</p>
      </div>
    </main>
  );
}
