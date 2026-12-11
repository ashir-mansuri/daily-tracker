import type { ReactNode } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Flame, GlassWater, PersonStanding, Ruler, Scale, Target } from 'lucide-react';
import { ACTIVITY_LEVELS, BLOOD_GROUPS } from '../../data/wellness';
import {
  bmi,
  bmiCategory,
  calorieTarget,
  cmToFtIn,
  ftInToCm,
  hydration,
  kgToUnit,
  lengthToUnit,
  unitToCm,
  unitToKg,
  waistToHip,
} from '../../lib/body';
import { cx } from '../../lib/format';
import { spring } from '../../motion/tokens';
import { useStore } from '../../state/store';
import type { ActivityLevel, BloodGroup, BodyMeasurements, HeightUnit, Sex, ThemeMode, WeightUnit } from '../../types';
import { RollingNumber } from '../../components/motion/RollingNumber';
import { Segmented } from '../../components/motion/Segmented';
import { NumberField } from '../../components/ui/fields';
import { Button, Card, Pill, selectClass, selectStyle } from '../../components/ui/primitives';

const ONE_DECIMAL = { maximumFractionDigits: 1, minimumFractionDigits: 1 } as const;
const LITRES = { maximumFractionDigits: 2, minimumFractionDigits: 1 } as const;

const MEASUREMENTS: { key: keyof BodyMeasurements; label: string }[] = [
  { key: 'waistCm', label: 'Waist' },
  { key: 'hipsCm', label: 'Hips' },
  { key: 'chestCm', label: 'Chest' },
  { key: 'armsCm', label: 'Arms' },
];

