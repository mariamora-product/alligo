import { useEffect, useRef, useState } from 'react';
import clsx from 'clsx';
import { IN_PHONE, navigate } from '../lib/router';
import { resetDemo } from '../state/reset';
import { demoStore, useDemo } from '../state/demo';
import { driverWithdraws, incidentInProgress, incomingRequest, noProviderAvailable, requestWithoutPhotos, towAlmostThere, towRunningLate, towWithoutEta, urgentNotice } from '../state/scenarios';
import { IconChevronRight, IconColumns, IconFlask, IconHome, IconReset, IconX } from '../ui/icons';
import { Button, Spinner } from '../ui/primitives';
import { toast } from '../ui/toast';

export type Surface = 'console' | 'driver' | 'split';

/** Open a driver screen: in the split view's phone pane, in this tab (driver app), or in a new tab (console). */
export function openDriver(surface: Surface, path: string, goFrame?: (p: string) => void) {
  if (surface === 'split' && goFrame) return goFrame(path);
  if (surface === 'driver') return navigate(path);
  const url = `./driver.html#${path}`;
  const w = window.open(url, '_blank');
  if (!w) window.location.href = url;
}

/**
 * Presentation tools («Scenarios»), kept out of both products: a discreet
 * dashed button, its own panel, never next to product actions. Same idea as
 * SRC's «Test events».
 */
