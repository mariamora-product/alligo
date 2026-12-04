import { IconArrowRight, IconCar, IconColumns, IconHeadset } from '../../ui/icons';
import { AnimatedLogo } from '../../ui/AnimatedLogo';

/**
 * Entry of the project: choose which product to open. Each choice opens a
 * self-contained product (driver app or insurer console); there is no role
 * switch inside either of them.
 */
export function Landing() {
  return (
    <main className="on-dark flex min-h-dvh flex-col items-center justify-center bg-indigo px-4 py-12 text-white">
      <div className="w-full max-w-[720px]">
        <AnimatedLogo tone="white" className="mx-auto w-[180px]" />
        <h1 className="mt-10 text-center text-[32px] font-bold leading-[38px] text-white">What would you like to see?</h1>
        <p className="mx-auto mt-2 max-w-[520px] text-center text-[17px] text-white/80">
          Step in as the person asking for roadside help, or as the insurer’s agent handling it.
        </p>

        <ul className="mt-8 grid gap-4 sm:grid-cols-2">
          <li>
            <a href="./driver.html" className="group flex h-full flex-col rounded-[16px] bg-white p-8 text-ink transition-[background-color,transform] duration-200 ease-out hover:-translate-y-1 hover:bg-indigo-soft active:translate-y-0 active:bg-pressed focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white motion-reduce:transition-none motion-reduce:hover:translate-y-0">
              {/* Both cards say where each product is meant to be used, as in SRC: the pair reads as a choice of device too. */}
              <span className="flex items-start justify-between gap-3">
                <span aria-hidden="true" className="flex size-12 items-center justify-center rounded-[var(--radius-ui)] bg-indigo text-white"><IconCar size={27} /></span>
                <span className="inline-flex items-center rounded-[4px] bg-[var(--color-badge-received-bg)] px-2 py-1 text-[13px] font-semibold text-[var(--color-badge-received-fg)]">Best on a phone</span>
              </span>
              <span className="mt-4 text-[22px] font-bold leading-7" style={{ fontFamily: 'var(--font-display)' }}>María, driver</span>
              <span className="mt-1 text-[15px] text-ink-2">Her car broke down. She asks for help from her phone.</span>
              <span className="mt-auto inline-flex items-center gap-1.5 pt-5 font-semibold">Open the app <IconArrowRight size={18} className="transition-transform duration-200 group-hover:translate-x-1" /></span>
            </a>
          </li>
          <li>
            <a href="./index.html#/console" className="group flex h-full flex-col rounded-[16px] bg-white p-8 text-ink transition-[background-color,transform] duration-200 ease-out hover:-translate-y-1 hover:bg-indigo-soft active:translate-y-0 active:bg-pressed focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white motion-reduce:transition-none motion-reduce:hover:translate-y-0">
              <span className="flex items-start justify-between gap-3">
                <span aria-hidden="true" className="flex size-12 items-center justify-center rounded-[var(--radius-ui)] bg-indigo text-white"><IconHeadset size={22} /></span>
                <span className="inline-flex items-center rounded-[4px] bg-[var(--color-badge-received-bg)] px-2 py-1 text-[13px] font-semibold text-[var(--color-badge-received-fg)]">Best on a computer</span>
              </span>
              <span className="mt-4 text-[22px] font-bold leading-7" style={{ fontFamily: 'var(--font-display)' }}>Javier, agent</span>
              <span className="mt-1 text-[15px] text-ink-2">He handles her request from the insurer’s console.</span>
              <span className="mt-auto inline-flex items-center gap-1.5 pt-5 font-semibold">Open the console <IconArrowRight size={18} className="transition-transform duration-200 group-hover:translate-x-1" /></span>
            </a>
          </li>
        </ul>

        {/* A third way in, quieter than the two cards (a soft fill, no border, no arrow) and marked «Advanced»: two screens at once only make sense once
            you know what each one is. No instructions inside the split view: the label sets the expectation. */}
        <div className="mt-8 hidden flex-col items-center gap-2 lg:flex">
          <a href="./index.html#/split"
            className="inline-flex min-h-12 items-center gap-2.5 rounded-[var(--radius-ui)] bg-white/[0.08] px-5 text-[15px] font-semibold text-white transition-colors hover:bg-white/[0.14] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">
            <IconColumns size={18} /> See both side by side
            <span className="rounded-full bg-white/10 px-2 py-0.5 text-[12px] font-medium text-white/75">Advanced</span>
          </a>
          <p className="text-[14px] text-white/70">Both apps at once. Best once you’ve tried one of them.</p>
        </div>
      </div>
    </main>
  );
}
