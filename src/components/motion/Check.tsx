import type { ReactNode } from 'react';
import { motion } from 'motion/react';
import { cx } from '../../lib/format';
import { spring } from '../../motion/tokens';

const INK = '#2b2723';
const EMPTY_BORDER = '#d9d1c5';

/**
 * Decorative completion mark. The tick draws itself (pathLength) and the
 * circle pops with a playful spring, small exaggeration for a frequent,
 * satisfying moment. Under reduced motion the pop is dropped by MotionConfig;
 * the fill colour still changes, so state is never lost.
 */
export function CheckMark({ checked, size = 20 }: { checked: boolean; size?: number }) {
  return (
    <motion.span
      aria-hidden
      className="relative grid shrink-0 place-items-center rounded-full border-[1.5px]"
      style={{ width: size, height: size }}
      initial={false}
      animate={{
        backgroundColor: checked ? INK : 'rgba(255,255,255,1)',
        borderColor: checked ? INK : EMPTY_BORDER,
        scale: checked ? [0.82, 1] : 1,
      }}
      transition={{
        backgroundColor: { duration: 0.12, ease: 'linear' },
        borderColor: { duration: 0.12, ease: 'linear' },
        scale: spring.playful,
      }}
    >
      <svg viewBox="0 0 24 24" fill="none" style={{ width: size * 0.66, height: size * 0.66 }}>
        <motion.path
          d="M5 12.5 9.5 17 19 7.5"
          stroke="#fff"
          strokeWidth={3}
          strokeLinecap="round"
          strokeLinejoin="round"
          initial={false}
          animate={{ pathLength: checked ? 1 : 0, opacity: checked ? 1 : 0 }}
          transition={{ pathLength: { ...spring.snappy, delay: checked ? 0.04 : 0 }, opacity: { duration: 0.08 } }}
        />
      </svg>
    </motion.span>
  );
}

/** A whole-row checkbox: big target (Fitts), the mark is decoration, state lives in aria-checked. */
export function CheckButton({
  checked,
  onToggle,
  children,
  className,
  size,
  label,
}: {
  checked: boolean;
  onToggle: () => void;
  children?: ReactNode;
  className?: string;
  size?: number;
  label?: string;
}) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-label={label}
      onClick={onToggle}
      className={cx('press flex items-center gap-3 text-left', className)}
    >
      <CheckMark checked={checked} size={size} />
      {children}
    </button>
  );
}
