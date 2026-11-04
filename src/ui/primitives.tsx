import clsx from 'clsx';
import {
  forwardRef, useEffect, useId, useRef,
  type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes,
} from 'react';
import type { CaseStatus } from '../domain/types';
import { STATUS_COPY } from '../domain/labels';
import { IconAlertCircle, IconCheck, IconChevronDown, IconInfo, STATUS_ICON } from './icons';

// ── Buttons ────────────────────────────────────────────────────────────────
// Coral is reserved for the one primary action on a screen; text on coral is
// #14182F for contrast. Every button is at least 44 px tall.

type Variant = 'primary' | 'dark' | 'secondary' | 'ghost';
const btn: Record<Variant, string> = {
  primary: 'bg-coral text-on-coral hover:bg-coral-hover',
  dark: 'bg-indigo text-white hover:bg-indigo-hover',
  secondary: 'bg-surface text-ink border border-line-strong hover:bg-soft',
  ghost: 'text-ink hover:bg-soft',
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
  'inline-flex min-h-11 items-center gap-1.5 self-start rounded-[4px] text-[15px] font-semibold text-ink',
  'decoration-1 underline-offset-4 hover:underline active:opacity-70',
  'disabled:cursor-not-allowed disabled:text-ink-2/60 disabled:no-underline',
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

interface FieldBase { label: string; hint?: ReactNode; error?: string; optional?: boolean }

function useFieldIds(error?: string, hint?: ReactNode) {
  const id = useId();
  const hintId = `${id}-hint`;
  const errId = `${id}-err`;
  const describedBy = [hint ? hintId : null, error ? errId : null].filter(Boolean).join(' ') || undefined;
  return { id, hintId, errId, describedBy };
}

function Label({ htmlFor, label, optional }: { htmlFor: string; label: string; optional?: boolean }) {
  return (
    <label htmlFor={htmlFor} className="mb-1.5 block text-[14px] font-semibold text-ink">
      {label}
      {optional && <span className="font-normal text-ink-2"> (optional)</span>}
    </label>
  );
}

/** Shared look of every field (inputs, textareas, selects). */
export const inputCls = (error?: string) =>
  clsx(
    'block w-full rounded-[var(--radius-ui)] border bg-surface px-3.5 text-[16px] text-ink placeholder:text-ink-3',
    'focus:outline-offset-0',
    // Error: a 1 px red border; on focus it only thickens to 2 px (border + 1 px outline), never a heavy frame.
    error ? 'border-danger focus:outline-1 focus:outline-danger' : 'border-line-strong focus:border-indigo focus:outline-1 focus:outline-indigo',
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

export function Select({ label, hint, error, optional, className, children, ...rest }: FieldBase & SelectHTMLAttributes<HTMLSelectElement>) {
  const f = useFieldIds(error, hint);
  return (
    <div className={className}>
      <Label htmlFor={f.id} label={label} optional={optional} />
      {hint && <p id={f.hintId} className="-mt-0.5 mb-2 text-[14px] text-ink-2">{hint}</p>}
      {/* Native list (best on phones), but drawn like the other fields: same height, border and chevron on every OS. */}
      <div className="relative">
        <select id={f.id} aria-invalid={!!error || undefined} aria-describedby={f.describedBy}
          className={clsx(inputCls(error), 'min-h-12 cursor-pointer appearance-none pr-11')} {...rest}>
          {children}
        </select>
        <IconChevronDown size={18} aria-hidden="true" className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-ink-2" />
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
              value === o.value ? 'border-indigo bg-soft shadow-[inset_0_0_0_1px_var(--color-indigo)]'
                : clsx('bg-surface hover:bg-soft', error ? 'border-danger' : 'border-line-strong'),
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

// ── Feedback ───────────────────────────────────────────────────────────────

type Tone = 'info' | 'error' | 'success' | 'neutral';

/** Solid, light fills with no stroke; the icon carries the tone's colour, text stays dark for contrast. */
const NOTICE_TONE: Record<Tone, { box: string; icon: string }> = {
  error: { box: 'bg-[var(--color-danger-bg)]', icon: 'text-danger' },
  success: { box: 'bg-st-done-bg', icon: 'text-st-done-fg' },
  info: { box: 'bg-[var(--color-info-bg)]', icon: 'text-indigo' },
  neutral: { box: 'bg-soft', icon: 'text-ink-2' },
};

export function Notice({ tone = 'info', title, children, action, className, live }: {
  tone?: Tone; title?: ReactNode; children?: ReactNode; action?: ReactNode; className?: string; live?: 'polite' | 'assertive';
}) {
  const Icon = tone === 'error' ? IconAlertCircle : tone === 'success' ? IconCheck : IconInfo;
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

/** Status shown as glyph + text on a neutral surface. Never colour alone. */
const TONE = {
  new: 'border-st-new-line bg-st-new-bg text-st-new-fg',
  wait: 'border-st-wait-line bg-st-wait-bg text-st-wait-fg',
  active: 'border-st-active-line bg-st-active-bg text-st-active-fg',
  done: 'border-st-done-line bg-st-done-bg text-st-done-fg',
  closed: 'border-line-strong bg-soft text-ink-2',
};
/** New (manager must act) · waiting on the driver · in progress · done. */
const STATUS_TONE: Record<CaseStatus, string> = {
  draft: TONE.active,
  submitted: TONE.new,
  needs_information: TONE.wait,
  reviewing: TONE.active,
  assigned: TONE.active,
  en_route: TONE.active,
  completed: TONE.done,
  cancelled: TONE.closed,
};

export function StatusTag({ status, audience = 'manager', className }: { status: CaseStatus; audience?: 'driver' | 'manager'; className?: string }) {
  const copy = STATUS_COPY[status];
  const Icon = STATUS_ICON[copy.icon];
  return (
    <span className={clsx(
      'inline-flex items-center gap-1.5 whitespace-nowrap rounded-[6px] border px-2 py-0.5 text-[13px] font-medium',
      STATUS_TONE[status],
      className,
    )}>
      <Icon size={15} />
      {audience === 'driver' ? copy.driver : copy.manager}
    </span>
  );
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
    <dialog ref={ref} onClose={onClose} aria-labelledby={labelledBy ?? titleId}
      className="m-auto w-[min(480px,calc(100vw-32px))] rounded-[var(--radius-ui)] border border-line bg-surface p-0 text-ink">
      <div className="p-6">
        <h2 id={titleId} className="text-[22px] font-bold leading-7">{title}</h2>
        <div className="mt-3 text-[15px] text-ink">{children}</div>
      </div>
      {footer && <div className="flex flex-wrap justify-end gap-2 border-t border-line px-6 py-4">{footer}</div>}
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

/**
 * Something that needs attention, said in the text itself rather than as one more tag:
 * an orange dot + dark-orange words (6:1 on white). Used for «Overdue» and driver notices.
 */
export function AlertText({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <span className={clsx('inline-flex items-baseline gap-1.5 font-semibold text-[var(--color-alert-ink)]', className)}>
      <span aria-hidden="true" className="size-2 shrink-0 translate-y-[-1px] self-center rounded-full bg-[var(--color-alert)]" />
      {children}
    </span>
  );
}
