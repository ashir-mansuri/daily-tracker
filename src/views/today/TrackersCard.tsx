import { useRef, type ReactNode } from 'react';
import { motion } from 'motion/react';
import { BookOpen, Gauge, GlassWater, Minus, Pill as PillIcon, Plus, Smile, Zap } from 'lucide-react';
import { MOODS, TONE } from '../../config';
import { cx } from '../../lib/format';
import { getDay } from '../../lib/selectors';
import { spring } from '../../motion/tokens';
import { useStore } from '../../state/store';
import type { ISODate, MoodId } from '../../types';
import { CheckMark } from '../../components/motion/Check';
import { ProgressBar } from '../../components/motion/Progress';
import { RollingNumber } from '../../components/motion/RollingNumber';
import { Segmented } from '../../components/motion/Segmented';
import { Button, Card, IconButton } from '../../components/ui/primitives';

function Label({ icon: Icon, children, aside }: { icon: typeof Zap; children: string; aside?: ReactNode }) {
  return (
    <div className="mb-2.5 flex items-center justify-between gap-2">
      <h3 className="flex items-center gap-1.5 text-[13px] font-medium text-ink-soft">
        <Icon className="size-3.5 text-muted" strokeWidth={2} aria-hidden />
        {children}
      </h3>
      {aside}
    </div>
  );
}

/** Previous committed value, for staggering only the glasses that changed. */
function usePrevious<T>(value: T): T {
  const ref = useRef({ value, prev: value });
  if (ref.current.value !== value) {
    ref.current = { value, prev: ref.current.value };
  }
  return ref.current.prev;
}

