import { useRef, useState, type FocusEvent, type PointerEvent } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { formatShort, formatWeekdayLong, formatWeekdayShort, fromISO, startOfWeek } from '../../lib/date';
import { cx } from '../../lib/format';
import { spring, staggerDelay } from '../../motion/tokens';
import type { Money } from '../../state/useMoney';
import type { ISODate, SpendEntry } from '../../types';

const PLOT_H = 180;

/** Round the axis top up to 1, 2, 2.5 or 5 × 10ⁿ so gridlines land on readable values. */
function niceMax(v: number): number {
  if (v <= 0) return 1000;
  const exp = 10 ** Math.floor(Math.log10(v));
  const f = v / exp;
  const nf = f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10;
  return nf * exp;
}

/**
 * Weekly spending in the display currency, one bar per day (single series → no legend).
 * Bars are HTML: a full-height fill translated down inside a clipped track, so growth is a
 * compositor-only transform and the 4 px rounded top never squashes.
 * Mouse hover and keyboard focus show a tooltip; a tap (touch) selects the day, and the
 * breakdown below the chart slides in, so nothing depends on hover.
 */
export function SpendingChart({
  dates,
  totals,
  entries,
  budget,
  selected,
  today,
  money,
  onSelect,
}: {
  dates: ISODate[];
  totals: number[];
  entries: SpendEntry[];
  budget: number;
  selected: ISODate;
  today: ISODate;
  money: Money;
  onSelect: (d: ISODate) => void;
}) {
  const [hover, setHover] = useState<number | null>(null);
  const lastPointer = useRef<string>('mouse');
  const max = niceMax(Math.max(budget * 1.1, ...totals));
  const weekKey = startOfWeek(dates[0]);
  const budgetPct = (budget / max) * 100;

  const enter = (e: PointerEvent, i: number) => {
    lastPointer.current = e.pointerType;
    if (e.pointerType === 'mouse') setHover(i);
  };
  const focus = (e: FocusEvent<HTMLButtonElement>, i: number) => {
    if (e.currentTarget.matches(':focus-visible') && lastPointer.current !== 'touch') setHover(i);
  };

  return (
    <div className="relative select-none">
      <div className="flex gap-2">
        {/* Y axis */}
        <div className="relative w-11 shrink-0 text-right text-[11px] text-muted" style={{ height: PLOT_H }} aria-hidden>
          {[1, 0.5, 0].map((t) => (
            <span key={t} className="tnum absolute right-0 -translate-y-1/2 whitespace-nowrap" style={{ top: `${(1 - t) * 100}%` }}>
              {money.fmtCompact(max * t)}
            </span>
          ))}
        </div>

        <div className="relative flex-1">
          {/* Gridlines + budget reference */}
          <div className="pointer-events-none absolute inset-x-0 top-0" style={{ height: PLOT_H }} aria-hidden>
            {[0, 0.5, 1].map((t) => (
              <div key={t} className={cx('absolute inset-x-0 border-t', t === 1 ? 'border-line-strong' : 'border-line')} style={{ top: `${t * 100}%` }} />
            ))}
            <div className="absolute inset-x-0 border-t border-dashed border-ink-soft/60" style={{ bottom: `${budgetPct}%` }}>
              <span className="absolute -top-[18px] right-0 rounded bg-card/90 px-1 text-[11px] whitespace-nowrap text-ink-soft">
                Budget {money.fmtCompact(budget)}/day
              </span>
            </div>
          </div>

          {/* Bars */}
          <div className="relative grid grid-cols-7" role="group" aria-label="Spending per day">
            {dates.map((d, i) => {
              const v = totals[i];
              const isSel = d === selected;
              return (
                <button
                  key={d}
                  type="button"
                  aria-pressed={isSel}
                  aria-label={`${formatWeekdayLong(d)} ${formatShort(d)}: ${money.fmt(v)}`}
                  onClick={() => onSelect(d)}
                  onPointerDown={(e) => (lastPointer.current = e.pointerType)}
                  onPointerEnter={(e) => enter(e, i)}
                  onPointerLeave={() => setHover((h) => (h === i ? null : h))}
                  onFocus={(e) => focus(e, i)}
                  onBlur={() => setHover((h) => (h === i ? null : h))}
                  className="group relative flex touch-manipulation flex-col items-stretch rounded-lg focus-visible:outline-offset-0"
                >
                  <span className="relative block overflow-hidden" style={{ height: PLOT_H }}>
                    <span className="absolute inset-x-[18%] top-0 bottom-0 overflow-hidden rounded-t-[4px] sm:inset-x-[26%]">
                      <motion.span
                        key={weekKey}
                        className={cx(
                          'absolute inset-0 rounded-t-[4px] transition-colors duration-150',
                          isSel ? 'bg-ink' : 'bg-[#cdc3b5] group-hover:bg-[#b9ad9c]',
                        )}
                        initial={{ y: '100%' }}
                        animate={{ y: `${100 - (v / max) * 100}%` }}
                        transition={{ ...spring.standard, delay: staggerDelay(i, 0.03) }}
                      />
                    </span>
                    {isSel && v > 0 && (
                      <span
                        className="tnum absolute inset-x-0 text-center text-[11px] font-semibold whitespace-nowrap text-ink"
                        style={{ bottom: `calc(${(v / max) * 100}% + 4px)` }}
                      >
                        {money.fmtCompact(v)}
                      </span>
                    )}
                  </span>
                  <span className={cx('pt-2 text-center text-[11.5px]', d === today ? 'font-semibold text-ink' : 'text-muted')}>
                    {formatWeekdayShort(d)}
                    <span className="block text-[10.5px] font-normal text-muted">{fromISO(d).getDate()}</span>
                  </span>
                </button>
              );
            })}
          </div>

          {/* Tooltip (mouse / keyboard only) */}
          <AnimatePresence>
            {hover !== null && (
              <motion.div
                key="tip"
                role="tooltip"
                className="pointer-events-none absolute z-10 w-48 rounded-xl border border-line bg-card px-3 py-2 shadow-pop"
                style={{
                  left: `${((hover + 0.5) / 7) * 100}%`,
                  bottom: `calc(100% - ${PLOT_H}px + ${Math.min(1, totals[hover] / max) * PLOT_H}px + 10px)`,
                  x: hover === 0 ? '-20%' : hover === 6 ? '-80%' : '-50%',
                }}
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, transition: { duration: 0.08 } }}
                transition={{ duration: 0.12 }}
              >
                <p className="text-[11.5px] text-muted">
                  {formatWeekdayLong(dates[hover])}, {formatShort(dates[hover])}
                </p>
                <p className="tnum text-[15px] font-semibold">{money.fmt(totals[hover])}</p>
                <ul className="mt-1 space-y-0.5">
                  {entries
                    .filter((e) => e.date === dates[hover])
                    .map((e) => ({ e, v: money.toDisplay(e.amount, e.currency) }))
                    .sort((a, b) => b.v - a.v)
                    .slice(0, 3)
                    .map(({ e, v }) => (
                      <li key={e.id} className="flex justify-between gap-2 text-[11.5px] text-ink-soft">
                        <span className="truncate">{e.label}</span>
                        <span className="tnum shrink-0">{money.fmt(v)}</span>
                      </li>
                    ))}
                </ul>
                {totals[hover] > budget && <p className="mt-1 text-[11px] text-rose-700">Over daily budget</p>}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}
