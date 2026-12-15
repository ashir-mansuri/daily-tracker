import { useMemo } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { COMPLETION_CATEGORIES, DAY_TYPE_BY_ID, TONE } from '../../config';
import { formatLong, formatWeekdayLong, greetingFor, relativeDay, weekDates } from '../../lib/date';
import { cx } from '../../lib/format';
import { completionFor, dayTypeFor } from '../../lib/selectors';
import { spring } from '../../motion/tokens';
import { useStore } from '../../state/store';
import { ProgressBar, ProgressRing } from '../../components/motion/Progress';
import { RollingNumber } from '../../components/motion/RollingNumber';
import { DayMeter, WeekStrip } from '../../components/WeekStrip';
import type { ViewProps } from '../types';
import { ScheduleCard } from './ScheduleCard';
import { TrackersCard } from './TrackersCard';
import { HabitsCard, IntentionsCard, NotesCard, RemindersCard, RoutineSummaryCard } from './SideWidgets';
import { WorkoutCard } from './WorkoutCard';
import { trainingFor } from '../../lib/gym';
import { cycleHint } from '../../lib/period';
import { salahInUse } from '../../lib/prayer';
import { Droplet, Dumbbell } from 'lucide-react';
import { NutritionTodayCard } from './NutritionTodayCard';
import { SalahTodayCard } from './SalahTodayCard';

export function TodayView({ date, setDate, today, goTo }: ViewProps) {
  const { data } = useStore();
  const def = DAY_TYPE_BY_ID[dayTypeFor(data, date)];
  const session = data.workouts[date];
  const training = session ? (data.splits.find((s) => s.id === session.splitId) ?? null) : trainingFor(data, date).split;
  const c = completionFor(data, date);
  const hint = cycleHint(data, date);
  const week = useMemo(
    () => new Map(weekDates(date).map((d) => [d, completionFor(data, d).overall.pct])),
    [data, date],
  );

  const title =
    date === today ? greetingFor(new Date()) : date < today ? `${formatWeekdayLong(date)} recap` : `Planning ${formatWeekdayLong(date)}`;

  return (
    <div className="space-y-5">
      {/* ---------- Command center header ---------- */}
      <section className="rounded-3xl border border-line bg-card p-5 shadow-card sm:p-6" aria-label="Day overview">
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
          <div>
            <p className="text-[13px] text-muted">
              {formatLong(date)}
              {date !== today && <span> · {relativeDay(date, today)}</span>}
            </p>
            <h1 className="mt-1 text-[30px] leading-tight font-semibold tracking-[-0.025em] text-balance sm:text-[34px]">
              {title}
            </h1>
            <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1.5">
              <span className={cx('relative inline-flex overflow-hidden rounded-full', TONE[def.tone].pill)}>
                <AnimatePresence mode="popLayout" initial={false}>
                  <motion.span
                    key={def.id}
                    className="flex items-center gap-1.5 px-2.5 py-0.5 text-[12.5px] font-medium"
                    initial={{ y: 14, opacity: 0 }}
                    animate={{ y: 0, opacity: 1 }}
                    exit={{ y: -14, opacity: 0 }}
                    transition={spring.snappy}
                  >
                    <span className={cx('size-1.5 rounded-full', TONE[def.tone].dot)} aria-hidden />
                    {def.label}
                  </motion.span>
                </AnimatePresence>
              </span>
              <span className={cx('relative inline-flex overflow-hidden rounded-full', training ? TONE[training.tone].pill : TONE.stone.pill)}>
                <AnimatePresence mode="popLayout" initial={false}>
                  <motion.span
                    key={training?.id ?? 'rest'}
                    className="flex items-center gap-1.5 px-2.5 py-0.5 text-[12.5px] font-medium"
                    initial={{ y: 14, opacity: 0 }}
                    animate={{ y: 0, opacity: 1 }}
                    exit={{ y: -14, opacity: 0 }}
                    transition={spring.snappy}
                  >
                    <Dumbbell className="size-3" aria-hidden />
                    {training ? training.name : 'Rest day'}
                    {session?.completed && ' · done'}
                  </motion.span>
                </AnimatePresence>
              </span>
              <span className="text-sm text-muted">{def.description}</span>
            </div>
            <AnimatePresence initial={false}>
              {hint && (
                <motion.p
                  key="cycle-hint"
                  className="mt-2.5 flex items-start gap-2 rounded-xl bg-rose-50 px-3 py-2 text-[13px] text-rose-700"
                  initial={{ opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  transition={spring.snappy}
                >
                  <Droplet className="mt-0.5 size-3.5 shrink-0" aria-hidden />
                  {hint.today}
                </motion.p>
              )}
            </AnimatePresence>
            <div className="mt-5">
              <WeekStrip
                date={date}
                today={today}
                onSelect={setDate}
                meta={(d) => <DayMeter value={week.get(d) ?? 0} selected={d === date} isToday={d === today} />}
              />
            </div>
          </div>

          <div className="rounded-2xl bg-subtle/60 p-4">
            <div className="flex items-center gap-4">
              <div className="relative grid shrink-0 place-items-center">
                <ProgressRing value={c.overall.pct} />
                <span className="stat-num absolute text-[22px] font-semibold tracking-[-0.02em]">
                  <RollingNumber value={c.overall.pct} />
                  <span className="text-sm">%</span>
                </span>
              </div>
              <div>
                <p className="text-[15px] font-semibold">Day completion</p>
                <p className="tnum text-[13px] text-muted">
                  {c.overall.done} of {c.overall.total} items done
                </p>
              </div>
            </div>
            <ul className="mt-4 grid grid-cols-2 gap-2">
              {COMPLETION_CATEGORIES.map((cat) => {
                const r = c[cat.id];
                return (
                  <li key={cat.id} className="rounded-xl border border-line bg-field px-3 py-2">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="flex items-center gap-1.5 truncate font-medium text-ink-soft">
                        <span className={cx('size-1.5 shrink-0 rounded-full', TONE[cat.tone].dot)} aria-hidden />
                        {cat.label}
                      </span>
                      <span className="tnum text-muted">
                        {r.done}/{r.total}
                      </span>
                    </div>
                    <ProgressBar value={r.pct} label={`${cat.label} ${r.pct}%`} className="mt-1.5" height="h-1" fillClassName={TONE[cat.tone].dot} />
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      </section>

      {/* ---------- Body ---------- */}
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="space-y-5">
          <ScheduleCard date={date} today={today} />
          <TrackersCard date={date} />
        </div>
        <aside className="space-y-5" aria-label="Side widgets">
          <WorkoutCard date={date} goTo={goTo} />
          <NutritionTodayCard date={date} goTo={goTo} />
          {salahInUse(data, today) && <SalahTodayCard date={date} today={today} goTo={goTo} />}
          <RemindersCard today={today} goTo={goTo} />
          <HabitsCard date={date} />
          <RoutineSummaryCard date={date} goTo={goTo} />
          <IntentionsCard date={date} />
          <NotesCard date={date} />
        </aside>
      </div>
    </div>
  );
}