export function TrackersCard({ date }: { date: ISODate }) {
  const { data, actions } = useStore();
  const day = getDay(data, date);
  const { waterGoal, readingGoal } = data.prefs;
  const prevWater = usePrevious(day.water);
  const glasses = Math.max(waterGoal, day.water);

  return (
    <Card title="Trackers" icon={Gauge}>
      <div className="grid gap-x-8 gap-y-6 md:grid-cols-2">
        {/* Supplements */}
        <div>
          <Label
            icon={PillIcon}
            aside={
              <span className="tnum text-xs text-muted">
                {day.supplementsTaken.filter((id) => data.templates.supplements.some((s) => s.id === id)).length}/
                {data.templates.supplements.length}
              </span>
            }
          >
            Supplements
          </Label>
          <div className="grid grid-cols-2 gap-2">
            {data.templates.supplements.map((s) => {
              const taken = day.supplementsTaken.includes(s.id);
              return (
                <button
                  key={s.id}
                  type="button"
                  role="checkbox"
                  aria-checked={taken}
                  onClick={() => actions.toggleSupplement(date, s.id)}
                  className={cx(
                    'press flex items-start gap-2.5 rounded-xl border px-3 py-2.5 text-left',
                    taken ? 'border-ink/15 bg-subtle' : 'border-line bg-field hover:border-line-strong',
                  )}
                >
                  <span className="pt-0.5">
                    <CheckMark checked={taken} size={18} />
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-[13.5px] font-medium">{s.name}</span>
                    <span className="block truncate text-[11.5px] text-muted">{s.detail}</span>
                  </span>
                </button>
              );
            })}
            {data.templates.supplements.length === 0 && <p className="col-span-2 text-sm text-muted">No supplements set up.</p>}
          </div>
        </div>

        {/* Water */}
        <div>
          <Label icon={GlassWater} aside={<span className="text-xs text-muted">Goal {waterGoal}</span>}>
            Water
          </Label>
          <div className="flex items-end justify-between gap-3">
            <p className="stat-num text-[26px] leading-none font-semibold tracking-[-0.02em]">
              <RollingNumber value={day.water} />
              <span className="ml-1.5 text-sm font-normal tracking-normal text-muted">glasses</span>
            </p>
            <div className="flex gap-1.5">
              <IconButton icon={Minus} label="One glass less" onClick={() => actions.setWater(date, day.water - 1)} disabled={day.water === 0} />
              <IconButton icon={Plus} label="One more glass" onClick={() => actions.setWater(date, day.water + 1)} />
            </div>
          </div>
          <div className="mt-3 flex gap-1.5" role="group" aria-label="Glasses of water">
            {Array.from({ length: glasses }, (_, i) => {
              const filled = i < day.water;
              // Stagger only across the glasses that changed (fill upward, empty downward),
              // so a single tap responds instantly and a jump reads as a wave.
              const steps =
                day.water > prevWater && i >= prevWater && i < day.water
                  ? i - prevWater
                  : day.water < prevWater && i >= day.water && i < prevWater
                    ? prevWater - 1 - i
                    : 0;
              const delay = Math.min(steps, 6) * 0.03;
              return (
                <button
                  key={i}
                  type="button"
                  aria-label={`Set water to ${i + 1 === day.water ? i : i + 1} glasses`}
                  onClick={() => actions.setWater(date, i + 1 === day.water ? i : i + 1)}
                  className={cx(
                    'press relative h-10 flex-1 overflow-hidden rounded-lg border',
                    i >= waterGoal ? 'border-sky-500/40' : 'border-line',
                    'bg-field',
                  )}
                >
                  <motion.span
                    aria-hidden
                    className="absolute inset-0 bg-sky-500/75"
                    initial={false}
                    animate={{ y: filled ? '0%' : '101%' }}
                    transition={{ ...spring.standard, delay }}
                  />
                </button>
              );
            })}
          </div>
        </div>

        {/* Reading */}
        <div>
          <Label icon={BookOpen} aside={<span className="text-xs text-muted">Goal {readingGoal} min</span>}>
            Reading
          </Label>
          <div className="flex items-end justify-between gap-3">
            <p className="stat-num text-[26px] leading-none font-semibold tracking-[-0.02em]">
              <RollingNumber value={day.readingMin} />
              <span className="ml-1.5 text-sm font-normal tracking-normal text-muted">min</span>
            </p>
            <div className="flex gap-1.5">
              <Button size="sm" onClick={() => actions.setReading(date, day.readingMin - 10)} disabled={day.readingMin === 0}>
                −10
              </Button>
              <Button size="sm" onClick={() => actions.setReading(date, day.readingMin + 10)}>
                +10
              </Button>
              <Button size="sm" onClick={() => actions.setReading(date, day.readingMin + 30)}>
                +30
              </Button>
            </div>
          </div>
          <ProgressBar
            value={(day.readingMin / readingGoal) * 100}
            label={`Reading ${day.readingMin} of ${readingGoal} minutes`}
            className="mt-3.5"
            height="h-2"
            fillClassName={day.readingMin >= readingGoal ? 'bg-sage-500' : 'bg-ink'}
          />
        </div>

        {/* Mood + energy */}
        <div className="space-y-5">
          <div>
            <Label icon={Smile}>Mood</Label>
            <Segmented<MoodId>
              ariaLabel="Mood"
              size="sm"
              fill
              value={day.mood}
              onChange={(m) => actions.setMood(date, m === day.mood ? undefined : m)}
              options={MOODS.map((m) => ({
                value: m.id,
                label: m.label,
                indicatorClassName: cx(TONE[m.tone].soft, 'shadow-none ring-1 ring-ink/5'),
                activeTextClassName: TONE[m.tone].pill.split(' ').find((c) => c.startsWith('text-')),
              }))}
              className="max-sm:[&_button]:px-1.5"
            />
          </div>
          <div>
            <Label icon={Zap} aside={<span className="text-xs text-muted">1 drained · 5 energized</span>}>
              Energy
            </Label>
            <Segmented<number>
              ariaLabel="Energy level from 1 to 5"
              size="sm"
              fill
              value={day.energy}
              onChange={(v) => actions.setEnergy(date, v === day.energy ? undefined : v)}
              options={[1, 2, 3, 4, 5].map((n) => ({
                value: n,
                ariaLabel: `Energy ${n} of 5`,
                label: (
                  <span className="flex items-center gap-1.5">
                    <span className="flex h-3 items-end gap-[2px]" aria-hidden>
                      {[1, 2, 3, 4, 5].map((b) => (
                        <span
                          key={b}
                          className={cx('w-[3px] rounded-full', b <= n ? 'bg-current' : 'bg-current opacity-20')}
                          style={{ height: `${b * 20}%` }}
                        />
                      ))}
                    </span>
                    <span className="tnum">{n}</span>
                  </span>
                ),
              }))}
            />
          </div>
        </div>
      </div>
    </Card>
  );
}
