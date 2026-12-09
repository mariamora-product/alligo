import clsx from 'clsx';
import {
  Children, forwardRef, isValidElement, useEffect, useId, useRef, useState,
  type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type TextareaHTMLAttributes,
} from 'react';
import type { CaseStatus } from '../domain/types';
import { STATUS_COPY, STATUS_MEANING } from '../domain/labels';
import { IconAlertCircle, IconCheck, IconChevronDown, IconClock, IconInfo, IconPhone, IconNoticeAlert, IconClockFading, IconShieldAlert, IconTruck, IconX, IconAlert, IconDone } from './icons';

// ── Buttons ────────────────────────────────────────────────────────────────
// Coral is reserved for the one primary action on a screen; text on coral is
// #14182F for contrast. Every button is at least 44 px tall.

type Variant = 'primary' | 'dark' | 'secondary' | 'ghost' | 'ghost-danger' | 'danger' | 'danger-outline' | 'danger-soft';
const btn: Record<Variant, string> = {
  // One primary for both apps: navy. Coral is the brand accent, never an action.
  primary: 'bg-indigo text-white hover:bg-indigo-hover',
  dark: 'bg-indigo text-white hover:bg-indigo-hover',
  secondary: 'bg-surface text-ink border border-control hover:border-control-hover hover:bg-hover active:bg-pressed',
  ghost: 'text-ink hover:bg-hover active:bg-pressed',
  // A destructive way out beside the main action: red words, no fill until the pointer is on it (soft red), no underline.
  // A destructive text action: no box and no padding, so it lines up with the text around it; hover darkens the red.
  'ghost-danger': 'text-[var(--color-danger)] hover:bg-[var(--color-danger-bg)] active:bg-[var(--color-danger-bg-hover)]',
  // Only for the final step of something that can't be undone (white on #c4261d: 5.9:1).
  danger: 'bg-[var(--color-danger)] text-white hover:bg-[var(--color-danger-hover)]',
  // A destructive action shown beside the main one: red, but quieter than it (border 4:1, text 5.8:1).
  'danger-outline': 'bg-surface text-[var(--color-danger)] border border-danger hover:bg-[var(--color-danger-bg)]',
  // A way out that must be found but never mistaken for the main action: a soft red fill, no outline.
  'danger-soft': 'bg-[var(--color-danger-bg)] text-[var(--color-danger)] hover:bg-[var(--color-danger-bg-hover)] active:bg-[var(--color-danger-bg-pressed)]',
};

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: Variant; size?: 'md' | 'lg'; icon?: ReactNode; loading?: boolean; block?: boolean;
};

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'secondary', size = 'md', icon, loading, block, className, children, type = 'button', disabled, ...rest }, ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={clsx(
        'inline-flex items-center justify-center gap-2 rounded-[var(--radius-ui)] font-semibold transition-colors',
        'disabled:cursor-not-allowed disabled:opacity-60',
        size === 'lg' ? 'min-h-13 px-5 text-[17px]' : 'min-h-11 px-4 text-[15px]',
        block && 'w-full',
        btn[variant],
        className,
      )}
      {...rest}
    >
      {loading ? <Spinner /> : icon}
      {children}
    </button>
  );
});

export function LinkButton({ variant = 'secondary', size = 'md', block, className, children, icon, ...rest }:
  React.AnchorHTMLAttributes<HTMLAnchorElement> & { variant?: Variant; size?: 'md' | 'lg'; block?: boolean; icon?: ReactNode }) {
  return (
    <a
      className={clsx(
        'inline-flex items-center justify-center gap-2 rounded-[var(--radius-ui)] font-semibold no-underline transition-colors',
        size === 'lg' ? 'min-h-13 px-5 text-[17px]' : 'min-h-11 px-4 text-[15px]',
        block && 'w-full', btn[variant], className,
      )}
      {...rest}
    >
      {icon}
      {children}
    </a>
  );
}

/**
 * Secondary text action (an action inside the app, or back navigation): navy text, no
 * container, no permanent underline. Hover adds the underline; pressing dims it; the
 * 44 px touch target is invisible padding, so nothing changes size or colour behind it.
 */
