import { motion } from 'motion/react';
import { cx } from '../../lib/format';
import { spring } from '../../motion/tokens';

/**
 * Progress fill moves by translateX inside a clipped track (not width), so it
 * stays on the compositor and its rounded end never distorts. A spring means
 * rapid ticks retarget smoothly instead of queueing.
 */
export function ProgressBar({
  value,
  label,
  className,
  fillClassName = 'bg-ink',
  height = 'h-1.5',
}: {
  value: number; // 0–100
  label: string;
  className?: string;
  fillClassName?: string;
  height?: string;
}) {
  const v = Math.max(0, Math.min(100, value));
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(v)}
      className={cx('relative overflow-hidden rounded-full bg-subtle', height, className)}
    >
      <motion.div
        className={cx('absolute inset-0 rounded-full', fillClassName)}
        initial={false}
        animate={{ x: `${v - 100}%` }}
        transition={spring.standard}
      />
    </div>
  );
}

export function ProgressRing({
  value,
  size = 92,
  stroke = 8,
  className,
}: {
  value: number; // 0–100
  size?: number;
  stroke?: number;
  className?: string;
}) {
  const r = (size - stroke) / 2;
  const c = size / 2;
  const v = Math.max(0, Math.min(100, value)) / 100;
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className={cx('-rotate-90', className)} aria-hidden>
      <circle cx={c} cy={c} r={r} fill="none" stroke="var(--color-subtle)" strokeWidth={stroke} />
      <motion.circle
        cx={c}
        cy={c}
        r={r}
        fill="none"
        stroke="var(--color-ink)"
        strokeWidth={stroke}
        strokeLinecap="round"
        initial={false}
        animate={{ pathLength: v, opacity: v > 0 ? 1 : 0 }}
        transition={{ pathLength: spring.standard, opacity: { duration: 0.12 } }}
      />
    </svg>
  );
}
