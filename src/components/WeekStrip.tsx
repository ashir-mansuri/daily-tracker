import { useId, useRef, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { addDays, formatShort, formatWeekdayLong, formatWeekdayShort, fromISO, startOfWeek, weekDates } from '../lib/date';
import { cx } from '../lib/format';
import { ease, spring } from '../motion/tokens';
import { useReduceMotion } from '../motion/reduced-motion';
import type { ISODate } from '../types';
import { Button, IconButton } from './ui/primitives';

/** +1 when `key` moved forward, -1 when it moved back. Uses the previous-render pattern. */
export function useSlideDirection(key: string | number): 1 | -1 {
  const prev = useRef(key);
  const dir = useRef<1 | -1>(1);
  if (prev.current !== key) {
    dir.current = key > prev.current ? 1 : -1;
    prev.current = key;
  }
  return dir.current;
}

export const slideVariants = {
  enter: (dir: number) => ({ opacity: 0, x: dir * 24 }),
  center: { opacity: 1, x: 0, transition: { x: spring.standard, opacity: { duration: 0.18 } } },
  exit: (dir: number) => ({ opacity: 0, x: dir * -24, transition: { duration: 0.14, ease: ease.accelerate } }),
};

/**
 * Week date switcher. The selected-day pill is a shared layoutId that glides
 * between days; changing week slides the row in the direction of travel.
 */
export function WeekStrip({
  date,
  today,
  onSelect,
  meta,
  compact = false,
}: {
  date: ISODate;
  today: ISODate;
  onSelect: (date: ISODate) => void;
  /** Small per-day indicator under the date (0–100 progress, or a node). */
  meta?: (date: ISODate) => ReactNode;
  compact?: boolean;
}) {
  const days = weekDates(date);
  const weekStart = startOfWeek(date);
  const dir = useSlideDirection(weekStart) * (useReduceMotion() ? 0 : 1);
  const range = `${formatShort(days[0])} – ${formatShort(days[6])}`;
  const isThisWeek = startOfWeek(today) === weekStart;
  const gid = useId(); // scope the shared pill to this strip and this week

  return (
    <div>
      <div className="mb-2 flex items-center justify-between gap-2">
        <p className="text-[13px] font-medium text-ink-soft">
          {isThisWeek ? 'This week' : range}
          {isThisWeek && <span className="ml-1.5 font-normal text-muted">{range}</span>}
        </p>
        <div className="flex items-center gap-1">
          {date !== today && (
            <Button size="sm" variant="ghost" onClick={() => onSelect(today)}>
              Today
            </Button>
          )}
          <IconButton icon={ChevronLeft} label="Previous week" size="sm" subtle onClick={() => onSelect(addDays(date, -7))} />
          <IconButton icon={ChevronRight} label="Next week" size="sm" subtle onClick={() => onSelect(addDays(date, 7))} />
        </div>
      </div>
      <div className="relative overflow-hidden">
        <AnimatePresence mode="popLayout" initial={false} custom={dir}>
          <motion.div
            key={weekStart}
            custom={dir}
            variants={slideVariants}
            initial="enter"
            animate="center"
            exit="exit"
            className="grid grid-cols-7 gap-1"
          >
            {days.map((d) => {
              const selected = d === date;
              const isToday = d === today;
              return (
                <button
                  key={d}
                  type="button"
                  aria-pressed={selected}
                  aria-label={`${formatWeekdayLong(d)} ${formatShort(d)}${isToday ? ', today' : ''}`}
                  onClick={() => onSelect(d)}
                  className={cx(
                    'press relative z-0 flex flex-col items-center rounded-2xl',
                    compact ? 'py-1.5' : 'py-2',
                    selected ? 'text-on-ink' : 'text-ink hover:bg-subtle',
                  )}
                >
                  {selected && (
                    <motion.span
                      layoutId={`${gid}-${weekStart}`}
                      className="absolute inset-0 -z-10 rounded-2xl bg-ink"
                      transition={spring.snappy}
                    />
                  )}
                  <span className={cx('text-[11px] font-medium uppercase', selected ? 'text-on-ink/70' : 'text-muted')}>
                    {formatWeekdayShort(d)}
                  </span>
                  <span className={cx('tnum font-semibold', compact ? 'text-[15px]' : 'text-lg leading-7')}>
                    {fromISO(d).getDate()}
                  </span>
                  <span className="flex h-2 items-center">
                    {meta ? meta(d) : isToday && <span className={cx('size-1 rounded-full', selected ? 'bg-on-ink' : 'bg-ink')} />}
                  </span>
                </button>
              );
            })}
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}

/** A 3-dot completion meter used under each day in the week strip. */
export function DayMeter({ value, selected, isToday }: { value: number; selected: boolean; isToday: boolean }) {
  const filled = value >= 85 ? 3 : value >= 50 ? 2 : value > 0 ? 1 : 0;
  return (
    <span className="flex gap-0.5" aria-hidden>
      {[0, 1, 2].map((i) => (
        <span
          key={i}
          className={cx(
            'size-1 rounded-full transition-colors duration-150',
            i < filled ? (selected ? 'bg-on-ink' : 'bg-ink') : selected ? 'bg-on-ink/30' : isToday ? 'bg-ink/25' : 'bg-line-strong',
          )}
        />
      ))}
    </span>
  );
}
