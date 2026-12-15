import { motion } from 'motion/react';
import { cx } from '../../lib/format';
import { spring } from '../../motion/tokens';

/** Visual switch knob. State lives on the parent's role="switch" + aria-checked. */
export function Toggle({ on }: { on: boolean }) {
  return (
    <span aria-hidden className={cx('relative h-6 w-10 shrink-0 rounded-full transition-colors duration-150', on ? 'bg-ink' : 'bg-line-strong')}>
      <motion.span
        className={cx('absolute top-0.5 left-0.5 size-5 rounded-full shadow transition-colors duration-150', on ? 'bg-on-ink' : 'bg-white')}
        initial={false}
        animate={{ x: on ? 16 : 0 }}
        transition={spring.snappy}
      />
    </span>
  );
}
