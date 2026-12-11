import { useState, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Beef, Flame, GlassWater, Pencil, PersonStanding, RotateCcw, Ruler, Scale, Target } from 'lucide-react';
import { ACTIVITY_LEVELS, BLOOD_GROUPS, GOALS } from '../../data/wellness';
import {
  bmi,
  bmiCategory,
  calorieTarget,
  cmToFtIn,
  dailyTargets,
  ftInToCm,
  kgToUnit,
  lengthToUnit,
  proteinTarget,
  unitToCm,
  unitToKg,
  waistToHip,
} from '../../lib/body';
import { cx } from '../../lib/format';
import { spring } from '../../motion/tokens';
import { useStore } from '../../state/store';
import type { ActivityLevel, BloodGroup, BodyMeasurements, BodyProfile, FitnessGoal, HeightUnit, Sex, ThemeMode, WeightUnit } from '../../types';
import { RollingNumber } from '../../components/motion/RollingNumber';
import { Segmented } from '../../components/motion/Segmented';
import { NumberField } from '../../components/ui/fields';
import { Button, Card, IconButton, Pill, selectClass, selectStyle } from '../../components/ui/primitives';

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
  const protein = proteinTarget(p);
  const targets = dailyTargets(p);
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

        <div>
          <p className="mb-1.5 text-[13px] font-medium text-ink-soft">Goal</p>
          <Segmented<FitnessGoal>
            ariaLabel="Goal"
            fill
            size="sm"
            value={p.goal}
            onChange={(goal) => actions.setBodyProfile({ goal })}
            options={GOALS.map((g) => ({ value: g.id, label: g.id === 'lean-gain' ? 'Lean gain' : g.label, ariaLabel: g.label }))}
          />
          <p className="mt-1.5 text-xs text-muted">{GOALS.find((g) => g.id === p.goal)?.hint}</p>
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
            <TargetMetric
              icon={Flame}
              label="Daily calories"
              unit="kcal"
              value={targets.kcal}
              custom={targets.custom.kcal}
              calcHint={calories ? `Upkeep ${calories.maintenance.toLocaleString('en-IN')}` : null}
              min={800}
              max={8000}
              field="kcal"
            />
            <TargetMetric
              icon={Beef}
              label="Daily protein"
              unit="g"
              value={targets.protein}
              custom={targets.custom.protein}
              calcHint={protein !== null ? `${GOALS.find((g) => g.id === p.goal)?.label}` : null}
              min={10}
              max={500}
              field="protein"
            />
            <TargetMetric
              icon={GlassWater}
              label="Hydration"
              unit="ml"
              display={(v) => <><RollingNumber value={v / 1000} format={LITRES} /> <span className="text-xs font-normal text-muted">L</span></>}
              value={targets.waterMl}
              custom={targets.custom.waterMl}
              calcHint={targets.waterMl ? `≈ ${Math.round(targets.waterMl / 250)} glasses` : null}
              min={500}
              max={8000}
              field="waterMl"
              extra={
                targets.waterMl && Math.round(targets.waterMl / 250) !== waterGoal && Math.round(targets.waterMl / 250) <= 20 ? (
                  <Button size="sm" className="mt-2 h-8 w-full text-xs" onClick={() => actions.setWaterGoal(Math.round((targets.waterMl ?? 0) / 250))}>
                    Use as Today’s goal
                  </Button>
                ) : null
              }
            />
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
            <Metric icon={Target} label="Goal weight">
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
            Estimates (Mifflin–St Jeor, WHO BMI bands, protein 1.6–2.0 g per kg) for general guidance, not medical advice. BMI doesn’t
            account for muscle. Tap the pencil to set your own target.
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

/**
 * A daily target with a manual override: the pencil swaps the number for an
 * input (focus moves into it); "Use calculated" removes the override.
 */
function TargetMetric({
  icon,
  label,
  unit,
  value,
  custom,
  calcHint,
  min,
  max,
  field,
  display,
  extra,
}: {
  icon: typeof Scale;
  label: string;
  unit: string;
  value: number | null;
  custom: boolean;
  calcHint: string | null;
  min: number;
  max: number;
  field: keyof BodyProfile['targets'];
  display?: (v: number) => ReactNode;
  extra?: ReactNode;
}) {
  const { actions } = useStore();
  const [editing, setEditing] = useState(false);
  return (
    <Metric
      icon={icon}
      label={label}
      action={
        <IconButton
          icon={Pencil}
          label={editing ? `Done editing ${label.toLowerCase()}` : `Set your own ${label.toLowerCase()}`}
          size="sm"
          subtle
          aria-pressed={editing}
          onClick={() => setEditing(!editing)}
          className="-my-1 -mr-1.5"
        />
      }
    >
      <AnimatePresence mode="popLayout" initial={false}>
        {editing ? (
          <motion.div key="edit" initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={spring.snappy}>
            <NumberField
              label={`Your ${label.toLowerCase()} target`}
              hideLabel
              value={value}
              onCommit={(v) => actions.setTarget(field, v === null ? undefined : Math.round(v))}
              min={min}
              max={max}
              integer
              suffix={unit}
              autoFocus
            />
            {custom && (
              <button
                type="button"
                onClick={() => {
                  actions.setTarget(field, undefined);
                  setEditing(false);
                }}
                className="mt-1.5 flex items-center gap-1 text-xs font-normal text-ink-soft underline-offset-2 hover:underline"
              >
                <RotateCcw className="size-3" aria-hidden /> Use calculated
              </button>
            )}
          </motion.div>
        ) : value !== null ? (
          <motion.div key="view" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            {display ? display(value) : (
              <>
                <RollingNumber value={value} /> <span className="text-xs font-normal text-muted">{unit}</span>
              </>
            )}
            <p className="mt-1 text-xs font-normal text-muted">{custom ? 'Your target' : (calcHint ?? 'Calculated')}</p>
            {extra}
          </motion.div>
        ) : (
          <motion.div key="empty" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <Empty />
          </motion.div>
        )}
      </AnimatePresence>
    </Metric>
  );
}

function Metric({ icon: Icon, label, children, action }: { icon: typeof Scale; label: string; children: ReactNode; action?: ReactNode }) {
  return (
    <div className="rounded-xl border border-line bg-white px-3 py-2.5">
      <div className="flex items-center justify-between gap-1">
        <p className="flex items-center gap-1.5 text-xs font-medium text-muted">
          <Icon className="size-3.5" aria-hidden /> {label}
        </p>
        {action}
      </div>
      <div className={cx('mt-1 text-[20px] leading-tight font-semibold tracking-[-0.02em]')}>{children}</div>
    </div>
  );
}

const Empty = () => <span className="text-[15px] font-normal text-muted">—</span>;
