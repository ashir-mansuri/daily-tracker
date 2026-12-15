/**
 * Runtime validation for everything that enters the store from outside the
 * actions layer: localStorage at boot, JSON import, Google Drive restore.
 *
 * Every slice is rebuilt field by field, so:
 * - unknown keys are dropped (nothing smuggled through),
 * - enums must be one of the known values (no `category: "constructor"`),
 * - numbers must be finite and in range, strings are length-capped,
 * - invalid list items are skipped (and counted) instead of crashing a view later.
 */
import { DAY_TYPES, GROCERY_CATEGORIES, MOODS, PRODUCT_CATEGORIES } from '../config';
import { createEmptyData, DEFAULT_PREFS, emptyRoutine } from '../data/sample';
import { THEME_IDS } from '../data/themes';
import {
  ACTIVITY_IDS,
  BLOOD_GROUPS,
  CALC_METHOD_IDS,
  CRAMP_LEVELS,
  CYCLE_LIMITS,
  CYCLE_MOODS,
  defaultSalahSettings,
  emptyBodyProfile,
  emptyCycleData,
  EXTRA_IDS,
  FLOW_LEVELS,
  GOAL_IDS,
  PRAYER_IDS,
} from '../data/wellness';
import type {
  AppData,
  Bill,
  BodyMeasurements,
  BodyProfile,
  CustomRule,
  CycleData,
  CycleDayLog,
  CycleRule,
  FitnessGoal,
  HealthLog,
  NotificationRule,
  NutritionEntry,
  PrayerLocation,
  PrayerStatus,
  SalahLog,
  SalahRule,
  SalahSettings,
  CalendarEvent,
  CurrencyCode,
  DayLog,
  Exercise,
  GroceryItem,
  Intention,
  IntervalConfig,
  MealPlan,
  Prefs,
  Product,
  Routine,
  RoutineStep,
  ScheduleBlock,
  SplitItem,
  SplitTemplate,
  StrengthSet,
  Templates,
  WorkoutEntry,
  WorkoutSession,
} from '../types';
import { CURRENCY_CODES, DEFAULT_RATES_PER_USD } from './currency';

/** Largest backup accepted (characters of JSON). localStorage holds about 5 M characters per origin. */
export const MAX_BACKUP_CHARS = 4_000_000;

type V<T> = (x: unknown) => T | undefined;

let dropped = 0;

const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const isObj = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);

/* ---------- primitives ---------- */

const str =
  (max: number): V<string> =>
  (x) =>
    typeof x === 'string' ? x.slice(0, max) : undefined;
const num =
  (min: number, max: number): V<number> =>
  (x) =>
    typeof x === 'number' && Number.isFinite(x) && x >= min && x <= max ? x : undefined;
const int =
  (min: number, max: number): V<number> =>
  (x) =>
    Number.isInteger(x) && (x as number) >= min && (x as number) <= max ? (x as number) : undefined;
const bool: V<boolean> = (x) => (typeof x === 'boolean' ? x : undefined);
const oneOf =
  <T extends string>(values: readonly T[]): V<T> =>
  (x) =>
    (values as readonly unknown[]).includes(x) ? (x as T) : undefined;
const matches =
  (re: RegExp, max = 64): V<string> =>
  (x) =>
    typeof x === 'string' && x.length <= max && re.test(x) ? x : undefined;
const nullable =
  <T,>(v: V<T>): V<T | null> =>
  (x) =>
    x === null ? null : v(x);
/** Legacy data had no value here: use `def` only when the field is missing, not when it is wrong. */
const missingAs =
  <T,>(def: T, v: V<T>): V<T> =>
  (x) =>
    x === undefined ? def : v(x);
const orDefault =
  <T,>(def: T, v: V<T>): V<T> =>
  (x) =>
    v(x) ?? def;

const id = matches(/^[\w-]{1,64}$/);
const isoDate: V<string> = (x) => {
  if (typeof x !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(x)) return undefined;
  const [y, m, d] = x.split('-').map(Number);
  const t = new Date(y, m - 1, d);
  return t.getFullYear() === y && t.getMonth() === m - 1 && t.getDate() === d && y >= 1970 && y <= 2100 ? x : undefined;
};
const hhmm = matches(/^([01]\d|2[0-3]):[0-5]\d$/, 5);
const currency = oneOf<CurrencyCode>(CURRENCY_CODES);
const epochMs = num(0, 4_102_444_800_000); // up to year 2100