export const textActionCls = clsx(
  // Text actions (16m) are subtle buttons, as in Jira: words with no box at rest, a soft fill on hover and a darker one
  // when pressed. The fill keeps the button's own padding (px-3) inside the component, never past its edge, and no
  // underline (that is for links inside a sentence).
  'inline-flex min-h-11 items-center gap-1.5 self-start rounded-[6px] px-3 text-[15px] font-semibold text-ink',
  'hover:bg-hover active:bg-pressed',
  'disabled:cursor-not-allowed disabled:text-ink-2/60 disabled:bg-transparent',
);

export function TextAction({ icon, className, children, type = 'button', ...rest }:
  ButtonHTMLAttributes<HTMLButtonElement> & { icon?: ReactNode }) {
  return <button type={type} className={clsx(textActionCls, className)} {...rest}>{icon}{children}</button>;
}

export function Spinner({ label }: { label?: string }) {
  return (
    <span className="inline-flex items-center gap-2" role={label ? 'status' : undefined}>
      <span aria-hidden="true" className="anim-spin inline-block size-4 rounded-full border-2 border-current border-r-transparent" />
      {label && <span>{label}</span>}
    </span>
  );
}

// ── Form fields ────────────────────────────────────────────────────────────
// Real <label>s, errors linked with aria-describedby + aria-invalid, shown
// right under the field: red border + red message. The text says what to do, so colour is never the only cue.

export function FieldError({ id, children, className }: { id: string; children?: ReactNode; className?: string }) {
  if (!children) return null;
  return <p id={id} className={clsx('mt-1.5 text-[14px] font-medium leading-5 text-danger', className)}>{children}</p>;
}

interface FieldBase { label: string; hint?: ReactNode; error?: string; optional?: boolean; hideLabel?: boolean }

function useFieldIds(error?: string, hint?: ReactNode) {
  const id = useId();
  const hintId = `${id}-hint`;
  const errId = `${id}-err`;
  const describedBy = [hint ? hintId : null, error ? errId : null].filter(Boolean).join(' ') || undefined;
  return { id, hintId, errId, describedBy };
}

function Label({ htmlFor, label, optional, hidden }: { htmlFor: string; label: string; optional?: boolean; hidden?: boolean }) {
  return (
    <label htmlFor={htmlFor} className={clsx('mb-1.5 block text-[14px] font-semibold text-ink', hidden && 'sr-only')}>
      {label}
      {optional && <span className="font-normal text-ink-2"> (optional)</span>}
    </label>
  );
}

/** Shared look of every field (inputs, textareas, selects). */
export const inputCls = (error?: string) =>
  clsx(
    'block w-full rounded-[var(--radius-ui)] border bg-surface px-3.5 text-[16px] text-ink placeholder:text-ink-2',
    'focus:outline-offset-0',
    // Error: a 1 px red border; on focus it only thickens to 2 px (border + 1 px outline), never a heavy frame.
    error ? 'border-danger focus:outline-1 focus:outline-danger' : 'border-control hover:border-control-hover focus:border-indigo focus:outline-1 focus:outline-indigo',
  );

export const TextField = forwardRef<HTMLInputElement, FieldBase & InputHTMLAttributes<HTMLInputElement>>(function TextField(
  { label, hint, error, optional, className, ...rest }, ref,
) {
  const f = useFieldIds(error, hint);
  return (
    <div className={className}>
      <Label htmlFor={f.id} label={label} optional={optional} />
      {hint && <p id={f.hintId} className="-mt-0.5 mb-2 text-[14px] text-ink-2">{hint}</p>}
      <input ref={ref} id={f.id} aria-invalid={!!error || undefined} aria-describedby={f.describedBy}
        className={clsx(inputCls(error), 'min-h-12')} {...rest} />
      <FieldError id={f.errId}>{error}</FieldError>
    </div>
  );
});

