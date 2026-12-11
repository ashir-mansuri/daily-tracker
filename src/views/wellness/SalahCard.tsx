import { useMemo } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Clock3, Flame, MapPin, Moon, Settings2 } from 'lucide-react';
import { EXTRA_PRAYERS, PRAYERS } from '../../data/wellness';
import { addDays, formatTime, formatWeekdayShort, relativeDay } from '../../lib/date';
import { cx, pct } from '../../lib/format';
import { nextPrayer, prayerTimesFor, salahCount, salahStreak, toHHMM } from '../../lib/prayer';
import { untilLabel, useNow } from '../../lib/useNow';
import { spring } from '../../motion/tokens';
import { useStore } from '../../state/store';
import type { ISODate, PrayerId, PrayerStatus } from '../../types';
import { CheckButton } from '../../components/motion/Check';
import { useDialog } from '../../components/motion/Dialog';
import { ProgressRing } from '../../components/motion/Progress';
import { RollingNumber } from '../../components/motion/RollingNumber';
import { Segmented } from '../../components/motion/Segmented';
import { Button, Card, Pill } from '../../components/ui/primitives';
import { PrayerSettingsDialog } from './PrayerSettingsDialog';

type Choice = 'none' | PrayerStatus;

/**
 * Daily Salah: five rows with a three-way status (Not yet / On time / Late),
 * optional Sunnah, Tahajjud and Witr, a completion ring and a 7-day strip.
 * Status changes glide (shared pill) and the row's mark pops; under reduced
 * motion both become instant colour changes.
 */
