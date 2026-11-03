import { useEffect, useRef, type ReactNode } from 'react';
import clsx from 'clsx';
import { IS_DRIVER_APP, Link } from '../../lib/router';
import { IconChevronLeft } from '../../ui/icons';
import { DemoTag, Logo } from '../../ui/primitives';

/**
 * Driver surface: a single column sized for one-handed use (works from 360 px).
 * On a desktop it stays a centred phone-width column — no fake phone frame.
 */
export function DriverFrame({ children }: { children: ReactNode }) {
  return (
    <div className="mx-auto flex min-h-full w-full max-w-[440px] flex-col bg-canvas">
      <header className="flex items-center justify-between gap-3 border-b border-line bg-surface px-4 py-3">
        <Link to="/conductor" aria-label="allígo, inicio" className="-my-1 flex min-h-11 items-center">
          <Logo className="w-[120px]" />
        </Link>
        <span className="flex items-center gap-2 text-[13px] text-ink-2">
          Mutua Demo <DemoTag />
        </span>
      </header>
      {IS_DRIVER_APP && (
        <p className="border-b border-line bg-soft px-4 py-2 text-[13px] text-ink-2">
          Demostración: no envía solicitudes reales ni moviliza asistencia.
        </p>
      )}
      <main className="flex flex-1 flex-col px-4 pb-8 pt-5">{children}</main>
    </div>
  );
}

/** Moves focus to the page heading on every screen change, so screen readers announce the new step. */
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
    <div className="sticky bottom-0 -mx-4 mt-auto flex flex-col gap-2 border-t border-line bg-canvas/95 px-4 pb-4 pt-3 backdrop-blur-[2px]">
      {children}
    </div>
  );
}
