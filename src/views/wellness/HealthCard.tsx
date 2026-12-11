import { Activity, GlassWater, Minus, Plus } from 'lucide-react';
import { HEALTH_SCALES } from '../../data/wellness';
import { dailyTargets } from '../../lib/body';
import { formatWeekdayShort, relativeDay } from '../../lib/date';
import { cx } from '../../lib/format';
import { healthAverages, lastSevenDays, totals } from '../../lib/nutrition';
import { useStore } from '../../state/store';
import type { HealthLog, ISODate } from '../../types';
import { RollingNumber } from '../../components/motion/RollingNumber';
import { Segmented } from '../../components/motion/Segmented';
import { NumberField } from '../../components/ui/fields';
import { Card, IconButton } from '../../components/ui/primitives';

type Scale = 'sleepQuality' | 'soreness' | 'stress' | 'readiness';

/**
 * Daily health factors stored on the day (byDate[date].health): hydration
 * (the Today water tracker), sleep, the four 1–5 scales, optional vitals,
 * and a seven-day trend strip with averages.
 */
export function HealthCard({ date, today }: { date: ISODate; today: ISODate }) {
  const { data, actions } = useStore();
  const day = data.byDate[date];
  const h: HealthLog = day?.health ?? {};
  const water = day?.water ?? 0;
  const goal = data.prefs.waterGoal;
  const targetMl = dailyTargets(data.bodyProfile).waterMl;

  return (
    <Card title="Daily health" icon={Activity} subtitle={relativeDay(date, today)}>
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line px-3 py-2.5">
          <div className="flex items-center gap-2.5">
            <GlassWater className="size-4 text-sky-700" aria-hidden />
            <div>
              <p className="text-[13px] font-medium text-ink-soft">Hydration</p>
              <p className="tnum text-[17px] font-semibold">
                <RollingNumber value={water} />
                <span className="text-[13px] font-normal text-muted">
                  {' '}
                  / {goal} glasses{targetMl ? ` · target ${(targetMl / 1000).toFixed(1)} L` : ''}
                </span>
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <IconButton icon={Minus} label="One glass less" size="sm" disabled={water <= 0} onClick={() => actions.setWater(date, water - 1)} />
            <IconButton icon={Plus} label="One more glass" size="sm" disabled={water >= 20} onClick={() => actions.setWater(date, water + 1)} />
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-[9rem_1fr] sm:items-end">
          <NumberField
            label="Sleep"
            value={h.sleepHours ?? null}
            onCommit={(v) => actions.setHealth(date, { sleepHours: v ?? undefined })}
            min={0}
            max={24}
            suffix="h"
            placeholder="7.5"
          />
          <ScaleRow date={date} k="sleepQuality" value={h.sleepQuality} />
        </div>
        {HEALTH_SCALES.filter((s) => s.key !== 'sleepQuality').map((s) => (
          <ScaleRow key={s.key} date={date} k={s.key} value={h[s.key]} />
        ))}

        <fieldset>
          <legend className="mb-1.5 text-[13px] font-medium text-ink-soft">
            Vitals <span className="font-normal text-muted">· optional</span>
          </legend>
          <div className="grid grid-cols-2 gap-2">
            <NumberField
              label="Resting heart rate"
              value={h.restingHr ?? null}
              onCommit={(v) => actions.setHealth(date, { restingHr: v ?? undefined })}
              min={25}
              max={250}
              integer
              suffix="bpm"
            />
            <NumberField
              label="Steps"
              value={h.steps ?? null}
              onCommit={(v) => actions.setHealth(date, { steps: v ?? undefined })}
              min={0}
              max={200000}
              integer
            />
          </div>
        </fieldset>

        <Trend date={date} />
      </div>
    </Card>
  );
}

