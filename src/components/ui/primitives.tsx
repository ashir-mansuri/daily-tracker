import { forwardRef, useId, type ButtonHTMLAttributes, type ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import { TONE } from '../../config';
import { cx } from '../../lib/format';
import type { Tone } from '../../types';

/* ---------- Card ---------- */

export function Card({
  title,
  icon: Icon,
  subtitle,
  action,
  children,
  className,
  bodyClassName,
  id,
}: {
  title?: ReactNode;
  icon?: LucideIcon;
  subtitle?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
  bodyClassName?: string;
  id?: string;
}) {
  const titleId = useId();
  return (
    <section
      id={id}
      aria-labelledby={title ? titleId : undefined}
      className={cx('rounded-2xl border border-line bg-card shadow-card', className)}
    >
      {title && (
        <header className="flex min-h-14 items-center justify-between gap-3 px-5 pt-3.5 pb-2">
          <div className="flex min-w-0 items-center gap-2">
            {Icon && <Icon className="size-4 shrink-0 text-muted" strokeWidth={1.75} aria-hidden />}
            <h2 id={titleId} className="shrink-0 text-[15px] font-semibold tracking-[-0.01em] whitespace-nowrap">
              {title}
            </h2>
            {subtitle && <span className="truncate text-xs text-muted">{subtitle}</span>}
          </div>
          {action}
        </header>
      )}
      <div className={cx('px-5 pb-5', !title && 'pt-5', bodyClassName)}>{children}</div>
    </section>
  );
}

/* ---------- Pill ---------- */

export function Pill({
  tone = 'stone',
  dot = false,
  children,
  className,
}: {
  tone?: Tone;
  dot?: boolean;
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cx(
        'inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11.5px] leading-5 font-medium whitespace-nowrap',
        TONE[tone].pill,
        className,
      )}
    >
      {dot && <span className={cx('size-1.5 shrink-0 rounded-full', TONE[tone].dot)} aria-hidden />}
      {children}
    </span>
  );
}

/* ---------- Buttons ---------- */

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  size?: 'sm' | 'md';
  icon?: LucideIcon;
};

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'secondary', size = 'md', icon: Icon, className, children, type = 'button', ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      className={cx(
        'press inline-flex shrink-0 items-center justify-center gap-1.5 rounded-full font-medium whitespace-nowrap disabled:cursor-not-allowed disabled:opacity-50',
        size === 'sm' ? 'h-8 px-3 text-[13px]' : 'h-10 px-4 text-sm',
        variant === 'primary' && 'bg-ink text-on-ink hover:bg-ink-soft',
        variant === 'secondary' && 'border border-line bg-field text-ink hover:border-line-strong hover:bg-subtle/60',
        variant === 'ghost' && 'text-ink-soft hover:bg-subtle hover:text-ink',
        variant === 'danger' && 'bg-rose-700 text-on-accent hover:bg-rose-500',
        className,
      )}
      {...rest}
    >
      {Icon && <Icon className={size === 'sm' ? 'size-3.5' : 'size-4'} strokeWidth={2} aria-hidden />}
      {children}
    </button>
  );
});

export const IconButton = forwardRef<
  HTMLButtonElement,
  ButtonHTMLAttributes<HTMLButtonElement> & { icon: LucideIcon; label: string; size?: 'sm' | 'md'; subtle?: boolean }
>(function IconButton({ icon: Icon, label, size = 'md', subtle = false, className, type = 'button', ...rest }, ref) {
  return (
    <button
      ref={ref}
      type={type}
      aria-label={label}
      title={label}
      className={cx(
        'press inline-grid shrink-0 place-items-center rounded-full text-ink-soft hover:bg-subtle hover:text-ink',
        size === 'sm' ? 'size-8 [@media(pointer:coarse)]:size-10' : 'size-9 [@media(pointer:coarse)]:size-11',
        !subtle && 'border border-line bg-field',
        className,
      )}
      {...rest}
    >
      <Icon className={size === 'sm' ? 'size-3.5' : 'size-4'} strokeWidth={2} aria-hidden />
    </button>
  );
});

/* ---------- Form fields ---------- */

export const inputClass =
  'h-10 w-full rounded-xl border border-line bg-field px-3 text-ink placeholder:text-muted/80 outline-none transition-[border-color,box-shadow] duration-150 focus:border-ink-soft focus:ring-3 focus:ring-ink/8';

export const selectClass = cx(inputClass, 'cursor-pointer appearance-none bg-[length:14px] bg-[right_10px_center] bg-no-repeat pr-8');

/** Inline chevron for <select> without loading an image (data URIs are allowed). */
export const selectStyle = {
  backgroundImage:
    "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%238a8279' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E\")",
};

export function Field({ label, hint, error, children }: { label: string; hint?: string; error?: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-[13px] font-medium text-ink-soft">{label}</span>
      {children}
      {error ? (
        <span className="mt-1 block text-xs text-rose-700" role="alert">
          {error}
        </span>
      ) : hint ? (
        <span className="mt-1 block text-xs text-muted">{hint}</span>
      ) : null}
    </label>
  );
}

/* ---------- Misc ---------- */

export function EmptyState({ icon: Icon, title, children }: { icon: LucideIcon; title: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-line px-4 py-8 text-center">
      <Icon className="size-5 text-muted" strokeWidth={1.75} aria-hidden />
      <p className="text-sm font-medium text-ink-soft">{title}</p>
      {children && <div className="text-[13px] text-muted">{children}</div>}
    </div>
  );
}

export function Stat({ label, children, foot }: { label: string; children: ReactNode; foot?: ReactNode }) {
  return (
    <div className="rounded-2xl border border-line bg-card px-5 py-4 shadow-card">
      <p className="text-[13px] text-muted">{label}</p>
      <div className="stat-num mt-1 text-[26px] leading-tight font-semibold tracking-[-0.02em]">{children}</div>
      {foot && <div className="mt-1.5 text-xs text-muted">{foot}</div>}
    </div>
  );
}