export function BodyProfileCard() {
  const { data, actions } = useStore();
  const p = data.bodyProfile;
  const { weightUnit, heightUnit, theme, waterGoal } = data.prefs;
  const wLabel = weightUnit === 'kg' ? 'kg' : 'lb';
  const lenUnit = heightUnit === 'cm' ? 'cm' : 'in';

  const bmiValue = bmi(p);
  const category = bmiValue !== null ? bmiCategory(bmiValue) : null;
  const calories = calorieTarget(p);
  const water = hydration(p);
  const whr = waistToHip(p);
  const toGoal = p.weightKg && p.goalWeightKg ? Math.abs(kgToUnit(p.goalWeightKg, weightUnit) - kgToUnit(p.weightKg, weightUnit)) : null;
  const ftin = p.heightCm ? cmToFtIn(p.heightCm) : null;

  const missing = [!p.sex && 'sex', !p.age && 'age', !p.heightCm && 'height', !p.weightKg && 'weight'].filter(Boolean) as string[];

  return (
    <Card title="Body profile" icon={PersonStanding} subtitle="Saved on this device">
      <div className="space-y-5">
        <div>
          <p id="sex-label" className="mb-1.5 text-[13px] font-medium text-ink-soft">
            Sex
          </p>
          <Segmented<Sex>
            ariaLabel="Sex"
            fill
            size="sm"
            value={p.sex ?? undefined}
            onChange={(sex) => actions.setBodyProfile({ sex })}
            options={[
              { value: 'male', label: 'Male' },
              { value: 'female', label: 'Female', indicatorClassName: 'bg-rose-50', activeTextClassName: 'text-rose-700' },
            ]}
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <NumberField label="Age" value={p.age} onCommit={(age) => actions.setBodyProfile({ age })} min={1} max={120} integer suffix="yrs" />

          <div>
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <span className="text-[13px] font-medium text-ink-soft">Height</span>
              <Segmented<HeightUnit>
                ariaLabel="Height unit"
                size="xs"
                value={heightUnit}
                onChange={actions.setHeightUnit}
                options={[
                  { value: 'cm', label: 'cm' },
                  { value: 'ftin', label: 'ft·in', ariaLabel: 'Feet and inches' },
                ]}
                className="-my-1"
              />
            </div>
            {heightUnit === 'cm' ? (
              <NumberField
                label="Height in centimetres"
                hideLabel
                value={p.heightCm !== null ? Math.round(p.heightCm) : null}
                onCommit={(cm) => actions.setBodyProfile({ heightCm: cm })}
                min={50}
                max={272}
                suffix="cm"
              />
            ) : (
              <div className="grid grid-cols-2 gap-2">
                <NumberField
                  label="Feet"
                  hideLabel
                  value={ftin?.ft ?? null}
                  onCommit={(ft) => actions.setBodyProfile({ heightCm: ft === null ? null : ftInToCm(ft, ftin?.inch ?? 0) })}
                  min={1}
                  max={8}
                  integer
                  suffix="ft"
                />
                <NumberField
                  label="Inches"
                  hideLabel
                  value={ftin?.inch ?? null}
                  onCommit={(inch) => ftin && actions.setBodyProfile({ heightCm: ftInToCm(ftin.ft, inch ?? 0) })}
                  min={0}
                  max={11}
                  integer
                  suffix="in"
                />
              </div>
            )}
          </div>
        </div>

        <div>
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <span className="text-[13px] font-medium text-ink-soft">
              Weight <span className="font-normal text-muted">· unit shared with Gym</span>
            </span>
            <Segmented<WeightUnit>
              ariaLabel="Weight unit"
              size="xs"
              value={weightUnit}
              onChange={actions.setWeightUnit}
              options={[
                { value: 'kg', label: 'kg' },
                { value: 'lbs', label: 'lbs' },
              ]}
              className="-my-1"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <NumberField
              label="Current weight"
              value={p.weightKg !== null ? kgToUnit(p.weightKg, weightUnit) : null}
              onCommit={(v) => actions.setBodyProfile({ weightKg: v === null ? null : unitToKg(v, weightUnit) })}
              min={weightUnit === 'kg' ? 2 : 5}
              max={weightUnit === 'kg' ? 640 : 1400}
              suffix={wLabel}
            />
            <NumberField
              label="Goal weight"
              value={p.goalWeightKg !== null ? kgToUnit(p.goalWeightKg, weightUnit) : null}
              onCommit={(v) => actions.setBodyProfile({ goalWeightKg: v === null ? null : unitToKg(v, weightUnit) })}
              min={weightUnit === 'kg' ? 2 : 5}
              max={weightUnit === 'kg' ? 640 : 1400}
              suffix={wLabel}
            />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block">
            <span className="mb-1.5 block text-[13px] font-medium text-ink-soft">Activity level</span>
            <select
              className={selectClass}
              style={selectStyle}
              value={p.activity}
              onChange={(e) => actions.setBodyProfile({ activity: e.target.value as ActivityLevel })}
            >
              {ACTIVITY_LEVELS.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.label} · {a.hint}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="mb-1.5 block text-[13px] font-medium text-ink-soft">Blood group</span>
            <select
              className={selectClass}
              style={selectStyle}
              value={p.bloodGroup ?? ''}
              onChange={(e) => actions.setBodyProfile({ bloodGroup: (e.target.value || null) as BloodGroup | null })}
            >
              <option value="">Not set</option>
              {BLOOD_GROUPS.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>
          </label>
        </div>

        <fieldset>
          <legend className="mb-1.5 flex items-center gap-1.5 text-[13px] font-medium text-ink-soft">
            <Ruler className="size-3.5 text-muted" aria-hidden /> Measurements <span className="font-normal text-muted">· optional</span>
          </legend>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {MEASUREMENTS.map((m) => {
              const cm = p.measurements[m.key];
              return (
                <NumberField
                  key={m.key}
                  label={m.label}
                  value={cm !== undefined ? lengthToUnit(cm, heightUnit) : null}
                  onCommit={(v) => actions.setMeasurement(m.key, v === null ? undefined : unitToCm(v, heightUnit))}
                  min={heightUnit === 'cm' ? 10 : 4}
                  max={heightUnit === 'cm' ? 300 : 118}
                  suffix={lenUnit}
                />
              );
            })}
          </div>
        </fieldset>

        {/* ---------- Results ---------- */}
        <div className="rounded-2xl bg-subtle/60 p-3">
          {missing.length > 0 && (
            <p className="mb-3 px-1 text-[13px] text-muted">
              Add your {missing.join(', ').replace(/, ([^,]*)$/, ' and $1')} to see {missing.includes('weight') && missing.length === 1 ? 'targets' : 'all targets'}.
            </p>
          )}
          <div className="grid grid-cols-2 gap-2">
            <Metric icon={Scale} label="BMI">
              {bmiValue !== null && category ? (
                <>
                  <RollingNumber value={bmiValue} format={ONE_DECIMAL} />
                  <div className="mt-1">
                    <Pill tone={category.tone} dot>
                      {category.label}
                    </Pill>
                  </div>
                </>
              ) : (
                <Empty />
              )}
            </Metric>
            <Metric icon={Flame} label="Daily calories">
              {calories ? (
                <>
                  <RollingNumber value={calories.kcal} /> <span className="text-xs font-normal text-muted">kcal</span>
                  <p className="mt-1 text-xs font-normal text-muted">
                    {calories.goal === 'maintain' ? 'To maintain' : calories.goal === 'lose' ? 'Gentle loss' : 'Gentle gain'} · upkeep{' '}
                    {calories.maintenance.toLocaleString('en-IN')}
                  </p>
                </>
              ) : (
                <Empty />
              )}
            </Metric>
            <Metric icon={GlassWater} label="Hydration">
              {water ? (
                <>
                  <RollingNumber value={water.ml / 1000} format={LITRES} /> <span className="text-xs font-normal text-muted">L</span>
                  <p className="mt-1 text-xs font-normal text-muted">≈ {water.glasses} glasses of 250 ml</p>
                  <AnimatePresence initial={false}>
                    {water.glasses !== waterGoal && water.glasses <= 20 && (
                      <motion.div initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={spring.snappy}>
                        <Button size="sm" className="mt-2 h-8 w-full text-xs" onClick={() => actions.setWaterGoal(water.glasses)}>
                          Use as Today’s goal
                        </Button>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </>
              ) : (
                <Empty />
              )}
            </Metric>
            <Metric icon={Target} label="Goal">
              {toGoal !== null ? (
                <>
                  <RollingNumber value={toGoal} format={ONE_DECIMAL} /> <span className="text-xs font-normal text-muted">{wLabel} to go</span>
                  {whr !== null && <p className="mt-1 text-xs font-normal text-muted">Waist-to-hip {whr.toFixed(2)}</p>}
                </>
              ) : (
                <Empty />
              )}
            </Metric>
          </div>
          <p className="mt-3 px-1 text-[11.5px] text-muted">
            Estimates (Mifflin–St Jeor, WHO BMI bands) for general guidance, not medical advice. BMI doesn’t account for muscle.
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-line pt-4">
          <div>
            <p className="text-sm font-medium">Theme</p>
            <p className="text-xs text-muted">Auto turns floral when Sex is Female.</p>
          </div>
          <Segmented<ThemeMode>
            ariaLabel="Theme"
            size="xs"
            value={theme}
            onChange={actions.setTheme}
            options={[
              { value: 'auto', label: 'Auto' },
              { value: 'floral', label: 'Floral', indicatorClassName: 'bg-[#fcb0ac]', activeTextClassName: 'text-[#5c3a37]' },
              { value: 'classic', label: 'Classic' },
            ]}
          />
        </div>
      </div>
    </Card>
  );
}

function Metric({ icon: Icon, label, children }: { icon: typeof Scale; label: string; children: ReactNode }) {
  return (
    <div className="rounded-xl border border-line bg-white px-3 py-2.5">
      <p className="flex items-center gap-1.5 text-xs font-medium text-muted">
        <Icon className="size-3.5" aria-hidden /> {label}
      </p>
      <div className={cx('mt-1 text-[20px] leading-tight font-semibold tracking-[-0.02em]')}>{children}</div>
    </div>
  );
}

const Empty = () => <span className="text-[15px] font-normal text-muted">—</span>;