function ScaleRow({ date, k, value }: { date: ISODate; k: Scale; value: number | undefined }) {
  const { actions } = useStore();
  const scale = HEALTH_SCALES.find((s) => s.key === k)!;
  return (
    <div>
      <p className="mb-1.5 flex items-baseline justify-between gap-2 text-[13px] font-medium text-ink-soft">
        {scale.label}
        <span className="text-xs font-normal text-muted">{value ? scale.words[value - 1] : 'Not logged'}</span>
      </p>
      <Segmented<number>
        ariaLabel={scale.label}
        size="xs"
        fill
        value={value}
        onChange={(v) => actions.setHealth(date, { [k]: value === v ? undefined : v })}
        options={scale.words.map((w, i) => ({ value: i + 1, label: String(i + 1), ariaLabel: `${i + 1}, ${w}` }))}
      />
    </div>
  );
}

/* ---------- 7-day trend ---------- */

/**
 * One row per factor: seven small bars (one hue, oldest → newest, the viewed
 * day darker) and the average as text, so the numbers never depend on colour.
 */
function Trend({ date }: { date: ISODate }) {
  const { data } = useStore();
  const days = lastSevenDays(date);
  const avg = healthAverages(data, date);
  const targets = dailyTargets(data.bodyProfile);
  const rows: { label: string; values: (number | undefined)[]; max: number; avg: string | null }[] = [
    {
      label: 'Sleep',
      values: days.map((d) => data.byDate[d]?.health?.sleepHours),
      max: 10,
      avg: avg.sleepHours !== null ? `${avg.sleepHours.toFixed(1)} h` : null,
    },
    {
      label: 'Readiness',
      values: days.map((d) => data.byDate[d]?.health?.readiness),
      max: 5,
      avg: avg.readiness !== null ? `${avg.readiness.toFixed(1)} / 5` : null,
    },
    {
      label: 'Steps',
      values: days.map((d) => data.byDate[d]?.health?.steps),
      max: 12000,
      avg: avg.steps !== null ? Math.round(avg.steps).toLocaleString('en-IN') : null,
    },
    {
      label: 'Water',
      values: days.map((d) => data.byDate[d]?.water || undefined),
      max: Math.max(1, data.prefs.waterGoal),
      avg: avg.water !== null ? `${avg.water.toFixed(1)} glasses` : null,
    },
    {
      label: 'Calories',
      values: days.map((d) => (data.nutritionEntries[d]?.length ? totals(data.nutritionEntries[d]).kcal : undefined)),
      max: targets.kcal ?? 2500,
      avg: avg.kcal !== null ? `${Math.round(avg.kcal).toLocaleString('en-IN')} kcal` : null,
    },
    {
      label: 'Protein',
      values: days.map((d) => (data.nutritionEntries[d]?.length ? totals(data.nutritionEntries[d]).protein : undefined)),
      max: targets.protein ?? 120,
      avg: avg.protein !== null ? `${Math.round(avg.protein)} g` : null,
    },
  ];
  return (
    <section aria-label="Last 7 days" className="border-t border-line pt-3">
      <div className="mb-2 flex items-baseline justify-between">
        <h3 className="text-[13px] font-medium text-ink-soft">Last 7 days</h3>
        <p className="text-[11px] text-muted" aria-hidden>
          {formatWeekdayShort(days[0]).slice(0, 2)} → {formatWeekdayShort(days[6]).slice(0, 2)} · average
        </p>
      </div>
      <dl className="space-y-1.5">
        {rows.map((r) => (
          <div key={r.label} className="grid grid-cols-[5.25rem_minmax(0,13rem)_1fr] items-center gap-2">
            <dt className="text-xs text-muted">{r.label}</dt>
            <dd className="flex h-6 items-end gap-[3px]" aria-hidden>
              {r.values.map((v, i) => (
                <span key={i} className="flex h-full flex-1 items-end rounded-[3px] bg-subtle">
                  <span
                    className={cx('block h-full w-full origin-bottom rounded-[3px] transition-transform duration-300', i === 6 ? 'bg-ink' : 'bg-ink/35')}
                    style={{ transform: `scaleY(${v ? Math.max(0.08, Math.min(1, v / r.max)) : 0})` }}
                  />
                </span>
              ))}
            </dd>
            <dd className="tnum text-right text-xs font-medium">
              <span className="sr-only-text">{r.label} average: </span>
              {r.avg ?? <span className="font-normal text-muted">—</span>}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
