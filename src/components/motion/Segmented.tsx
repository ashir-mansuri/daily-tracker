import { useId, useRef, type KeyboardEvent, type ReactNode } from 'react';
import { motion } from 'motion/react';
import type { LucideIcon } from 'lucide-react';
import { cx } from '../../lib/format';
import { spring } from '../../motion/tokens';

export interface SegmentOption<T extends string | number> {
  value: T;
  label: ReactNode;
  icon?: LucideIcon;
  /** Accessible name when the label is visual only. */
  ariaLabel?: string;
  /** Extra classes for the sliding indicator when this option is active (e.g. a tint). */
  indicatorClassName?: string;
  activeTextClassName?: string;
}

/**
 * Segmented control / pill switcher.
 * - The active indicator is one shared `layoutId` element that slides between
 *   options on a snappy spring (interruptible: rapid clicks retarget mid-flight).
 * - Press feedback via the .press class (scale 0.97, off under reduced motion).
 * - Keyboard: arrow keys move and select (radiogroup pattern, roving tabindex).
 */
export function Segmented<T extends string | number>({
  options,
  value,
  onChange,
  ariaLabel,
  size = 'md',
  fill = false,
  className,
}: {
  options: SegmentOption<T>[];
  value: T | undefined;
  onChange: (value: T) => void;
  ariaLabel: string;
  size?: 'xs' | 'sm' | 'md';
  fill?: boolean;
  className?: string;
}) {
  const gid = useId();
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const activeIndex = options.findIndex((o) => o.value === value);

  const onKeyDown = (e: KeyboardEvent, i: number) => {
    const delta = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
    if (!delta && e.key !== 'Home' && e.key !== 'End') return;
    e.preventDefault();
    const next =
      e.key === 'Home' ? 0 : e.key === 'End' ? options.length - 1 : (i + delta + options.length) % options.length;
    onChange(options[next].value);
    refs.current[next]?.focus();
  };

  return (
    <div
      role="radiogroup"
      aria-label={ariaLabel}
      className={cx('relative rounded-full bg-subtle p-1', fill ? 'flex w-full' : 'inline-flex', className)}
    >
      {options.map((o, i) => {
        const active = i === activeIndex;
        const Icon = o.icon;
        return (
          <button
            key={String(o.value)}
            ref={(el) => {
              refs.current[i] = el;
            }}
            type="button"
            role="radio"
            aria-checked={active}
            aria-label={o.ariaLabel}
            tabIndex={active || (activeIndex === -1 && i === 0) ? 0 : -1}
            onClick={() => onChange(o.value)}
            onKeyDown={(e) => onKeyDown(e, i)}
            className={cx(
              'press relative z-0 flex items-center justify-center gap-1.5 rounded-full font-medium whitespace-nowrap',
              // Touch screens get 36–40 px targets; mouse keeps the compact size.
              size === 'xs' && 'h-7 px-2.5 text-xs max-sm:h-9 [@media(pointer:coarse)]:h-9',
              size === 'sm' && 'h-8 px-3 text-[13px] max-sm:h-10 [@media(pointer:coarse)]:h-10',
              size === 'md' && 'h-9 px-4 text-[13.5px]',
              fill && 'flex-1',
              active ? (o.activeTextClassName ?? 'text-on-pill') : 'text-muted hover:text-ink-soft',
            )}
          >
            {active && (
              <motion.span
                layoutId={`${gid}-indicator`}
                className={cx('absolute inset-0 -z-10 rounded-full bg-white shadow-card', o.indicatorClassName)}
                transition={spring.snappy}
              />
            )}
            {Icon && <Icon className="size-3.5" strokeWidth={2} aria-hidden />}
            <span>{o.label}</span>
          </button>
        );
      })}
    </div>
  );
}
