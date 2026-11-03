import { useEffect, useRef, type ReactNode } from 'react';
import clsx from 'clsx';
import { IS_EMBED, Link } from '../../lib/router';
import { DemoControls } from '../../app/DemoControls';
import { IconChevronLeft, IconSignalOff } from '../../ui/icons';
import { useOnline } from '../../lib/network';
import { Logo } from '../../ui/primitives';

/**
 * Driver surface: a single column sized for one-handed use (works from 360 px).
 * On a desktop it stays a centred phone-width column — no fake phone frame.
 */
export function DriverFrame({ children }: { children: ReactNode }) {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-[440px] flex-col bg-canvas">
      <header className="flex items-center gap-3 border-b border-line bg-surface px-4 pb-2 pt-[max(8px,env(safe-area-inset-top))]">
        <Link to="/conductor" aria-label="allígo, inicio" className="flex min-h-11 items-center">
          <Logo className="w-[112px]" />
        </Link>
        <span className="ml-auto text-[13px] text-ink-2">Mutua Solana</span>
        {!IS_EMBED && <DemoControls surface="driver" tone="light" />}
      </header>
      <OfflineBar />
      <main className="flex flex-1 flex-col px-4 pb-8 pt-5 has-[.action-bar]:pb-0">{children}</main>
      <footer className="border-t border-line px-4 pb-[max(12px,env(safe-area-inset-bottom))] pt-3 text-center text-[13px] text-ink-2">
        Mutua Solana · <Link to="/conductor/privacidad" className="inline-flex min-h-11 items-center underline underline-offset-2">Privacidad</Link> · <Link to="/conductor/condiciones" className="inline-flex min-h-11 items-center underline underline-offset-2">Condiciones del servicio</Link>
      </footer>
    </div>
  );
}

/** Moves focus to the page heading on every screen change, so screen readers announce the new step. */
function OfflineBar() {
  const online = useOnline();
  if (online) return null;
  return (
    <p role="status" className="on-dark flex items-center gap-2 bg-indigo px-4 py-2 text-[14px] font-medium text-white">
      <IconSignalOff size={20} className="mt-0.5 shrink-0" /> Sin conexión. Guardamos lo que hagas y lo enviamos al recuperar la señal.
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
      {eyebrow && <p className="mb-1 text-[14px] font-medium text-ink-2">{eyebrow}</p>}
      <h1 ref={ref} tabIndex={-1} className="text-[28px] font-bold leading-[34px] outline-none">{children}</h1>
    </div>
  );
}

export function BackLink({ to, children = 'Atrás' }: { to: string; children?: ReactNode }) {
  return (
    <Link to={to} className="-ml-2 mb-2 inline-flex min-h-11 items-center gap-1 self-start rounded-[var(--radius-ui)] px-2 text-[15px] font-medium text-ink hover:bg-soft">
      <IconChevronLeft size={18} /> {children}
    </Link>
  );
}

export const STEPS = [
  { slug: 'ubicacion', label: 'Ubicación' },
  { slug: 'detalles', label: 'Qué ha pasado' },
  { slug: 'fotos', label: 'Fotos' },
  { slug: 'revisar', label: 'Revisar y enviar' },
] as const;
export type StepSlug = (typeof STEPS)[number]['slug'];

export function Stepper({ current }: { current: StepSlug }) {
  const i = STEPS.findIndex((s) => s.slug === current);
  const prev = i > 0 ? `/conductor/solicitud/${STEPS[i - 1].slug}` : '/conductor/comprobacion';
  return (
    <div className="mb-4">
      <BackLink to={prev} />
      <p className="text-[14px] font-semibold text-ink-2">
        Paso {i + 1} de {STEPS.length} · {STEPS[i].label}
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