function arrayOf<T>(v: V<T>, max: number): V<T[]> {
  return (x) => {
    if (!Array.isArray(x)) return undefined;
    const out: T[] = [];
    for (const item of x.slice(0, max)) {
      const ok = v(item);
      if (ok === undefined) dropped++;
      else out.push(ok);
    }
    dropped += Math.max(0, x.length - max);
    return out;
  };
}

function recordOf<T>(key: V<string>, v: V<T>, max: number): V<Record<string, T>> {
  return (x) => {
    if (!isObj(x)) return undefined;
    const out: Record<string, T> = {};
    let n = 0;
    for (const [k, raw] of Object.entries(x)) {
      if (FORBIDDEN_KEYS.has(k) || key(k) === undefined || n >= max) {
        dropped++;
        continue;
      }
      const ok = v(raw);
      if (ok === undefined) dropped++;
      else {
        out[k] = ok;
        n++;
      }
    }
    return out;
  };
}

/**
 * Build an object from a validator per field. A field whose validator returns
 * undefined makes the whole object invalid unless it is listed as optional.
 */
function shape<T>(spec: { [K in keyof T]-?: V<T[K]> }, optional: readonly (keyof T)[] = []): V<T> {
  return (x) => {
    if (!isObj(x)) return undefined;
    const out = {} as T;
    for (const k of Object.keys(spec) as (keyof T)[]) {
      const value = spec[k](x[k as string]);
      if (value === undefined) {
        if (optional.includes(k)) continue;
        return undefined;
      }
      out[k] = value as T[keyof T];
    }
    return out;
  };
}

/* ---------- slices ---------- */

const TEXT = 200;
const NOTE = 10_000;

const intention = shape<Intention>({ id, text: str(TEXT), done: bool });
/** Health factors: each field is checked alone, so one bad value never drops the rest. */
const health: V<HealthLog> = (x) => {
  if (!isObj(x)) return undefined;
  const out: HealthLog = {};
  const take = <K extends keyof HealthLog>(key: K, v: V<number>) => {
    if (x[key] === undefined) return;
    const ok = v(x[key]);
    if (ok === undefined) dropped++;
    else out[key] = ok;
  };
  take('sleepHours', num(0, 24));
  take('sleepQuality', int(1, 5));
  take('soreness', int(1, 5));
  take('stress', int(1, 5));
  take('readiness', int(1, 5));
  take('restingHr', int(25, 250));
  take('steps', int(0, 200_000));
  return out;
};

const dayLog = shape<DayLog>(
  {
    dayType: oneOf(DAY_TYPES.map((d) => d.id)),
    training: nullable(id),
    scheduleDone: arrayOf(id, 200),
    routineDone: arrayOf(id, 200),
    supplementsTaken: arrayOf(id, 100),
    habitsDone: arrayOf(id, 100),
    water: orDefault(0, int(0, 20)),
    readingMin: orDefault(0, int(0, 600)),
    mood: oneOf(MOODS.map((m) => m.id)),
    energy: int(1, 5),
    intentions: orDefault([], arrayOf(intention, 20)),
    notes: orDefault('', str(NOTE)),
    health,
  },
  ['dayType', 'training', 'mood', 'energy', 'health'],
);

const step = shape<RoutineStep>({ id, name: str(TEXT), product: str(TEXT), note: str(TEXT) }, ['product', 'note']);
const routine: V<Routine> = (x) => {
  if (!isObj(x)) return undefined;
  const steps = arrayOf(step, 30);
  return { morning: steps(x.morning) ?? [], night: steps(x.night) ?? [], hair: steps(x.hair) ?? [] };
};

const scheduleBlock = shape<ScheduleBlock>({
  id,
  time: hhmm,
  title: str(TEXT),
  durationMin: int(1, 24 * 60),
  category: oneOf(['wellness', 'work', 'meal', 'self-care', 'home'] as const),
});
const templates = shape<Templates>({
  schedule: orDefault([], arrayOf(scheduleBlock, 100)),
  supplements: orDefault([], arrayOf(shape({ id, name: str(TEXT), detail: orDefault('', str(TEXT)) }), 50)),
  habits: orDefault([], arrayOf(shape({ id, name: str(TEXT) }), 50)),
});

