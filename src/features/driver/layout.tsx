import { useEffect, useRef, type ReactNode } from 'react';
import clsx from 'clsx';
import { IN_PHONE, IS_EMBED, Link } from '../../lib/router';
import { DemoControls } from '../../app/DemoControls';
import { PhoneStatusBar } from '../demo/PhoneStatusBar';
import { IconChevronLeft, IconSignalOff } from '../../ui/icons';
import { useOnline } from '../../lib/network';
import { Logo, textActionCls } from '../../ui/primitives';

/**
 * Driver surface: a single column sized for one-handed use (works from 360 px).
 * On a wide screen the page draws a phone around it (PhoneShowcase), with the app inside at phone width.
 */
export function DriverFrame({ children }: { children: ReactNode }) {
  // Wider than a phone, the app sits on a darker backdrop with a soft edge, so the column reads as the screen.
  return (
    <div className="min-h-dvh bg-canvas min-[441px]:bg-indigo-soft">
    <div className="mx-auto flex min-h-dvh w-full max-w-[440px] flex-col bg-canvas min-[441px]:shadow-[0_0_0_1px_rgba(34,39,73,0.08),0_12px_40px_rgba(34,39,73,0.14)]">
      {IN_PHONE && <PhoneStatusBar />}
      <header className="on-dark flex items-center gap-3 bg-indigo px-4 pb-2 pt-[max(8px,env(safe-area-inset-top))] text-white">
        <Link to="/driver" aria-label="allígo, home" className="flex min-h-11 items-center">
          <Logo tone="white" className="w-[104px]" />
        </Link>
        <span className="ml-auto text-[15px] text-white/85">Solana Mutual</span>
        {(!IS_EMBED || IN_PHONE) && <DemoControls surface="driver" tone="dark" />}
        {/* Her account: details and every past request. Kept off the home, which is for asking for help. */}
        <Link to="/driver/account" aria-label="MM, your account and past requests"
          className="flex size-11 shrink-0 items-center justify-center rounded-full hover:bg-white/10">
          <span className="flex size-9 items-center justify-center rounded-full bg-white text-[15px] font-semibold text-indigo">MM</span>
        </Link>
      </header>
      <OfflineBar />
      <main className="flex flex-1 flex-col px-4 pb-8 pt-5 has-[.action-bar]:pb-0">{children}</main>
      <footer className="border-t border-line px-4 pb-[max(12px,env(safe-area-inset-bottom))] pt-3 text-center text-[14px] text-ink-2">
        Solana Mutual · <Link to="/driver/privacy" className="inline-flex min-h-11 items-center underline underline-offset-2">Privacy</Link> · <Link to="/driver/terms" className="inline-flex min-h-11 items-center underline underline-offset-2">Terms of service</Link>
      </footer>
    </div>
    </div>
  );
}

/** Moves focus to the page heading on every screen change, so screen readers announce the new step. */
function OfflineBar() {
  const online = useOnline();
  if (online) return null;
  return (
    <p role="status" className="flex items-center gap-2 bg-[var(--color-alert-bg)] px-4 py-2 text-[15px] font-medium text-ink">
      <IconSignalOff size={22} className="mt-0.5 shrink-0 text-[var(--color-alert-ink)]" /> No connection. We’ll keep what you do and send it when the signal is back.
    </p>
  );
}

export function PageHeading({ children, className, eyebrow }: { children: ReactNode; className?: string; eyebrow?: ReactNode }) {
  const ref = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    ref.current?.focus({ preventScroll: false });
    window.scrollTo({ top: 0 });
  }, []);
  return (
    <div className={clsx('mb-5', className)}>
      {eyebrow && <p className="mb-1 text-[15px] font-medium text-ink-2">{eyebrow}</p>}
      <h1 ref={ref} tabIndex={-1} className="text-[28px] font-bold leading-[34px] outline-none">{children}</h1>
    </div>
  );
}

export function BackLink({ to, children = 'Back' }: { to: string; children?: ReactNode }) {
  return (
    <Link to={to} className={clsx(textActionCls, '-ml-3 mb-2 gap-1')}>
      <IconChevronLeft size={20} /> {children}
    </Link>
  );
}

export const STEPS = [
  { slug: 'location', label: 'Location' },
  { slug: 'details', label: 'What happened' },
  { slug: 'photos', label: 'Photos' },
  { slug: 'review', label: 'Review and send' },
] as const;
export type StepSlug = (typeof STEPS)[number]['slug'];

export function Stepper({ current }: { current: StepSlug }) {
  const i = STEPS.findIndex((s) => s.slug === current);
  const prev = i > 0 ? `/driver/request/${STEPS[i - 1].slug}` : '/driver/check';
  return (
    <div className="mb-4">
      <BackLink to={prev} />
      <p className="text-[15px] font-semibold text-ink-2">
        Step {i + 1} of {STEPS.length} · {STEPS[i].label}
      </p>
      <ol className="mt-2 grid grid-cols-4 gap-1" aria-hidden="true">
        {STEPS.map((s, j) => (
          <li key={s.slug} className={clsx('h-1', j <= i ? 'bg-indigo' : 'bg-line')} />
        ))}
      </ol>
    </div>
  );
}

/** Bottom action area. Sticks to the bottom of the viewport on small screens so the main action stays within thumb reach. */
export function ActionBar({ children }: { children: ReactNode }) {
  return (
    <div className="action-bar sticky bottom-0 -mx-4 mt-auto flex flex-col gap-2 border-t border-line bg-canvas/95 px-4 pb-[max(16px,env(safe-area-inset-bottom))] pt-3 backdrop-blur-[2px]">
      {children}
    </div>
  );
}