export function SalahCard({ date, today, setDate }: { date: ISODate; today: ISODate; setDate: (d: ISODate) => void }) {
  const { data, actions } = useStore();
  const settings = data.salahSettings;
  const log = data.salahByDate[date];
  const times = prayerTimesFor(settings, date);
  const now = useNow();
  const next = date === today ? nextPrayer(times, now) : null;
  const { done, late } = salahCount(log);
  const streak = salahStreak(data, date);
  const dialog = useDialog();

  const week = useMemo(
    () => Array.from({ length: 7 }, (_, i) => addDays(date, i - 6)).map((d) => ({ date: d, log: data.salahByDate[d] })),
    [data.salahByDate, date],
  );
  const weekDone = week.reduce((n, d) => n + salahCount(d.log).done, 0);

  const sourceLabel =
    times.source === 'auto'
      ? `${settings.location?.name} · calculated on this device`
      : times.fallback === 'polar'
        ? 'Manual times: the sun doesn’t set normally here today'
        : times.fallback === 'no-location'
          ? 'Manual times · choose a city to calculate'
          : 'Manual times';

  return (
    <Card
      title="Prayers"
      icon={Moon}
      subtitle={relativeDay(date, today)}
      action={
        <Button size="sm" variant="ghost" icon={Settings2} onClick={(e) => dialog.open(e)} aria-haspopup="dialog">
          <span className="max-sm:hidden">Prayer times</span>
          <span className="sm:hidden">Times</span>
        </Button>
      }
    >
      <div className="flex flex-wrap items-center gap-4 rounded-2xl bg-subtle/60 p-3">
        <div className="relative grid shrink-0 place-items-center">
          <ProgressRing value={pct(done, 5)} size={72} stroke={7} />
          <span className="absolute text-[17px] font-semibold">
            <RollingNumber value={done} />
            <span className="text-xs font-normal text-muted">/5</span>
          </span>
        </div>
        <div className="min-w-[160px] flex-1">
          <p className="text-[15px] font-semibold">
            {done === 5 ? 'All five prayed' : done === 0 ? 'No prayers logged yet' : `${done} of 5 prayed`}
            {late > 0 && <span className="font-normal text-muted"> · {late} late</span>}
          </p>
          <AnimatePresence mode="popLayout" initial={false}>
            {next ? (
              <motion.p
                key={next.id}
                className="text-[13px] text-ink-soft"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={spring.snappy}
              >
                Next: <span className="font-medium">{PRAYERS.find((p) => p.id === next.id)?.label}</span> at{' '}
                <span className="tnum">{formatTime(toHHMM(next.at))}</span> · {untilLabel(next.at, now)}
              </motion.p>
            ) : (
              <motion.p key="none" className="text-[13px] text-muted" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                {date === today ? 'Isha has begun. Witr closes the night.' : relativeDay(date, today)}
              </motion.p>
            )}
          </AnimatePresence>
          <p className="mt-1 flex items-center gap-1 text-xs text-muted">
            <MapPin className="size-3 shrink-0" aria-hidden />
            <span className="truncate">{sourceLabel}</span>
          </p>
        </div>
        <div className="flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-[13px] font-medium shadow-card">
          <Flame className={cx('size-3.5', streak > 0 ? 'text-sand-500' : 'text-muted')} aria-hidden />
          <RollingNumber value={streak} />
          <span className="font-normal text-muted">day streak</span>
        </div>
      </div>

      <ul className="mt-2 divide-y divide-line" aria-label="Prayers">
        {PRAYERS.map((p) => (
          <PrayerRow
            key={p.id}
            id={p.id}
            label={p.label}
            arabic={p.arabic}
            time={times.hhmm[p.id]}
            isNext={next?.id === p.id}
            status={log?.prayers[p.id]}
            onChange={(s) => actions.setPrayerStatus(date, p.id, s === 'none' ? null : s)}
          />
        ))}
      </ul>

      <div className="mt-3">
        <p className="mb-2 text-[13px] font-medium text-ink-soft">
          Optional <span className="font-normal text-muted">· voluntary prayers</span>
        </p>
        <div className="grid gap-2 sm:grid-cols-3">
          {EXTRA_PRAYERS.map((x) => {
            const on = Boolean(log?.extras.includes(x.id));
            const hint = x.id === 'tahajjud' && times.lastThird ? `Last third from ${formatTime(toHHMM(times.lastThird))}` : x.hint;
            return (
              <CheckButton
                key={x.id}
                checked={on}
                onToggle={() => actions.toggleExtraPrayer(date, x.id)}
                className={cx('rounded-xl border px-3 py-2', on ? 'border-sage-500/40 bg-sage-50' : 'border-line hover:bg-subtle/60')}
              >
                <span className="min-w-0">
                  <span className="block text-[14px] font-medium">{x.label}</span>
                  <span className="block truncate text-xs text-muted">{hint}</span>
                </span>
              </CheckButton>
            );
          })}
        </div>
      </div>

      <div className="mt-4 border-t border-line pt-3">
        <div className="mb-2 flex items-baseline justify-between gap-2">
          <p className="text-[13px] font-medium text-ink-soft">Last 7 days</p>
          <p className="tnum text-xs text-muted">
            <RollingNumber value={pct(weekDone, 35)} />% consistency
          </p>
        </div>
        <ol className="grid grid-cols-7 gap-1.5">
          {week.map((d) => {
            const selected = d.date === date;
            return (
              <li key={d.date}>
                <button
                  type="button"
                  onClick={() => setDate(d.date)}
                  aria-pressed={selected}
                  aria-label={`${formatWeekdayShort(d.date)} ${d.date}: ${salahCount(d.log).done} of 5`}
                  className={cx(
                    'press relative z-0 flex w-full flex-col items-center gap-1 rounded-xl py-1.5',
                    selected ? 'text-ink' : 'text-muted hover:bg-subtle/60',
                  )}
                >
                  {selected && (
                    <motion.span layoutId="salah-week-day" className="absolute inset-0 -z-10 rounded-xl bg-subtle" transition={spring.snappy} />
                  )}
                  <span className="text-[11px] font-medium">{formatWeekdayShort(d.date).slice(0, 2)}</span>
                  <span className="flex flex-col gap-[3px]" aria-hidden>
                    {PRAYERS.map((p) => {
                      const s = d.log?.prayers[p.id];
                      return (
                        <span
                          key={p.id}
                          className={cx(
                            'size-[7px] rounded-full transition-colors duration-200',
                            s === 'on-time' ? 'bg-sage-500' : s === 'late' ? 'bg-sand-500' : 'bg-line-strong/60',
                          )}
                        />
                      );
                    })}
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
        <p className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[11.5px] text-muted">
          <Legend className="bg-sage-500">On time</Legend>
          <Legend className="bg-sand-500">Late / Qada</Legend>
          <Legend className="bg-line-strong/60">Not yet</Legend>
        </p>
      </div>

      <PrayerSettingsDialog dialog={dialog} date={date} />
    </Card>
  );
}

function Legend({ className, children }: { className: string; children: string }) {
  return (
    <span className="flex items-center gap-1.5">
      <span className={cx('size-2 rounded-full', className)} aria-hidden />
      {children}
    </span>
  );
}

function PrayerRow({
  id,
  label,
  arabic,
  time,
  isNext,
  status,
  onChange,
}: {
  id: PrayerId;
  label: string;
  arabic: string;
  time: string;
  isNext: boolean;
  status: PrayerStatus | undefined;
  onChange: (s: Choice) => void;
}) {
  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-2 py-2.5" data-prayer={id}>
      <StatusMark status={status} />
      <div className="min-w-[110px] flex-1">
        <p className="flex items-baseline gap-2 text-[15px] font-medium">
          {label}
          <span lang="ar" dir="rtl" className="text-[13px] font-normal text-muted">
            {arabic}
          </span>
        </p>
        <p className="flex items-center gap-1.5 text-xs text-muted">
          <span className="tnum">{formatTime(time)}</span>
          {isNext && (
            <Pill tone="sky" className="px-1.5 py-0 text-[10.5px] leading-4">
              Next
            </Pill>
          )}
        </p>
      </div>
      <div className="w-full sm:w-auto">
        <Segmented<Choice>
          ariaLabel={`${label} status`}
          size="xs"
          fill
          value={status ?? 'none'}
          onChange={onChange}
          options={[
            { value: 'none', label: 'Not yet' },
            { value: 'on-time', label: 'On time', indicatorClassName: 'bg-sage-50', activeTextClassName: 'text-sage-700' },
            { value: 'late', label: 'Late / Qada', indicatorClassName: 'bg-sand-50', activeTextClassName: 'text-sand-700' },
          ]}
        />
      </div>
    </li>
  );
}

/** Row mark: empty ring → sage check (on time) or sand clock (late), popping on change. */
function StatusMark({ status }: { status: PrayerStatus | undefined }) {
  return (
    <motion.span
      aria-hidden
      className="relative grid size-7 shrink-0 place-items-center rounded-full border-[1.5px]"
      initial={false}
      animate={{
        backgroundColor: status === 'on-time' ? '#6f8a65' : status === 'late' ? '#c49a5a' : 'rgba(255,255,255,1)',
        borderColor: status === 'on-time' ? '#6f8a65' : status === 'late' ? '#c49a5a' : '#d9d1c5',
        scale: status ? [0.8, 1] : 1,
      }}
      transition={{ backgroundColor: { duration: 0.12 }, borderColor: { duration: 0.12 }, scale: spring.playful }}
    >
      <AnimatePresence mode="popLayout" initial={false}>
        {status === 'on-time' && (
          <motion.svg key="check" viewBox="0 0 24 24" className="size-4" fill="none" exit={{ opacity: 0, transition: { duration: 0.08 } }}>
            <motion.path
              d="M5 12.5 9.5 17 19 7.5"
              stroke="#fff"
              strokeWidth={3}
              strokeLinecap="round"
              strokeLinejoin="round"
              initial={{ pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ ...spring.snappy, delay: 0.04 }}
            />
          </motion.svg>
        )}
        {status === 'late' && (
          <motion.span
            key="late"
            initial={{ opacity: 0, rotate: -60 }}
            animate={{ opacity: 1, rotate: 0 }}
            exit={{ opacity: 0, transition: { duration: 0.08 } }}
            transition={spring.snappy}
          >
            <Clock3 className="size-4 text-white" strokeWidth={2.5} />
          </motion.span>
        )}
      </AnimatePresence>
    </motion.span>
  );
}