const product = shape<Product>({
  id,
  name: str(TEXT),
  brand: orDefault('', str(TEXT)),
  category: oneOf(PRODUCT_CATEGORIES.map((c) => c.id)),
  status: oneOf(['have', 'buy'] as const),
});
const grocery = shape<GroceryItem>({
  id,
  name: str(TEXT),
  qty: orDefault('', str(40)),
  category: oneOf(GROCERY_CATEGORIES),
  done: orDefault(false, bool),
});
const mealDay = shape<MealPlan[number]>({
  breakfast: orDefault('', str(TEXT)),
  lunch: orDefault('', str(TEXT)),
  snack: orDefault('', str(TEXT)),
  dinner: orDefault('', str(TEXT)),
});
const mealPlan: V<MealPlan> = (x) => {
  const days = arrayOf(mealDay, 7)(x);
  return days && days.length === 7 ? days : undefined;
};

const bill: V<Bill> = (x) => {
  const b = shape<Bill>(
    {
      id,
      name: str(TEXT),
      amount: num(0, 1e9),
      currency: missingAs<CurrencyCode>('INR', currency),
      cadence: oneOf(['monthly', 'yearly'] as const),
      dueDay: int(1, 31),
      dueMonth: int(1, 12),
      category: oneOf(['Housing', 'Utilities', 'Internet & phone', 'Subscriptions', 'Insurance', 'Health'] as const),
      autopay: orDefault(false, bool),
      paidCycles: orDefault([], arrayOf(isoDate, 600)),
    },
    ['dueMonth'],
  )(x);
  return b && (b.cadence === 'monthly' || b.dueMonth) ? b : undefined;
};
const spend = shape({
  id,
  date: isoDate,
  amount: num(0, 1e9),
  currency: missingAs<CurrencyCode>('INR', currency),
  label: str(TEXT),
  category: oneOf(['Groceries', 'Dining', 'Transport', 'Shopping', 'Wellness', 'Other'] as const),
});
const event = shape<CalendarEvent>(
  { id, date: isoDate, time: hhmm, title: str(TEXT), kind: oneOf(['appointment', 'event', 'reminder'] as const) },
  ['time'],
);

const prefs = (x: unknown): Prefs => {
  const p = isObj(x) ? x : {};
  const rates = isObj(p.ratesPerUSD) ? p.ratesPerUSD : {};
  const rate = num(1e-6, 1e6);
  return {
    reduceMotion: bool(p.reduceMotion) ?? DEFAULT_PREFS.reduceMotion,
    waterGoal: int(1, 20)(p.waterGoal) ?? DEFAULT_PREFS.waterGoal,
    readingGoal: int(1, 600)(p.readingGoal) ?? DEFAULT_PREFS.readingGoal,
    dailySpendBudget: num(0, 1e9)(p.dailySpendBudget) ?? DEFAULT_PREFS.dailySpendBudget,
    budgetCurrency: currency(p.budgetCurrency) ?? DEFAULT_PREFS.budgetCurrency,
    displayCurrency: currency(p.displayCurrency) ?? DEFAULT_PREFS.displayCurrency,
    ratesPerUSD: Object.fromEntries(
      CURRENCY_CODES.map((c) => [c, rate(rates[c]) ?? DEFAULT_RATES_PER_USD[c]]),
    ) as Record<CurrencyCode, number>,
    ratesUpdatedAt: isoDate(p.ratesUpdatedAt) ?? DEFAULT_PREFS.ratesUpdatedAt,
    weightUnit: oneOf(['kg', 'lbs'] as const)(p.weightUnit) ?? DEFAULT_PREFS.weightUnit,
    heightUnit: oneOf(['cm', 'ftin'] as const)(p.heightUnit) ?? DEFAULT_PREFS.heightUnit,
    theme: oneOf(THEME_IDS)(p.theme) ?? DEFAULT_PREFS.theme,
    reminderChime: bool(p.reminderChime) ?? DEFAULT_PREFS.reminderChime,
  };
};

/* ---------- wellness slices ---------- */

/**
 * Settings-like slices are rebuilt field by field: a bad field falls back to its
 * default (and is counted), so one wrong value never discards the whole profile.
 */
function field<T>(raw: unknown, v: V<T>, fallback: T): T {
  if (raw === undefined) return fallback;
  const ok = v(raw);
  if (ok === undefined) {
    dropped++;
    return fallback;
  }
  return ok;
}
const nonEmpty =
  (max: number): V<string> =>
  (x) => {
    const t = str(max)(x)?.trim();
    return t ? t : undefined;
  };
