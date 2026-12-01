import { useEffect, useRef, useState, type ReactNode } from 'react';
import { IS_EMBED, Link } from '../lib/router';
import { CONSOLE_USER } from '../state/session';
import { IconChevronDown } from '../ui/icons';
import { DemoControls } from './DemoControls';

/** Header of the insurer's console — a separate product from the driver app. */
export function ConsoleShell({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col lg:h-dvh">
      <a href="#main" onClick={(e) => { e.preventDefault(); document.getElementById('main')?.focus(); }}
        className="sr-only focus:not-sr-only focus:fixed focus:left-2 focus:top-2 focus:z-50 focus:bg-surface focus:p-3">
        Skip to content
      </a>
      <header className="on-dark bg-indigo text-white">
        <div className="flex items-center gap-4 px-4 py-2 md:px-8">
          <Link to="/console" className="flex min-h-11 items-center" aria-label="allígo, request inbox">
            <img src="./brand/alligo-logo-white.svg" alt="allígo" className="w-[104px]" />
          </Link>
          <span aria-hidden="true" className="hidden h-6 w-px bg-white/25 sm:block" />
          <p className="hidden text-[14px] text-white/85 sm:block">Solana Mutual · {CONSOLE_USER.team}</p>
          <div className="ml-auto flex items-center gap-2">
            {!IS_EMBED && <DemoControls surface="console" />}
            <UserMenu />
          </div>
        </div>
      </header>
      <div id="main" tabIndex={-1} className="flex min-h-0 flex-1 flex-col outline-none lg:overflow-y-auto">{children}</div>
    </div>
  );
}

function UserMenu() {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('pointerdown', onDown); document.removeEventListener('keydown', onKey); };
  }, [open]);
  return (
    <div ref={ref} className="relative">
      <button aria-expanded={open} aria-haspopup="true" onClick={() => setOpen(!open)}
        className="inline-flex min-h-11 items-center gap-2 rounded-[var(--radius-ui)] px-2 hover:bg-white/10">
        <span aria-hidden="true" className="flex size-8 items-center justify-center rounded-full bg-white text-[13px] font-semibold text-indigo">{CONSOLE_USER.initials}</span>
        <span className="hidden text-[14px] font-medium md:inline">{CONSOLE_USER.name}</span>
        <span className="sr-only md:hidden">{CONSOLE_USER.name}</span>
        <IconChevronDown size={16} />
      </button>
      {open && (
        <div className="anim-in absolute right-0 top-13 z-50 w-64 rounded-[var(--radius-ui)] border border-line bg-surface p-2 text-ink shadow-[0_12px_32px_-12px_rgb(34_41_79/0.35)]">
          <p className="px-2 pt-1 font-semibold">{CONSOLE_USER.name}</p>
          <p className="px-2 pb-2 text-[13px] text-ink-2">{CONSOLE_USER.email}</p>
          {/* In the demo there is nothing to sign out of: shown so the menu looks real, but switched off. */}
          <button aria-disabled="true" aria-describedby="signout-note" onClick={(e) => e.preventDefault()}
            className="flex min-h-11 w-full cursor-not-allowed flex-col items-start justify-center rounded-[6px] px-2 text-left">
            <span className="font-medium text-ink-3">Sign out</span>
            <span id="signout-note" className="text-[12px] text-ink-2">Not available in the demo</span>
          </button>
        </div>
      )}
    </div>
  );
}