export function DemoControls({ surface, tone = 'dark', goFrame }: { surface: Surface; tone?: 'dark' | 'light'; goFrame?: (p: string) => void }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const failSubmit = useDemo((s) => s.failNextSubmit);
  const failPhoto = useDemo((s) => s.failNextPhoto);
  const offline = useDemo((s) => s.offline);
  const policyExpired = useDemo((s) => s.policyExpired);
  const panel = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    panel.current?.querySelector<HTMLElement>('input,button')?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { setOpen(false); trigger.current?.focus(); } };
    const onDown = (e: PointerEvent) => {
      if (!panel.current?.contains(e.target as Node) && !trigger.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onDown);
    return () => { document.removeEventListener('keydown', onKey); document.removeEventListener('pointerdown', onDown); };
  }, [open]);

  const armed = surface !== 'console' && (failSubmit || failPhoto || offline);
  const close = () => setOpen(false);
  /** Open the case where it makes sense for this surface: the console stays in the console. */
  const show = (id: string) => (surface === 'console' ? navigate(`/console/${id}`) : openDriver(surface, `/driver/case/${id}`, goFrame));
  const run = async (key: string, fn: () => Promise<void>) => {
    setBusy(key);
    try { await fn(); } finally { setBusy(null); }
  };

  return (
    <div className="demo-tool relative">
      <button ref={trigger} aria-expanded={open} aria-controls="scenarios-panel" onClick={() => setOpen(!open)}
        aria-label={armed ? 'Scenarios (failure armed)' : 'Scenarios'}
        className={clsx(
          'inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-[var(--radius-ui)] border border-dashed px-2.5 text-[14px] font-medium',
          tone === 'dark' ? 'border-white/50 text-white hover:bg-white/10' : 'border-line-strong text-ink-2 hover:bg-hover active:bg-pressed',
        )}>
        <IconFlask size={18} />
        <span className={clsx(tone === 'light' && 'sr-only', 'max-md:sr-only')}>Scenarios</span>
        {armed && <span aria-hidden="true" className={clsx('size-2 rounded-full', tone === 'dark' ? 'bg-white' : 'bg-coral')} />}
      </button>
      {open && (
        <div id="scenarios-panel" ref={panel} role="group" aria-label="Scenarios"
          className={clsx(
            'anim-in z-50 overflow-y-auto bg-canvas p-4 text-left text-ink',
            // Phones: the whole screen, as a native panel (inside the drawn phone, under its status bar).
            'max-sm:fixed max-sm:inset-x-0 max-sm:bottom-0 max-sm:px-5 max-sm:pb-[max(20px,env(safe-area-inset-bottom))]',
            IN_PHONE ? 'max-sm:top-11 max-sm:pt-4 [scrollbar-width:none]' : 'max-sm:top-0 max-sm:pt-[max(16px,env(safe-area-inset-top))]',
            // Larger screens: a dashed dropdown under the button, so it reads as a demo tool, apart from the product.
            'sm:absolute sm:right-0 sm:top-13 sm:max-h-[calc(100dvh-80px)] sm:w-[380px] sm:rounded-[var(--radius-ui)] sm:border sm:border-dashed sm:border-ink-2 sm:shadow-[0_12px_32px_-12px_rgb(34_41_79/0.35)]',
          )}>
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-[17px] font-semibold">Scenarios</p>
              <p className="text-[13px] text-ink-2">Shortcuts to try specific situations without going through the whole flow.</p>
            </div>
            <button aria-label="Close scenarios" onClick={close} className="-mr-2 -mt-2 flex size-11 shrink-0 items-center justify-center rounded-[var(--radius-ui)] hover:bg-hover active:bg-pressed">
              <IconX size={18} />
            </button>
          </div>

          <Section title="Cases">
            {surface !== 'driver' && (
              <ActionRow title="A new case arrives" hint="It lands in the inbox as if a driver had sent it."
                busy={busy === 'incoming'} onClick={() => run('incoming', async () => { await incomingRequest(); close(); })} />
            )}
            {surface === 'console' ? (
              <ActionRow title="Case in progress" hint="You’ve asked María for a detail and are waiting for her reply."
                busy={busy === 'progress'} onClick={() => run('progress', async () => {
                  const c = await incidentInProgress();
                  close();
                  navigate(`/console/${c.id}`);
                })} />
            ) : (
              <ActionRow title="Case in progress" hint="María has sent her request and the agent asks for one more detail."
                busy={busy === 'progress'} onClick={() => run('progress', async () => {
                  const c = await incidentInProgress();
                  close();
                  toast(`${c.id}: the agent is waiting for María’s reply`, 'info');
                  openDriver(surface, `/driver/case/${c.id}`, goFrame);
                })} />
            )}
            <ActionRow title="Urgent notice from the driver" hint="The tow is on its way and María says she has moved."
              busy={busy === 'notice'} onClick={() => run('notice', async () => {
                const c = await urgentNotice();
                close();
                if (surface === 'console') navigate(`/console/${c.id}`);
                else openDriver(surface, `/driver/case/${c.id}`, goFrame);
              })} />
            <ActionRow title="The tow is almost there" hint="On its way, arriving in about 2 min: watch it move on the map."
              busy={busy === 'soon'} onClick={() => run('soon', async () => { const c = await towAlmostThere(); close(); show(c.id); })} />
            <ActionRow title="No arrival time yet" hint="The tow is on its way but the provider gave no time."
              busy={busy === 'noeta'} onClick={() => run('noeta', async () => { const c = await towWithoutEta(); close(); show(c.id); })} />
            <ActionRow title="The tow is running late" hint="It was due 6 min ago and hasn’t arrived."
              busy={busy === 'late'} onClick={() => run('late', async () => { const c = await towRunningLate(); close(); show(c.id); })} />
            <ActionRow title="No tow available" hint="No provider can go right now: still looking."
              busy={busy === 'none'} onClick={() => run('none', async () => { const c = await noProviderAvailable(); close(); show(c.id); })} />
            {surface !== 'driver' && (
              <ActionRow title="The driver no longer needs help" hint="She cancels after a tow was assigned."
                busy={busy === 'withdraw'} onClick={() => run('withdraw', async () => { const c = await driverWithdraws(); close(); show(c.id); })} />
            )}
            {surface !== 'console' && (
              <ActionRow title="Request without photos" hint="Filled in and ready to send." onClick={() => {
                requestWithoutPhotos();
                close();
                openDriver(surface, '/driver/request/review', goFrame);
              }} />
            )}
          </Section>

          {/* These errors happen on the driver's phone: the console never shows them, so it never jumps out of it. */}
          {surface !== 'console' && <Section title="Trigger failures">
            <SwitchRow checked={failSubmit} onChange={(v) => demoStore.set({ failNextSubmit: v })}
              title="Fail the next send" hint="Fails once. Retrying doesn’t create a duplicate." />
            <SwitchRow checked={failPhoto} onChange={(v) => demoStore.set({ failNextPhoto: v })}
              title="Fail the next photo" hint="It isn’t saved and the status doesn’t change." />
            <SwitchRow checked={offline} onChange={(v) => demoStore.set({ offline: v })}
              title="No signal" hint="The phone loses data. Turn it off to get the signal back." />
            <SwitchRow checked={policyExpired} onChange={(v) => demoStore.set({ policyExpired: v })}
              title="Expired policy" hint="María can still ask for help; the agent sees a warning when assigning." />
          </Section>}

          <div className="mt-4 flex flex-col">
            {surface !== 'split' && (
              <a href="./index.html#/split" className="hidden min-h-11 items-center gap-3 rounded-[var(--radius-ui)] px-2 text-[15px] font-medium hover:bg-hover active:bg-pressed lg:flex">
                <IconColumns size={18} className="shrink-0" /> See driver and agent side by side
              </a>
            )}
            <a href="./index.html#/" className="flex min-h-11 items-center gap-3 rounded-[var(--radius-ui)] px-2 text-[15px] font-medium hover:bg-hover active:bg-pressed">
              <IconHome size={18} className="shrink-0" /> Back to choosing driver or agent
            </a>
            {confirmReset ? (
              <div className="mt-1 rounded-[var(--radius-ui)] bg-soft p-3">
                <p className="text-[14px]">Discard changes and go back to the starting data?</p>
                <div className="mt-2 flex gap-2">
                  <Button variant="dark" onClick={async () => {
                    await resetDemo();
                    setConfirmReset(false);
                    close();
                    toast('Data reset', 'info');
                    if (surface === 'driver') navigate('/driver/check');
                  }}>Reset</Button>
                  <Button variant="secondary" onClick={() => setConfirmReset(false)}>Cancel</Button>
                </div>
              </div>
            ) : (
              <button onClick={() => setConfirmReset(true)} className="flex min-h-11 items-center gap-3 rounded-[var(--radius-ui)] px-2 text-left text-[15px] font-medium hover:bg-hover active:bg-pressed">
                <IconReset size={18} className="shrink-0" /> Reset data
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

/** A titled group of rows on a white surface, separated only by hairlines inside the group. */
function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-4">
      <h3 className="mb-1.5 px-1 font-sans text-[12px] font-semibold uppercase tracking-wide text-ink-2">{title}</h3>
      <ul className="divide-y divide-line overflow-hidden rounded-[var(--radius-ui)] border border-line bg-surface">{children}</ul>
    </section>
  );
}

function ActionRow({ title, hint, onClick, busy }: { title: string; hint: string; onClick: () => void; busy?: boolean }) {
  return (
    <li>
      <button onClick={onClick} disabled={busy} aria-busy={busy || undefined}
        className="flex min-h-14 w-full items-center gap-3 px-3 py-2.5 text-left hover:bg-hover active:bg-pressed disabled:opacity-70">
        <span className="min-w-0 flex-1">
          <span className="block text-[15px] font-medium leading-5">{title}</span>
          <span className="block text-[13px] leading-[18px] text-ink-2">{hint}</span>
        </span>
        {busy ? <Spinner /> : <IconChevronRight size={18} className="shrink-0 text-ink-2" />}
      </button>
    </li>
  );
}

function SwitchRow({ checked, onChange, title, hint }: { checked: boolean; onChange: (v: boolean) => void; title: string; hint: string }) {
  return (
    <li>
      <label className="flex min-h-14 cursor-pointer items-center gap-3 px-3 py-2.5 hover:bg-hover active:bg-pressed has-[:focus-visible]:outline-2 has-[:focus-visible]:-outline-offset-2 has-[:focus-visible]:outline-indigo">
        <span className="min-w-0 flex-1">
          <span className="block text-[15px] font-medium leading-5">{title}</span>
          <span className="block text-[13px] leading-[18px] text-ink-2">{hint}</span>
        </span>
        <input type="checkbox" role="switch" checked={checked} onChange={(e) => onChange(e.target.checked)} className="peer sr-only" />
        <span aria-hidden="true" className={clsx('relative h-7 w-12 shrink-0 rounded-full transition-colors', checked ? 'bg-indigo' : 'bg-line-strong')}>
          <span className={clsx('absolute top-0.5 size-6 rounded-full bg-white shadow-[0_1px_2px_rgb(34_41_79/0.3)] transition-[left]', checked ? 'left-[22px]' : 'left-0.5')} />
        </span>
      </label>
    </li>
  );
}