/** Sorted, de-duplicated list (weekdays, extras, dates). */
const uniq = <T,>(list: T[] | undefined) => (list ? [...new Set(list)] : undefined);

const bodyProfile = (x: unknown): BodyProfile => {
  const def = emptyBodyProfile();
  if (x === undefined) return def;
  if (!isObj(x)) {
    dropped++;
    return def;
  }
  const m = isObj(x.measurements) ? x.measurements : {};
  const cm = num(10, 300);
  const measurements: BodyMeasurements = {};
  for (const key of ['waistCm', 'hipsCm', 'chestCm', 'armsCm'] as const) {
    const value = field(m[key], cm, undefined);
    if (value !== undefined) measurements[key] = value;
  }
  return {
    sex: field(x.sex, nullable(oneOf(['male', 'female'] as const)), def.sex),
    age: field(x.age, nullable(int(1, 120)), def.age),
    heightCm: field(x.heightCm, nullable(num(50, 272)), def.heightCm),
    weightKg: field(x.weightKg, nullable(num(2, 640)), def.weightKg),
    goalWeightKg: field(x.goalWeightKg, nullable(num(2, 640)), def.goalWeightKg),
    activity: field(x.activity, oneOf(ACTIVITY_IDS), def.activity),
    // Profiles saved before goals existed: infer one from the goal weight.
    goal: field(x.goal, oneOf(GOAL_IDS), inferGoal(x)),
    bloodGroup: field(x.bloodGroup, nullable(oneOf(BLOOD_GROUPS)), def.bloodGroup),
    measurements,
    targets: (() => {
      const t = isObj(x.targets) ? x.targets : {};
      const out: BodyProfile['targets'] = {};
      const kcal = field(t.kcal, int(800, 8000), undefined);
      const protein = field(t.protein, int(10, 500), undefined);
      const waterMl = field(t.waterMl, int(500, 8000), undefined);
      if (kcal !== undefined) out.kcal = kcal;
      if (protein !== undefined) out.protein = protein;
      if (waterMl !== undefined) out.waterMl = waterMl;
      return out;
    })(),
  };
};

function inferGoal(x: Record<string, unknown>): FitnessGoal {
  const w = num(2, 640)(x.weightKg);
  const g = num(2, 640)(x.goalWeightKg);
  if (w === undefined || g === undefined || Math.abs(g - w) < 0.5) return 'maintain';
  return g < w ? 'fat-loss' : 'lean-gain';
}

const nutritionEntry = shape<NutritionEntry>(
  {
    id,
    name: nonEmpty(80),
    slot: oneOf(['breakfast', 'lunch', 'snack', 'dinner'] as const),
    kcal: num(0, 5000),
    protein: num(0, 500),
    carbs: num(0, 1000),
    fat: num(0, 1000),
    fiber: num(0, 300),
  },
  ['carbs', 'fat', 'fiber'],
);

const prayerStatus = oneOf<PrayerStatus>(['on-time', 'late']);
const salahLog: V<SalahLog> = (x) => {
  if (!isObj(x)) return undefined;
  const raw = isObj(x.prayers) ? x.prayers : {};
  const prayers: SalahLog['prayers'] = {};
  // Only the five known keys are read, so stray keys (even __proto__) are ignored.
  for (const id of PRAYER_IDS) {
    if (raw[id] === undefined) continue;
    const s = prayerStatus(raw[id]);
    if (s) prayers[id] = s;
    else dropped++;
  }
  const extras = uniq(arrayOf(oneOf(EXTRA_IDS), 10)(x.extras)) ?? [];
  return { prayers, extras };
};

const location = shape<PrayerLocation>({ name: nonEmpty(80), lat: num(-90, 90), lng: num(-180, 180) });
const salahSettings = (x: unknown): SalahSettings => {
  const def = defaultSalahSettings();
  if (x === undefined) return def;
  if (!isObj(x)) {
    dropped++;
    return def;
  }
  const times = isObj(x.manualTimes) ? x.manualTimes : {};
  return {
    mode: field(x.mode, oneOf(['auto', 'manual'] as const), def.mode),
    location: field(x.location, nullable(location), def.location),
    method: field(x.method, oneOf(CALC_METHOD_IDS), def.method),
    asr: field(x.asr, oneOf(['standard', 'hanafi'] as const), def.asr),
    manualTimes: Object.fromEntries(PRAYER_IDS.map((p) => [p, field(times[p], hhmm, def.manualTimes[p])])) as SalahSettings['manualTimes'],
  };
};