export const TextArea = forwardRef<HTMLTextAreaElement, FieldBase & TextareaHTMLAttributes<HTMLTextAreaElement> & { counter?: number }>(function TextArea(
  { label, hint, error, optional, className, counter, value, ...rest }, ref,
) {
  const f = useFieldIds(error, hint);
  const len = typeof value === 'string' ? value.length : 0;
  return (
    <div className={className}>
      <Label htmlFor={f.id} label={label} optional={optional} />
      {hint && <p id={f.hintId} className="-mt-0.5 mb-2 text-[14px] text-ink-2">{hint}</p>}
      <textarea ref={ref} id={f.id} value={value} aria-invalid={!!error || undefined} aria-describedby={f.describedBy}
        className={clsx(inputCls(error), 'min-h-24 py-3 leading-6')} {...rest} />
      <div className="flex items-start justify-between gap-3">
        <FieldError id={f.errId} className="flex-1">{error}</FieldError>
        {counter != null && (
          <p className={clsx('ml-auto mt-1.5 shrink-0 text-[13px] tabular', len > counter ? 'font-semibold text-danger' : 'text-ink-2')} aria-live="polite">
            {len} / {counter}
          </p>
        )}
      </div>
    </div>
  );
});

/**
 * Our own select (16n): the field looks like the other fields, and the list is drawn by us like the filter dropdowns
 * (white panel, soft shadow, hover and selected tints, a check on the chosen one) instead of the OS menu. Same API as
 * a native select: <option> children and onChange(e) with e.target.value. ARIA listbox: arrows, Home/End, Enter,
 * Escape and typing the first letters.
 */
