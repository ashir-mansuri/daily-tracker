import type { ReactNode } from 'react';
import { AnimatePresence, LayoutGroup, motion } from 'motion/react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { PRAYER_LABEL } from '../../data/wellness';
import { bmi, bmiCategory, hydration } from '../../lib/body';
import { addDays, formatLong, formatTime, relativeDay } from '../../lib/date';
import { cx } from '../../lib/format';
import { cycleInfo, PHASES } from '../../lib/period';
import { nextPrayer, prayerTimesFor, salahCount, salahStreak, toHHMM } from '../../lib/prayer';
import { useNow } from '../../lib/useNow';
import { spring } from '../../motion/tokens';
import { useStore } from '../../state/store';
import { RollingNumber } from '../../components/motion/RollingNumber';
import { IconButton } from '../../components/ui/primitives';
import type { ViewProps } from '../types';
import { BodyProfileCard } from './BodyProfileCard';
import { CycleCard } from './CycleCard';
import { NotificationsCard } from './NotificationsCard';
import { SalahCard } from './SalahCard';

const ONE_DECIMAL = { maximumFractionDigits: 1, minimumFractionDigits: 1 } as const;
const LITRES = { maximumFractionDigits: 2, minimumFractionDigits: 1 } as const;

/**
 * Body & Salah. Choosing Female in the body profile reveals the cycle card:
 * it fades and lifts into place while the cards below glide to their new
 * positions (layout="position", so text never stretches), and the canvas fades
 * to the floral theme. Choosing Male reverses it. Reduced motion keeps the
 * fades and drops the movement.
 */
export function WellnessView({ date, setDate, today }: ViewProps) {
  const { data } = useStore();
  const female = data.bodyProfile.sex === 'female';
  const now = useNow();
  const times = prayerTimesFor(data.salahSettings, date);
  const next = date === today ? nextPrayer(times, now) : null;
  const { done } = salahCount(data.salahByDate[date]);
  const bmiValue = bmi(data.bodyProfile);
  const water = hydration(data.bodyProfile);
  const cycle = female ? cycleInfo(data.cycleData, date) : null;

  return (
    <div className="space-y-5">
      <section className="rounded-3xl border border-line bg-card p-5 shadow-card sm:p-6" aria-label="Wellness overview">
        <div className="flex items-center gap-1">
          <IconButton icon={ChevronLeft} label="Previous day" size="sm" subtle onClick={() => setDate(addDays(date, -1))} />
          <p className="text-[13px] text-muted">
            {formatLong(date)} · {relativeDay(date, today)}
          </p>
          <IconButton icon={ChevronRight} label="Next day" size="sm" subtle onClick={() => setDate(addDays(date, 1))} />
        </div>
        <h1 className="mt-1 text-[28px] leading-tight font-semibold tracking-[-0.02em]">Wellness</h1>
        <p className="mt-1 text-sm text-muted">Body profile, Salah{female ? ', your cycle' : ''} and reminders, all saved on this device.</p>

        <LayoutGroup id="wellness-tiles">
          <div className="mt-4 grid grid-cols-2 gap-2 lg:grid-cols-4">
            <Tile label="Salah today">
              <RollingNumber value={done} />
              <span className="text-sm font-normal text-muted"> / 5</span>
              <Foot>{salahStreak(data, date)} day streak</Foot>
            </Tile>
            <Tile label={next ? 'Next prayer' : 'Prayer times'}>
              {next ? (
                <>
                  {PRAYER_LABEL[next.id]}
                  <Foot>{formatTime(toHHMM(next.at))}</Foot>
                </>
              ) : (
                <>
                  {times.source === 'auto' ? 'Calculated' : 'Manual'}
                  <Foot>{times.source === 'auto' ? data.salahSettings.location?.name : 'Set in Salah'}</Foot>
                </>
              )}
            </Tile>
            <Tile label="BMI">
              {bmiValue !== null ? (
                <>
                  <RollingNumber value={bmiValue} format={ONE_DECIMAL} />
                  <Foot>{bmiCategory(bmiValue).label}</Foot>
                </>
              ) : (
                <span className="text-[15px] font-normal text-muted">Add height & weight</span>
              )}
            </Tile>
            <AnimatePresence mode="popLayout" initial={false}>
              {cycle ? (
                <motion.div key="cycle" layout initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.96 }} transition={spring.standard}>
                  <Tile label="Cycle" tint>
                    Day <RollingNumber value={cycle.cycleDay} />
                    <Foot>{PHASES[cycle.phase].label}</Foot>
                  </Tile>
                </motion.div>
              ) : (
                <motion.div key="water" layout initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.96 }} transition={spring.standard}>
                  <Tile label="Hydration">
                    {water ? (
                      <>
                        <RollingNumber value={water.ml / 1000} format={LITRES} /> <span className="text-sm font-normal text-muted">L</span>
                        <Foot>≈ {water.glasses} glasses</Foot>
                      </>
                    ) : (
                      <span className="text-[15px] font-normal text-muted">Add weight</span>
                    )}
                  </Tile>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </LayoutGroup>
      </section>

      <LayoutGroup id="wellness-cards">
        <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_400px]">
          <div className="min-w-0 space-y-5">
            <motion.div layout="position" transition={spring.standard}>
              <SalahCard date={date} today={today} setDate={setDate} />
            </motion.div>
            <motion.div layout="position" transition={spring.standard}>
              <BodyProfileCard />
            </motion.div>
          </div>
          <div className="relative min-w-0 space-y-5">
            <AnimatePresence initial={false} mode="popLayout">
              {female && (
                <motion.div
                  key="cycle"
                  layout="position"
                  initial={{ opacity: 0, y: 16, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.98, transition: { duration: 0.16 } }}
                  transition={spring.standard}
                >
                  <CycleCard date={date} today={today} setDate={setDate} />
                </motion.div>
              )}
            </AnimatePresence>
            <motion.div layout="position" transition={spring.standard}>
              <NotificationsCard today={today} />
            </motion.div>
          </div>
        </div>
      </LayoutGroup>
    </div>
  );
}

function Tile({ label, children, tint = false }: { label: string; children: ReactNode; tint?: boolean }) {
  return (
    <div className={cx('h-full rounded-2xl border px-4 py-3', tint ? 'border-rose-500/25 bg-rose-50' : 'border-line bg-subtle/50')}>
      <p className={cx('text-xs font-medium', tint ? 'text-rose-700' : 'text-muted')}>{label}</p>
      <div className="mt-0.5 text-[22px] leading-tight font-semibold tracking-[-0.02em]">{children}</div>
    </div>
  );
}

const Foot = ({ children }: { children: ReactNode }) => <p className="mt-0.5 truncate text-xs font-normal tracking-normal text-muted">{children}</p>;