const cycleDayLog = shape<CycleDayLog>(
  {
    flow: oneOf(FLOW_LEVELS.map((f) => f.id)),
    cramps: oneOf(CRAMP_LEVELS.map((c) => c.id)),
    mood: oneOf(CYCLE_MOODS.map((m) => m.id)),
    spotting: bool,
  },
  ['flow', 'cramps', 'mood', 'spotting'],
);
const cycleData = (x: unknown): CycleData => {
  const def = emptyCycleData();
  if (x === undefined) return def;
  if (!isObj(x)) {
    dropped++;
    return def;
  }
  const [cMin, cMax] = CYCLE_LIMITS.cycle;
  const [pMin, pMax] = CYCLE_LIMITS.period;
  const last = field(x.lastPeriodStart, nullable(isoDate), def.lastPeriodStart);
  const past = (uniq(field(x.pastStarts, arrayOf(isoDate, 60), def.pastStarts)) ?? [])
    .filter((d) => d !== last)
    .sort((a, b) => b.localeCompare(a));
  return {
    lastPeriodStart: last,
    cycleLength: field(x.cycleLength, int(cMin, cMax), def.cycleLength),
    periodLength: field(x.periodLength, int(pMin, pMax), def.periodLength),
    pastStarts: past,
    logs: field(x.logs, recordOf(isoDate, cycleDayLog, 3700), def.logs),
  };
};

const ruleBase = { id, enabled: orDefault(false, bool) };
const salahRule = shape<SalahRule>({
  ...ruleBase,
  kind: oneOf(['salah'] as const),
  prayer: oneOf(PRAYER_IDS),
  offsetMin: orDefault(0, int(0, 120)),
});
const cycleRule = shape<CycleRule>({
  ...ruleBase,
  kind: oneOf(['cycle'] as const),
  event: oneOf(['period', 'ovulation'] as const),
  daysBefore: orDefault(0, int(0, 14)),
  time: hhmm,
});
const customRule: V<CustomRule> = (x) => {
  const r = shape<CustomRule>({
    ...ruleBase,
    kind: oneOf(['custom'] as const),
    title: nonEmpty(80),
    body: orDefault('', str(200)),
    time: hhmm,
    days: arrayOf(int(0, 6), 7),
  })(x);
  return r && { ...r, days: (uniq(r.days) ?? []).sort((a, b) => a - b) };
};
const notificationRule: V<NotificationRule> = (x) => {
  if (!isObj(x)) return undefined;
  if (x.kind === 'salah') return salahRule(x);
  if (x.kind === 'cycle') return cycleRule(x);
  if (x.kind === 'custom') return customRule(x);
  return undefined;
};
/** Unique ids, so toggling one rule can never flip another. */
const notificationRules: V<NotificationRule[]> = (x) => {
  const list = arrayOf(notificationRule, 100)(x);
  if (!list) return undefined;
  const seen = new Set<string>();
  return list.filter((r) => {
    if (seen.has(r.id)) {
      dropped++;
      return false;
    }
    seen.add(r.id);
    return true;
  });
};

const dishKey = (k: unknown) => (typeof k === 'string' && k.length > 0 && k.length <= TEXT ? k : undefined);
const recipes = recordOf(dishKey, arrayOf(str(120), 50), 1000);

