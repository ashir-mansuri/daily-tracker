import { useRef, type KeyboardEvent } from 'react';
import { motion } from 'motion/react';
import { Check } from 'lucide-react';
import { THEMES } from '../data/themes';
import { cx } from '../lib/format';
import { spring } from '../motion/tokens';
import type { ThemeMode } from '../types';

/**
 * Theme swatches as a radio group (4 × 2). Arrow keys move and choose, like a
 * native radio group; the chosen swatch gets an outline and its check pops in.
 */
export function ThemePicker({ value, onChange, className }: { value: ThemeMode; onChange: (t: ThemeMode) => void; className?: string }) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const current = Math.max(
    0,
    THEMES.findIndex((t) => t.id === value),
  );

  const onKeyDown = (e: KeyboardEvent) => {
    const step: Record<string, number> = { ArrowRight: 1, ArrowDown: 4, ArrowLeft: -1, ArrowUp: -4 };
    let next: number | null = null;
    if (e.key in step) next = (current + step[e.key] + THEMES.length) % THEMES.length;
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = THEMES.length - 1;
    if (next === null) return;
    e.preventDefault();
    onChange(THEMES[next].id);
    refs.current[next]?.focus();
  };

  return (
    <div role="radiogroup" aria-label="Theme" onKeyDown={onKeyDown} className={cx('grid w-full max-w-[19rem] grid-cols-4 gap-1', className)}>
      {THEMES.map((t, i) => {
        const on = i === current;
        return (
          <button
            key={t.id}
            ref={(el) => {
              refs.current[i] = el;
            }}
            type="button"
            role="radio"
            aria-checked={on}
            tabIndex={on ? 0 : -1}
            onClick={() => onChange(t.id)}
            className="press flex min-h-16 flex-col items-center justify-center gap-1.5 rounded-xl px-1 py-1.5 hover:bg-subtle"
          >
            <span
              className={cx(
                'grid size-9 place-items-center rounded-full shadow-[inset_0_0_0_1px_rgb(0_0_0/0.12)] outline-offset-2 transition-[outline-color] duration-150',
                on ? 'outline-2 outline-ink' : 'outline-2 outline-transparent',
              )}
              style={{ background: t.swatch }}
              aria-hidden
            >
              {on && (
                <motion.span initial={{ scale: 0.4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={spring.playful} className="grid">
                  <Check className="size-4" strokeWidth={3} style={{ color: t.check }} />
                </motion.span>
              )}
            </span>
            <span className={cx('text-[12px] leading-tight', on ? 'font-semibold text-ink' : 'font-medium text-ink-soft')}>{t.label}</span>
          </button>
        );
      })}
    </div>
  );
}
