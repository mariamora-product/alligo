import type { ReactNode } from 'react';
import clsx from 'clsx';
import { Link, navigate, useRoute } from '../lib/router';
import { DemoControls } from './DemoControls';

const ROLES = [
  { to: '/conductor', key: 'conductor', label: 'Conductora' },
  { to: '/gestor', key: 'gestor', label: 'Gestor' },
  { to: '/dividida', key: 'dividida', label: 'Vista dividida' },
] as const;

/**
 * Demo chrome: always identifies the app as a demonstration and hosts the role
 * selector (a presentation tool, not authentication) and the demo controls.
 */
export function AppShell({ children, goDriver }: { children: ReactNode; goDriver?: (p: string) => void }) {
  const { segments } = useRoute();
  const current = segments[0] ?? '';
  return (
    <div className="flex min-h-dvh flex-col">
      <a href="#main" onClick={(e) => { e.preventDefault(); document.getElementById('main')?.focus(); }}
        className="sr-only focus:not-sr-only focus:fixed focus:left-2 focus:top-2 focus:z-50 focus:bg-surface focus:p-3">
        Saltar al contenido
      </a>
      <header className="on-dark bg-indigo text-white">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center gap-x-6 gap-y-2 px-4 py-2 md:px-8">
          <Link to="/" className="flex min-h-11 items-center gap-2 font-medium" aria-label="Inicio de la demostración">
            <img src="./brand/alligo-logo-white.svg" alt="allígo" className="w-[120px]" />
          </Link>
          <p className="text-[13px] text-white/80">Demostración<span className="hidden lg:inline"> · no envía solicitudes reales ni moviliza asistencia</span></p>
          <div className="ml-auto flex flex-wrap items-center gap-3">
            <nav aria-label="Ver como">
              <ul className="flex items-center gap-1 rounded-[var(--radius-ui)] bg-white/10 p-1">
                {ROLES.map((r) => (
                  <li key={r.key}>
                    <Link to={r.to} aria-current={current === r.key ? 'page' : undefined}
                      className={clsx('inline-flex min-h-11 items-center rounded-[6px] px-3 text-[14px] font-medium',
                        current === r.key ? 'bg-white text-indigo' : 'text-white hover:bg-white/10')}>
                      {r.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
            <DemoControls goDriver={goDriver ?? ((p) => navigate(p))} />
          </div>
        </div>
      </header>
      <div id="main" tabIndex={-1} className="flex flex-1 flex-col outline-none">{children}</div>
    </div>
  );
}