const interval = shape<IntervalConfig>({ workSec: int(1, 3600), restSec: int(0, 3600), rounds: int(1, 100) });
const exercise = shape<Exercise>(
  {
    id,
    name: str(TEXT),
    kind: oneOf(['strength', 'cardio', 'mobility'] as const),
    muscle: oneOf(['Chest', 'Back', 'Shoulders', 'Arms', 'Legs', 'Glutes', 'Core', 'Cardio', 'Mobility'] as const),
    weighted: bool,
    equipment: str(60),
  },
  ['weighted', 'equipment'],
);
const splitItem = shape<SplitItem>(
  {
    id,
    exerciseId: id,
    sets: int(1, 20),
    reps: str(20),
    restSec: int(0, 3600),
    durationMin: int(1, 600),
    interval,
    rounds: int(1, 100),
    holdSec: int(1, 3600),
  },
  ['sets', 'reps', 'restSec', 'durationMin', 'interval', 'rounds', 'holdSec'],
);
const split = shape<SplitTemplate>({
  id,
  name: str(60),
  focus: orDefault('', str(TEXT)),
  tone: oneOf(['stone', 'sage', 'sand', 'rose', 'sky', 'lilac'] as const),
  items: orDefault([], arrayOf(splitItem, 40)),
});
const strengthSet = shape<StrengthSet>({ id, reps: nullable(int(0, 1000)), loadKg: nullable(num(0, 2000)), done: bool });
const entry = shape<WorkoutEntry>(
  {
    id,
    exerciseId: id,
    restSec: orDefault(60, int(0, 3600)),
    sets: orDefault([], arrayOf(strengthSet, 30)),
    targetReps: str(20),
    durationMin: nullable(num(0, 1440)),
    distanceKm: nullable(num(0, 1000)),
    calories: nullable(num(0, 20_000)),
    interval,
    rounds: int(1, 100),
    holdSec: int(1, 3600),
    roundsDone: int(0, 100),
    done: orDefault(false, bool),
  },
  ['targetReps', 'durationMin', 'distanceKm', 'calories', 'interval', 'rounds', 'holdSec', 'roundsDone'],
);
const session = shape<WorkoutSession>(
  {
    splitId: nullable(id),
    startedAt: epochMs,
    finishedAt: epochMs,
    completed: orDefault(false, bool),
    entries: orDefault([], arrayOf(entry, 40)),
    notes: orDefault('', str(NOTE)),
  },
  ['startedAt', 'finishedAt'],
);

/**
 * Validate every slice. Missing slices fall back to defaults (legacy data);
 * slices of the wrong type also fall back, and the number of dropped items is reported.
 */
export function validateAppData(input: Record<string, unknown>): { data: AppData; dropped: number } {
  dropped = 0;
  const base = createEmptyData();
  const pick = <T,>(key: keyof AppData, v: V<T>, fallback: T): T => {
    const raw = input[key];
    if (raw === undefined) return fallback;
    const ok = v(raw);
    if (ok === undefined) dropped++;
    return ok ?? fallback;
  };

  const routinesIn = isObj(input.routinesByDayType) ? input.routinesByDayType : {};
  const exercises = pick('exercises', arrayOf(exercise, 500), base.exercises);
  const splits = pick('splits', arrayOf(split, 50), base.splits);
  const splitIds = new Set(splits.map((s) => s.id));
  const plan = pick('trainingPlan', arrayOf(nullable(id), 7), base.trainingPlan);

  const data: AppData = {
    byDate: pick('byDate', recordOf(isoDate, dayLog, 3700), base.byDate),
    routinesByDayType: Object.fromEntries(
      DAY_TYPES.map((d) => [d.id, routine(routinesIn[d.id]) ?? emptyRoutine()]),
    ) as AppData['routinesByDayType'],
    products: pick('products', arrayOf(product, 1000), base.products),
    groceryItems: pick('groceryItems', arrayOf(grocery, 1000), base.groceryItems),
    mealPlan: pick('mealPlan', mealPlan, base.mealPlan),
    bills: pick('bills', arrayOf(bill, 300), base.bills),
    weeklySpend: pick('weeklySpend', arrayOf(spend, 20_000), base.weeklySpend),
    events: pick('events', arrayOf(event, 5000), base.events),
    templates: pick('templates', templates, base.templates),
    prefs: prefs(input.prefs),
    recipes: pick('recipes', recipes, base.recipes),
    exercises,
    splits,
    // Cross-reference: a plan day pointing at a deleted split becomes a rest day.
    trainingPlan: plan.length === 7 ? plan.map((p) => (p && splitIds.has(p) ? p : null)) : base.trainingPlan,
    workouts: pick('workouts', recordOf(isoDate, session, 3700), base.workouts),
    bodyProfile: bodyProfile(input.bodyProfile),
    salahByDate: pick('salahByDate', recordOf(isoDate, salahLog, 3700), base.salahByDate),
    salahSettings: salahSettings(input.salahSettings),
    cycleData: cycleData(input.cycleData),
    notificationRules: pick('notificationRules', notificationRules, base.notificationRules),
    nutritionEntries: pick('nutritionEntries', recordOf(isoDate, arrayOf(nutritionEntry, 80), 3700), base.nutritionEntries),
  };
  return { data, dropped };
}