export function Select({ label, hint, error, optional, hideLabel, className, children, value, onChange, disabled }: FieldBase & { className?: string;
  value?: string | number; onChange?: (e: { target: { value: string } }) => void; disabled?: boolean; children?: ReactNode;
}) {
  const f = useFieldIds(error, hint);
  const opts = Children.toArray(children).filter(isValidElement).map((el) => {
    const p = el.props as { value?: string | number; children?: ReactNode; disabled?: boolean };
    return { value: String(p.value ?? ''), label: p.children, disabled: !!p.disabled };
  });
  const cur = String(value ?? '');
  const selIdx = Math.max(0, opts.findIndex((o) => o.value === cur));
  const first = opts.findIndex((o) => !o.disabled);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(selIdx);
  const btn = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const wrap = useRef<HTMLDivElement>(null);
  const typed = useRef({ text: '', at: 0 });
  const listId = `${f.id}-list`;
  const pick = (i: number) => { const o = opts[i]; if (!o || o.disabled) return; onChange?.({ target: { value: o.value } }); setOpen(false); btn.current?.focus(); };
  useEffect(() => {
    if (!open) return;
    setActive(opts[selIdx]?.disabled ? Math.max(0, first) : selIdx);
    const out = (e: PointerEvent) => { if (!wrap.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('pointerdown', out);
    return () => document.removeEventListener('pointerdown', out);
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (open) list.current?.querySelector<HTMLElement>(`[data-i="${active}"]`)?.scrollIntoView({ block: 'nearest' }); }, [open, active]);
  const move = (d: number) => setActive((i) => { let n = i; for (let k = 0; k < opts.length; k++) { n = (n + d + opts.length) % opts.length; if (!opts[n].disabled) return n; } return i; });
  const onKey = (e: React.KeyboardEvent) => {
    if (!open) {
      if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) { e.preventDefault(); setOpen(true); }
      return;
    }
    if (e.key === 'ArrowDown') { e.preventDefault(); move(1); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); move(-1); }
    else if (e.key === 'Home') { e.preventDefault(); setActive(0); }
    else if (e.key === 'End') { e.preventDefault(); setActive(opts.length - 1); }
    else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(active); }
    else if (e.key === 'Escape' || e.key === 'Tab') { if (e.key === 'Escape') e.preventDefault(); setOpen(false); }
    else if (e.key.length === 1) {
      const now = Date.now(); typed.current = { text: (now - typed.current.at < 700 ? typed.current.text : '') + e.key.toLowerCase(), at: now };
      const i = opts.findIndex((o) => String(o.label).toLowerCase().startsWith(typed.current.text));
      if (i >= 0) setActive(i);
    }
  };
  return (
    <div className={className}>
      <Label htmlFor={f.id} label={label} optional={optional} hidden={hideLabel} />
      {hint && <p id={f.hintId} className="-mt-0.5 mb-2 text-[14px] text-ink-2">{hint}</p>}
      <div ref={wrap} className="relative">
        <button ref={btn} id={f.id} type="button" disabled={disabled} role="combobox" aria-haspopup="listbox" aria-expanded={open}
          aria-controls={listId} aria-activedescendant={open ? `${listId}-${active}` : undefined}
          aria-invalid={!!error || undefined} aria-describedby={f.describedBy}
          onClick={() => setOpen((o) => !o)} onKeyDown={onKey}
          className={clsx(inputCls(error), 'flex min-h-12 cursor-pointer items-center pr-11 text-left', !cur && 'text-ink-2')}>
          <span className="truncate">{opts[selIdx]?.label}</span>
        </button>
        <IconChevronDown size={18} aria-hidden="true" className={clsx('pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-ink-2 transition-transform duration-150', open && 'rotate-180')} />
        {/* Phones: a bottom sheet with a title and «Done», the same as the filter (16n); larger: a dropdown under the field. */}
        {open && <div aria-hidden="true" className="fixed inset-0 z-30 bg-[rgb(34_39_73/0.4)] sm:hidden" onClick={() => setOpen(false)} />}
        {open && (
          <div className={clsx('anim-in z-40 bg-surface',
            'fixed inset-x-0 bottom-0 max-h-[75dvh] overflow-y-auto rounded-t-[12px] pb-[max(12px,env(safe-area-inset-bottom))] shadow-[0_-8px_24px_rgba(34,39,73,0.18)]',
            'sm:absolute sm:inset-x-0 sm:bottom-auto sm:top-full sm:mt-1 sm:max-h-72 sm:rounded-[4px] sm:border sm:border-line sm:pb-0 sm:shadow-[0_8px_16px_-4px_rgba(9,30,66,0.25),0_0_1px_rgba(9,30,66,0.31)]')}>
            <div className="flex items-center justify-between px-4 pb-1 pt-3 sm:hidden">
              <p className="text-[17px] font-bold">{label}</p>
              <button type="button" onClick={() => { setOpen(false); btn.current?.focus(); }} className="min-h-11 rounded-[6px] px-3 text-[15px] font-semibold text-ink hover:bg-hover">Done</button>
            </div>
            <ul ref={list} id={listId} role="listbox" aria-labelledby={f.id} tabIndex={-1} className="px-4 pb-2 sm:p-1">
              {/* The placeholder («Choose a provider») is the empty field, not a choice: it isn't listed. */}
              {opts.map((o, i) => o.value === '' && o.disabled ? null : (
                <li key={o.value || `empty-${i}`} id={`${listId}-${i}`} data-i={i} role="option" aria-selected={o.value === cur} aria-disabled={o.disabled || undefined}
                  onPointerMove={() => !o.disabled && setActive(i)} onClick={() => pick(i)}
                  className={clsx('flex min-h-12 cursor-pointer items-center gap-3 rounded-[4px] px-3 py-2.5 text-[16px] leading-snug sm:min-h-10 sm:py-2 sm:text-[15px]',
                    o.disabled && 'cursor-default text-ink-3',
                    i === active && !o.disabled ? 'bg-hover' : '', o.value === cur && 'bg-selected font-semibold text-accent')}>
                  {/* Check at the end of the row, as in the filter lists: no empty column before every option. */}
                  <span className="min-w-0 flex-1">{o.label}</span>
                  {o.value === cur && <IconCheck size={18} aria-hidden="true" className="shrink-0" />}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
      <FieldError id={f.errId}>{error}</FieldError>
    </div>
  );
}

/** Radio group rendered as large option rows. Native radios → arrow-key navigation for free. */
export function ChoiceGroup<T extends string>({ legend, name, value, options, onChange, error, columns = 1 }: {
  legend: string; name: string; value: T | ''; onChange: (v: T) => void; error?: string; columns?: 1 | 3;
  options: Array<{ value: T; label: string; hint?: string }>;
}) {
  const errId = useId();
  return (
    <fieldset aria-describedby={error ? errId : undefined} aria-invalid={!!error || undefined}>
      <legend className="mb-2 text-[14px] font-semibold text-ink">{legend}</legend>
      <div className={clsx('grid gap-2', columns === 3 && 'grid-cols-3')}>
        {options.map((o) => (
          <label key={o.value}
            className={clsx(
              'flex min-h-12 cursor-pointer items-center gap-3 rounded-[var(--radius-ui)] border px-3.5 py-2.5',
              'has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-indigo',
              value === o.value ? 'border-accent/45 bg-selected hover:bg-selected-hover'
                : clsx('bg-surface hover:border-control-hover hover:bg-hover', error ? 'border-danger' : 'border-control'),
            )}>
            <input type="radio" name={name} value={o.value} checked={value === o.value} onChange={() => onChange(o.value)}
              className="size-5 shrink-0 accent-[var(--color-indigo)] focus:outline-none" />
            <span>
              <span className="block text-[15px] font-medium leading-5">{o.label}</span>
              {o.hint && <span className="block text-[13px] text-ink-2">{o.hint}</span>}
            </span>
          </label>
        ))}
      </div>
      <FieldError id={errId}>{error}</FieldError>
    </fieldset>
  );
}

/** Option rows sharing one radio group (used where rows are grouped under headings). Native radios. */
export function Options({ children, labelledBy, className }: {
  name?: string; value?: string; onChange?: (v: string) => void; children: ReactNode; labelledBy?: string; invalid?: boolean; className?: string;
}) {
  return <div role="radiogroup" aria-labelledby={labelledBy} className={clsx('flex flex-col gap-2', className)}>{children}</div>;
}

export function Option({ name, value, checked, onChange, children, invalid, compact }: {
  name: string; value: string; checked: boolean; onChange: (v: string) => void; children: ReactNode; invalid?: boolean; compact?: boolean;
}) {
  return (
    <label className={clsx(
      'flex cursor-pointer items-center gap-3 rounded-[var(--radius-ui)] border px-3.5 py-2',
      compact ? 'min-h-11 text-[15px]' : 'min-h-12 text-[16px]',
      'has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-indigo',
      checked ? 'border-accent/45 bg-selected hover:bg-selected-hover' : clsx('bg-surface hover:border-control-hover hover:bg-hover', invalid ? 'border-danger' : 'border-control'),
    )}>
      <input type="radio" name={name} value={value} checked={checked} onChange={() => onChange(value)}
        className="size-5 shrink-0 accent-[var(--color-indigo)] focus:outline-none" />
      <span>{children}</span>
    </label>
  );
}

// ── Feedback ───────────────────────────────────────────────────────────────

/** Four tones, each with its own fill and icon: neutral (i), success (check), warning (triangle), error (!). */
type Tone = 'neutral' | 'success' | 'warning' | 'error';

/** Solid, light fills with no stroke; the icon carries the tone's colour, text stays dark for contrast. */
const NOTICE_TONE: Record<Tone, { box: string; icon: string }> = {
  error: { box: 'bg-[var(--color-danger-bg)]', icon: 'text-danger' },
  success: { box: 'bg-[var(--color-success-bg)]', icon: 'text-[var(--color-success)]' },
  warning: { box: 'bg-[var(--color-alert-bg)]', icon: 'text-[var(--color-alert-ink)]' },
  // A notch darker than the page and panels (#f0f1f6 almost vanished on the canvas): the brand grey, icon in ink.
  neutral: { box: 'bg-indigo-soft', icon: 'text-ink' },
};

export function Notice({ tone = 'neutral', title, children, action, className, live }: {
  tone?: Tone; title?: ReactNode; children?: ReactNode; action?: ReactNode; className?: string; live?: 'polite' | 'assertive';
}) {
  // One family: every icon in a circle except warning's triangle (the shape itself says «careful»).
  const Icon = tone === 'error' ? IconAlertCircle : tone === 'success' ? IconDone : tone === 'warning' ? IconAlert : IconInfo;
  return (
    <div
      role={tone === 'error' ? 'alert' : live ? 'status' : undefined}
      aria-live={tone === 'error' ? undefined : live}
      className={clsx('flex gap-3 rounded-[var(--radius-ui)] p-4', NOTICE_TONE[tone].box, className)}
    >
      <Icon size={20} className={clsx('mt-0.5 shrink-0', NOTICE_TONE[tone].icon)} />
      <div className="min-w-0 flex-1 text-[15px]">
        {title && <p className="font-semibold">{title}</p>}
        {children && <div className={clsx(title && 'mt-0.5', 'text-ink')}>{children}</div>}
        {action && <div className="mt-3">{action}</div>}
      </div>
    </div>
  );
}

/** Status lozenge (Jira-style): Color System fill + text, uppercase. It says where the request is, never how urgent. */
/** The status lozenge's anatomy (12px, bold, capitals, 3px radius). Only statuses are tags. */
export const LOZENGE = 'inline-flex items-center whitespace-nowrap rounded-[3px] px-1.5 py-0.5 text-[12px] font-bold uppercase leading-4 tracking-[0.02em]';

const BADGE: Record<CaseStatus, string> = {
  draft: 'bg-[var(--color-badge-received-bg)] text-[var(--color-badge-received-fg)]',
  submitted: 'bg-[var(--color-badge-received-bg)] text-[var(--color-badge-received-fg)]',
  reviewing: 'bg-[var(--color-badge-review-bg)] text-[var(--color-badge-review-fg)]',
  assigned: 'bg-[var(--color-badge-assigned-bg)] text-[var(--color-badge-assigned-fg)]',
  en_route: 'bg-[var(--color-badge-onway-bg)] text-[var(--color-badge-onway-fg)]',
  on_scene: 'bg-[var(--color-badge-here-bg)] text-[var(--color-badge-here-fg)]',
  needs_information: 'bg-[var(--color-badge-waiting-bg)] text-[var(--color-badge-waiting-fg)]',
  completed: 'bg-[var(--color-badge-done-bg)] text-[var(--color-badge-done-fg)]',
  cancelled: 'bg-[var(--color-badge-cancelled-bg)] text-[var(--color-badge-cancelled-fg)]',
};
export const statusTint = (s: CaseStatus) => BADGE[s];

/**
 * An empty or not-found state: a spot illustration from public/illustrations (one family: navy line, grey blob,
 * light red, one coral accent; a badge top left says which state: X no results, check all clear, ? not found),
 * then the message, then what to do. The picture is decoration: the words carry the meaning.
 */
export function EmptyState({ art, title, children, className, small }: { art: 'no-results' | 'all-clear' | 'not-found'; title: ReactNode; children?: ReactNode; className?: string; small?: boolean }) {
  return (
    <div className={clsx('flex flex-col items-center text-center', className)}>
      {/* Sized to the words under it: about 10 title heights wide in a page, 8 in the narrow queue pane. The SVGs share
          one tight canvas, so the three weigh the same and the gap to the title is the gap you see. */}
      <img src={`./illustrations/${art}.svg`} alt="" aria-hidden="true" className={small ? 'w-[120px]' : 'w-[176px]'} />
      {/* A div, not a p: the title can be the page's heading. */}
      <div className={clsx('font-semibold text-ink', small ? 'mt-3 text-[15px]' : 'mt-5 text-[17px]')}>{title}</div>
      {children}
    </div>
  );
}

export function StatusBadge({ status, label, className, explain }: { status: CaseStatus; label?: string; className?: string; explain?: boolean }) {
  const badge = (
    <span className={clsx(LOZENGE, BADGE[status], className)}>
      {label ?? STATUS_COPY[status].manager}
    </span>
  );
  const meaning = STATUS_MEANING[status];
  return explain && meaning ? <Tooltip text={meaning}>{badge}</Tooltip> : badge;
}

/**
 * A short explanation on hover. Positioned against the window, so a table's scroll box doesn't clip it.
 * The words are also in the page for screen readers (visually hidden), so nothing lives only in the tooltip.
 */
export function Tooltip({ text, children }: { text: string; children: ReactNode }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [at, setAt] = useState<{ x: number; y: number } | null>(null);
  const show = () => { const r = ref.current?.getBoundingClientRect(); if (r) setAt({ x: r.left + r.width / 2, y: r.bottom + 8 }); };
  return (
    // Also on keyboard focus: the lozenge can take focus, so the explanation isn't only for the mouse.
    <span ref={ref} tabIndex={0} className="inline-flex rounded-[3px]" onPointerEnter={show} onPointerLeave={() => setAt(null)}
      onFocus={show} onBlur={() => setAt(null)}>
      {children}
      <span className="sr-only">. {text}</span>
      {at && (
        <span aria-hidden="true" style={{ left: at.x, top: at.y }}
          className="anim-in pointer-events-none fixed z-50 w-max max-w-64 -translate-x-1/2 rounded-[6px] bg-indigo px-2.5 py-1.5 text-[13px] font-medium leading-5 text-white shadow-[0_4px_12px_rgba(34,39,73,0.25)]">
          {text}
        </span>
      )}
    </span>
  );
}

/** Status tag, the same lozenge in both apps; only the wording changes (the driver reads plainer words). */
export function StatusTag({ status, audience = 'manager', className }: { status: CaseStatus; audience?: 'driver' | 'manager'; className?: string }) {
  return <StatusBadge status={status} label={audience === 'driver' ? STATUS_COPY[status].driver : undefined} className={className} />;
}

// ── Dialog ─────────────────────────────────────────────────────────────────

export function Dialog({ open, onClose, title, children, footer, labelledBy }: {
  open: boolean; onClose: () => void; title: string; children: ReactNode; footer?: ReactNode; labelledBy?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    // On phones every dialog is a bottom sheet (thumb reach, page still visible above); from 640 px, centred.
    <dialog ref={ref} onClose={onClose} aria-labelledby={labelledBy ?? titleId}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
      className="sheet mx-0 mb-0 mt-auto max-h-[92dvh] w-full max-w-none overflow-y-auto rounded-t-[16px] border-0 bg-surface p-0 text-ink backdrop:bg-[rgba(20,24,47,0.45)] sm:m-auto sm:w-[min(480px,calc(100vw-32px))] sm:rounded-[var(--radius-ui)] sm:border sm:border-line">
      {open && <>
        <div aria-hidden="true" className="mx-auto mt-2 h-1 w-9 rounded-full bg-line-strong sm:hidden" />
        <div className="px-5 pb-5 pt-4 sm:p-6">
          <h2 id={titleId} className="text-[20px] font-bold leading-7 sm:text-[22px]">{title}</h2>
          <div className="mt-3 text-[15px] text-ink">{children}</div>
        </div>
        {footer && <div className="flex flex-col-reverse gap-2 border-t border-line px-5 pb-[max(16px,env(safe-area-inset-bottom))] pt-4 *:w-full sm:flex-row sm:flex-wrap sm:justify-end sm:px-6 sm:pb-4 sm:*:w-auto">{footer}</div>}
      </>}
    </dialog>
  );
}

/**
 * A task that interrupts the page without leaving it. On phones it rises from the bottom (within thumb reach,
 * the page still visible above); from 640 px it is a centred dialog. Native <dialog>: focus stays inside,
 * Escape and the backdrop close it.
 */
export function Sheet({ open, onClose, title, description, children, footer }: {
  open: boolean; onClose: () => void; title: string; description?: ReactNode; children: ReactNode; footer?: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog ref={ref} onClose={onClose} aria-labelledby={titleId}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
      className="sheet mx-0 mb-0 mt-auto max-h-[92dvh] w-full max-w-none overflow-y-auto rounded-t-[16px] border-0 bg-surface p-0 text-ink backdrop:bg-[rgba(20,24,47,0.45)] sm:m-auto sm:w-[min(520px,calc(100vw-32px))] sm:rounded-[var(--radius-ui)] sm:border sm:border-line">
      {open && <>
        <div aria-hidden="true" className="mx-auto mt-2 h-1 w-9 rounded-full bg-line-strong sm:hidden" />
        <div className="flex items-start justify-between gap-3 px-5 pt-4 sm:px-6 sm:pt-6">
          <div>
            {/* Focus starts on the title, not the close button or the field: no ring on open, no keyboard popping up. */}
            <h2 id={titleId} tabIndex={-1} autoFocus className="text-[20px] font-bold leading-7 outline-none">{title}</h2>
            {description && <p className="mt-1 text-[15px] text-ink-2">{description}</p>}
          </div>
          <button type="button" onClick={onClose} aria-label="Close"
            className="-mr-2 -mt-1 flex size-11 shrink-0 items-center justify-center rounded-full text-ink-2 hover:bg-hover hover:text-ink active:bg-pressed">
            <IconX size={24} />
          </button>
        </div>
        <div className="px-5 pt-4 sm:px-6">{children}</div>
        {footer && <div className="mt-5 flex flex-col gap-2 px-5 pb-[max(16px,env(safe-area-inset-bottom))] sm:flex-row-reverse sm:px-6 sm:pb-6">{footer}</div>}
      </>}
    </dialog>
  );
}

// ── Brand ──────────────────────────────────────────────────────────────────

export function Logo({ tone = 'color', className }: { tone?: 'color' | 'white'; className?: string }) {
  return <img src={`./brand/${tone === 'white' ? 'alligo-logo-white' : 'alligo-logo'}.svg`} alt="allígo" className={clsx('block h-auto', className)} />;
}

export function Symbol({ className }: { className?: string }) {
  return <img src="./brand/alligo-symbol.svg" alt="" aria-hidden="true" className={clsx('block', className)} />;
}

export function VisuallyHidden({ children }: { children: ReactNode }) {
  return <span className="sr-only">{children}</span>;
}

export type AttentionKind = 'hurt' | 'urgent' | 'overdue' | 'late' | 'soon' | 'noeta' | 'policy';
/**
 * Two levels, told apart by colour only; both are an icon and words, never a filled tag (tags are for statuses):
 * - Critical (a person on the road is affected now: an urgent notice, a late tow): red.
 * - Warning (our own deadlines and checks: overdue, no arrival time, expired policy): amber.
 */
const ATTENTION: Record<AttentionKind, { Icon: (p: { size?: number; className?: string }) => ReactNode; tone: string }> = {
  hurt: { Icon: IconPhone, tone: 'text-[var(--color-attn-critical)]' },
  urgent: { Icon: IconNoticeAlert, tone: 'text-[var(--color-attn-critical)]' },
  late: { Icon: IconTruck, tone: 'text-[var(--color-attn-critical)]' },
  overdue: { Icon: IconClock, tone: 'text-[var(--color-attn-warning)]' },
  policy: { Icon: IconShieldAlert, tone: 'text-[var(--color-attn-warning)]' },
  soon: { Icon: IconClock, tone: 'text-[var(--color-attn-warning)]' },
  noeta: { Icon: IconClockFading, tone: 'text-[var(--color-attn-warning)]' },
};

export function AttentionIndicator({ kind, children, className }: { kind: AttentionKind; children: ReactNode; className?: string }) {
  const { Icon, tone } = ATTENTION[kind];
  return (
    <span className={clsx('inline-flex items-center gap-1.5 font-medium', tone, className)}>
      <Icon size={15} className="shrink-0" />
      {children}
    </span>
  );
}


/**
 * A count, as in messaging apps: white figure on red (#D92D2D, 4.8:1). The same in both apps, for messages and
 * for cases that need attention, so a red counter always means «there is something to look at».
 */
export function Counter({ n, label, className }: { n: number; label: string; className?: string }) {
  return (
    <span className={clsx('inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-counter px-1.5 text-[12px] font-bold leading-none text-white tabular', className)}>
      {n}<span className="sr-only"> {label}</span>
    </span>
  );
}
