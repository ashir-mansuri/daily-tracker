import type { ReactNode } from 'react';
import { AnimatePresence, LayoutGroup, motion } from 'motion/react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { CALC_METHODS } from '../../data/wellness';
import { bmi, bmiCategory, dailyTargets } from '../../lib/body';
import { addDays, formatLong, relativeDay } from '../../lib/date';
import { cx } from '../../lib/format';
import { cycleInfo, PHASES } from '../../lib/period';
import { totals } from '../../lib/nutrition';
import { prayerTimesFor } from '../../lib/prayer';
import { spring } from '../../motion/tokens';
import { useStore } from '../../state/store';
import type { ISODate } from '../../types';
import { RollingNumber } from '../../components/motion/RollingNumber';
import { IconButton } from '../../components/ui/primitives';
import type { ViewProps } from '../types';
import { BodyProfileCard } from './BodyProfileCard';
import { CycleCard } from './CycleCard';
import { HealthCard } from './HealthCard';
import { NutritionCard } from './NutritionCard';
import { NotificationsCard } from './NotificationsCard';
import { SalahCard } from './SalahCard';

const ONE_DECIMAL = { maximumFractionDigits: 1, minimumFractionDigits: 1 } as const;

/* ---------- Salah ---------- */

/** Salah: the daily tracker with its prayer-time settings, and prayer reminders beside it. */
export function SalahView({ date, setDate, today }: ViewProps) {
  const { data } = useStore();
  const s = data.salahSettings;
  const times = prayerTimesFor(s, date);
  const method = CALC_METHODS.find((m) => m.id === s.method)?.label;

  return (
    <div className="space-y-5">
      <PageHeader date={date} setDate={setDate} today={today} title="Salah">
        {times.source === 'auto'
          ? `Prayer times for ${s.location?.name}, ${method}${s.asr === 'hanafi' ? ', Hanafi Asr' : ''}.`
          : 'Using your manual prayer times. Choose a city under Prayer times to calculate them.'}
      </PageHeader>
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_400px]">
        <div className="min-w-0">
          <SalahCard date={date} today={today} setDate={setDate} />
        </div>
        <div className="min-w-0">
          <NotificationsCard today={today} scope="salah" />
        </div>
      </div>
    </div>
  );
}

/* ---------- Body ---------- */

/**
 * Body: profile and targets; with a Female profile, the cycle tracker. Choosing
 * Female lifts the cycle card into place while the cards below glide to their
 * new positions (layout="position", so text never stretches), and the canvas
 * fades to the floral theme. Reduced motion keeps the fades, drops the movement.
 */
export function BodyView({ date, setDate, today }: ViewProps) {
  const { data } = useStore();
  const p = data.bodyProfile;
  const female = p.sex === 'female';
  const bmiValue = bmi(p);
  const targets = dailyTargets(p);
  const eaten = totals(data.nutritionEntries[date]);
  const water = data.byDate[date]?.water ?? 0;
  const cycle = female ? cycleInfo(data.cycleData, date) : null;

  return (
    <div className="space-y-5">
      <PageHeader date={date} setDate={setDate} today={today} title="Body">
        Food, health factors, your profile and targets{female ? ', and your cycle' : ''}, all saved on this device.
      </PageHeader>

      <LayoutGroup id="body-tiles">
        <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
          <Tile label="Calories">
            <RollingNumber value={eaten.kcal} />
            <span className="text-sm font-normal text-muted">{targets.kcal ? ` / ${targets.kcal.toLocaleString('en-IN')}` : ''} kcal</span>
            <Foot>
              {targets.kcal === null ? 'Add your profile for a target' : eaten.kcal <= targets.kcal ? `${(targets.kcal - eaten.kcal).toLocaleString('en-IN')} left` : `${(eaten.kcal - targets.kcal).toLocaleString('en-IN')} over`}
            </Foot>
          </Tile>
          <Tile label="Protein">
            <RollingNumber value={eaten.protein} />
            <span className="text-sm font-normal text-muted">{targets.protein ? ` / ${targets.protein}` : ''} g</span>
            <Foot>{targets.protein === null ? 'Add your weight for a target' : eaten.protein <= targets.protein ? `${targets.protein - eaten.protein} g to go` : 'Target reached'}</Foot>
          </Tile>
          <Tile label="Hydration">
            <RollingNumber value={water} />
            <span className="text-sm font-normal text-muted"> / {data.prefs.waterGoal} glasses</span>
            <Foot>{targets.waterMl ? `Target ${(targets.waterMl / 1000).toFixed(1)} L` : 'Add your weight for a target'}</Foot>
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
              <motion.div key="bmi" layout initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.96 }} transition={spring.standard}>
                <Tile label="BMI">
                  {bmiValue !== null ? (
                    <>
                      <RollingNumber value={bmiValue} format={ONE_DECIMAL} />
                      <Foot>{bmiCategory(bmiValue).label}</Foot>
                    </>
                  ) : (
                    <Missing>Add height & weight</Missing>
                  )}
                </Tile>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </LayoutGroup>

      <LayoutGroup id="body-cards">
        <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_400px]">
          <div className="min-w-0 space-y-5">
            <NutritionCard date={date} today={today} />
            <HealthCard date={date} today={today} />
            <BodyProfileCard />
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
              <NotificationsCard today={today} scope="body" />
            </motion.div>
          </div>
        </div>
      </LayoutGroup>
    </div>
  );
}

/* ---------- Shared ---------- */

function PageHeader({
  date,
  setDate,
  today,
  title,
  children,
}: {
  date: ISODate;
  setDate: (d: ISODate) => void;
  today: ISODate;
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="rounded-3xl border border-line bg-card p-5 shadow-card sm:p-6" aria-label={`${title} overview`}>
      <div className="flex items-center gap-1">
        <IconButton icon={ChevronLeft} label="Previous day" size="sm" subtle onClick={() => setDate(addDays(date, -1))} />
        <p className="text-[13px] text-muted">
          {formatLong(date)} · {relativeDay(date, today)}
        </p>
        <IconButton icon={ChevronRight} label="Next day" size="sm" subtle onClick={() => setDate(addDays(date, 1))} />
      </div>
      <h1 className="mt-1 text-[28px] leading-tight font-semibold tracking-[-0.02em]">{title}</h1>
      <p className="mt-1 text-sm text-muted">{children}</p>
    </section>
  );
}

function Tile({ label, children, tint = false }: { label: string; children: ReactNode; tint?: boolean }) {
  return (
    <div className={cx('h-full rounded-2xl border px-4 py-3 shadow-card', tint ? 'border-rose-500/25 bg-rose-50' : 'border-line bg-card')}>
      <p className={cx('text-xs font-medium', tint ? 'text-rose-700' : 'text-muted')}>{label}</p>
      <div className="stat-num mt-0.5 text-[22px] leading-tight font-semibold tracking-[-0.02em]">{children}</div>
    </div>
  );
}

const Foot = ({ children }: { children: ReactNode }) => <p className="mt-0.5 truncate text-xs font-normal tracking-normal text-muted">{children}</p>;
const Missing = ({ children }: { children: ReactNode }) => <span className="block text-[14px] leading-snug font-normal tracking-normal text-muted">{children}</span>;
