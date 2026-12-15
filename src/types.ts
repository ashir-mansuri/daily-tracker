/**
 * Domain model. Everything the app persists lives in `AppData`; each top-level
 * key is stored as its own slice (see src/lib/storage.ts), which maps 1:1 onto
 * a future backend table or endpoint.
 */

/** Local calendar date, 'YYYY-MM-DD'. Never derived from toISOString (that's UTC). */
export type ISODate = string;

export type Tone = 'stone' | 'sage' | 'sand' | 'rose' | 'sky' | 'lilac';

/* ---------- Day types (skin cycling + hair wash) ---------- */

export type DayTypeId = 'exfoliate' | 'retinoid' | 'recovery' | 'wash';

export interface DayTypeDef {
  id: DayTypeId;
  label: string;
  description: string;
  tone: Tone;
}

/* ---------- Daily log ---------- */

export type MoodId = 'great' | 'good' | 'okay' | 'low' | 'stressed';

export interface Intention {
  id: string;
  text: string;
  done: boolean;
}

export interface DayLog {
  /** Explicit override; when absent the day type follows the 4-day cycle. */
  dayType?: DayTypeId;
  /** Training override: a split id, null for a rest day, absent to follow the weekly plan. */
  training?: string | null;
  scheduleDone: string[];
  routineDone: string[];
  supplementsTaken: string[];
  habitsDone: string[];
  water: number;
  readingMin: number;
  mood?: MoodId;
  energy?: number; // 1–5
  intentions: Intention[];
  notes: string;
  /** Daily health factors (Body tab). Hydration stays in `water`. */
  health?: HealthLog;
}

/** 1–5 scales read left to right as low → high (1 = poor sleep / little soreness / low stress / not ready). */
export interface HealthLog {
  sleepHours?: number;
  sleepQuality?: number;
  soreness?: number;
  stress?: number;
  readiness?: number;
  restingHr?: number;
  steps?: number;
}

/* ---------- Templates (what each day is checked against) ---------- */

export type ScheduleCategory = 'wellness' | 'work' | 'meal' | 'self-care' | 'home';

export interface ScheduleBlock {
  id: string;
  time: string; // 'HH:mm'
  title: string;
  durationMin: number;
  category: ScheduleCategory;
}

export interface Supplement {
  id: string;
  name: string;
  detail: string; // e.g. '1 softgel · with food'
}

export interface Habit {
  id: string;
  name: string;
}

export interface Templates {
  schedule: ScheduleBlock[];
  supplements: Supplement[];
  habits: Habit[];
}

/* ---------- Skin & hair routines ---------- */

export type RoutineSlot = 'morning' | 'night' | 'hair';

export interface RoutineStep {
  id: string;
  name: string;
  product?: string;
  note?: string;
}

export type Routine = Record<RoutineSlot, RoutineStep[]>;

/* ---------- Products ---------- */

export type ProductCategory =
  | 'Cleansers'
  | 'Exfoliants'
  | 'Serums'
  | 'Moisturizers'
  | 'Sunscreen'
  | 'Treatments'
  | 'Hair care';

export type ProductStatus = 'have' | 'buy';

export interface Product {
  id: string;
  name: string;
  brand: string;
  category: ProductCategory;
  status: ProductStatus;
}

/* ---------- Groceries & meals ---------- */

export type GroceryCategory = 'Produce' | 'Protein' | 'Dairy' | 'Pantry' | 'Frozen' | 'Household';

export interface GroceryItem {
  id: string;
  name: string;
  qty: string;
  category: GroceryCategory;
  done: boolean;
}

export type MealSlot = 'breakfast' | 'lunch' | 'snack' | 'dinner';

/** Index 0 = Monday … 6 = Sunday. A repeating weekly template. */
export type MealPlan = Record<MealSlot, string>[];

/* ---------- Money ---------- */

export type BillCategory = 'Housing' | 'Utilities' | 'Internet & phone' | 'Subscriptions' | 'Insurance' | 'Health';

export type CurrencyCode = 'INR' | 'USD' | 'EUR' | 'GBP' | 'CAD';

export interface Bill {
  id: string;
  name: string;
  amount: number;
  /** Currency the bill is charged in; totals convert it to prefs.displayCurrency. */
  currency: CurrencyCode;
  cadence: 'monthly' | 'yearly';
  dueDay: number; // 1–31 (clamped to month length)
  dueMonth?: number; // 1–12, yearly bills only
  category: BillCategory;
  autopay: boolean;
  /** Occurrence dates (ISODate) that have been paid. */
  paidCycles: ISODate[];
}

export type SpendCategory = 'Groceries' | 'Dining' | 'Transport' | 'Shopping' | 'Wellness' | 'Other';

export interface SpendEntry {
  id: string;
  date: ISODate;
  amount: number;
  currency: CurrencyCode;
  label: string;
  category: SpendCategory;
}

/* ---------- Calendar ---------- */

export type EventKind = 'appointment' | 'event' | 'reminder';

export interface CalendarEvent {
  id: string;
  date: ISODate;
  time?: string; // 'HH:mm'
  title: string;
  kind: EventKind;
}

/* ---------- Preferences ---------- */

export type WeightUnit = 'kg' | 'lbs';
export type HeightUnit = 'cm' | 'ftin';
/** 'auto' turns the floral theme on when the body profile says Female. */
/** Auto, the light themes, and the glass themes (deep colour canvas, frosted cards). */
export type ThemeMode = 'auto' | 'classic' | 'floral' | 'fuchsia' | 'ocean' | 'emerald' | 'violet' | 'sunset';

export interface Prefs {
  reduceMotion: boolean;
  waterGoal: number; // glasses
  readingGoal: number; // minutes
  /** Daily spending budget, stored in its own currency so changing display currency converts it. */
  dailySpendBudget: number;
  budgetCurrency: CurrencyCode;
  displayCurrency: CurrencyCode;
  /** Units of each currency per 1 USD (the pivot). Editable in Settings. */
  ratesPerUSD: Record<CurrencyCode, number>;
  ratesUpdatedAt: ISODate;
  weightUnit: WeightUnit;
  heightUnit: HeightUnit;
  theme: ThemeMode;
  /** Soft two-note chime when a reminder fires while the app is open. */
  reminderChime: boolean;
}

/* ---------- Body profile ---------- */

export type Sex = 'male' | 'female';
export type ActivityLevel = 'sedentary' | 'light' | 'moderate' | 'active' | 'very-active';
export type FitnessGoal = 'maintain' | 'fat-loss' | 'lean-gain';
export type BloodGroup = 'A+' | 'A-' | 'B+' | 'B-' | 'AB+' | 'AB-' | 'O+' | 'O-';

/** Optional tape measurements, all in cm. */
export interface BodyMeasurements {
  waistCm?: number;
  hipsCm?: number;
  chestCm?: number;
  armsCm?: number;
}

/** Stored in metric (cm, kg); shown in prefs.heightUnit / prefs.weightUnit (shared with Gym). */
export interface BodyProfile {
  sex: Sex | null;
  age: number | null;
  heightCm: number | null;
  weightKg: number | null;
  goalWeightKg: number | null;
  activity: ActivityLevel;
  goal: FitnessGoal;
  bloodGroup: BloodGroup | null;
  measurements: BodyMeasurements;
  /** Manual overrides for the calculated daily targets. */
  targets: { kcal?: number; protein?: number; waterMl?: number };
}

/* ---------- Nutrition ---------- */

export interface NutritionEntry {
  id: string;
  name: string;
  slot: MealSlot;
  kcal: number;
  protein: number;
  carbs?: number;
  fat?: number;
  fiber?: number;
}

/* ---------- Salah ---------- */

export type PrayerId = 'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha';
export type ExtraPrayerId = 'sunnah' | 'tahajjud' | 'witr';
/** A prayer with no entry is "Not yet". */
export type PrayerStatus = 'on-time' | 'late';

export interface SalahLog {
  prayers: Partial<Record<PrayerId, PrayerStatus>>;
  extras: ExtraPrayerId[];
}

export type CalcMethod =
  | 'MuslimWorldLeague'
  | 'Karachi'
  | 'NorthAmerica'
  | 'Egyptian'
  | 'UmmAlQura'
  | 'Dubai'
  | 'Kuwait'
  | 'Qatar'
  | 'Singapore'
  | 'Turkey'
  | 'Tehran'
  | 'MoonsightingCommittee';

export interface PrayerLocation {
  name: string;
  lat: number;
  lng: number;
}

export interface SalahSettings {
  /** 'auto' calculates from the location (offline); without a location it falls back to manual times. */
  mode: 'auto' | 'manual';
  location: PrayerLocation | null;
  method: CalcMethod;
  asr: 'standard' | 'hanafi';
  manualTimes: Record<PrayerId, string>; // 'HH:mm'
}

/* ---------- Cycle ---------- */

export type FlowLevel = 'none' | 'light' | 'medium' | 'heavy';
export type CrampLevel = 'none' | 'mild' | 'moderate' | 'strong';
export type CycleMood = 'calm' | 'happy' | 'energetic' | 'irritable' | 'low' | 'anxious';

export interface CycleDayLog {
  flow?: FlowLevel;
  cramps?: CrampLevel;
  mood?: CycleMood;
  spotting?: boolean;
}

export interface CycleData {
  lastPeriodStart: ISODate | null;
  /** Average cycle length in days, 21–40. */
  cycleLength: number;
  /** Average period length in days, 2–10. */
  periodLength: number;
  /** Earlier logged period starts, newest first (kept for the calendar strip). */
  pastStarts: ISODate[];
  logs: Record<ISODate, CycleDayLog>;
}

/* ---------- Reminders ---------- */

interface RuleBase {
  id: string;
  enabled: boolean;
}
export interface SalahRule extends RuleBase {
  kind: 'salah';
  prayer: PrayerId;
  /** Minutes before the prayer time (0 = at the time). */
  offsetMin: number;
}
export interface CycleRule extends RuleBase {
  kind: 'cycle';
  event: 'period' | 'ovulation';
  /** Days before the expected date (0 = on the day). */
  daysBefore: number;
  time: string; // 'HH:mm'
}
export interface CustomRule extends RuleBase {
  kind: 'custom';
  title: string;
  body: string;
  time: string; // 'HH:mm'
  /** Weekdays it repeats on, 0 = Monday … 6 = Sunday. */
  days: number[];
}
export type NotificationRule = SalahRule | CycleRule | CustomRule;

/* ---------- Gym ---------- */

export type ExerciseKind = 'strength' | 'cardio' | 'mobility';

export type MuscleGroup =
  | 'Chest'
  | 'Back'
  | 'Shoulders'
  | 'Arms'
  | 'Legs'
  | 'Glutes'
  | 'Core'
  | 'Cardio'
  | 'Mobility';

export interface Exercise {
  id: string;
  name: string;
  kind: ExerciseKind;
  muscle: MuscleGroup;
  /** Strength: false for bodyweight moves (no load column). */
  weighted?: boolean;
  equipment?: string;
}

export interface IntervalConfig {
  workSec: number;
  restSec: number;
  rounds: number;
}

/** One exercise slot in a split template, with its targets. */
export interface SplitItem {
  id: string;
  exerciseId: string;
  sets?: number;
  reps?: string; // '8–10'
  restSec?: number;
  durationMin?: number;
  interval?: IntervalConfig;
  rounds?: number;
  holdSec?: number;
}

export interface SplitTemplate {
  id: string;
  name: string;
  focus: string;
  tone: Tone;
  items: SplitItem[];
}

export interface StrengthSet {
  id: string;
  reps: number | null;
  loadKg: number | null; // always stored in kg
  done: boolean;
}

export interface WorkoutEntry {
  id: string;
  exerciseId: string;
  restSec: number;
  /* strength */
  sets: StrengthSet[];
  targetReps?: string;
  /* cardio */
  durationMin?: number | null;
  distanceKm?: number | null;
  calories?: number | null;
  interval?: IntervalConfig;
  /* mobility / bodyweight */
  rounds?: number;
  holdSec?: number;
  roundsDone?: number;
  done: boolean;
}

export interface WorkoutSession {
  splitId: string | null; // null: freestyle
  startedAt?: number; // epoch ms
  finishedAt?: number;
  completed: boolean;
  entries: WorkoutEntry[];
  notes: string;
}

/* ---------- Root ---------- */

export interface AppData {
  byDate: Record<ISODate, DayLog>;
  routinesByDayType: Record<DayTypeId, Routine>;
  products: Product[];
  groceryItems: GroceryItem[];
  mealPlan: MealPlan;
  bills: Bill[];
  weeklySpend: SpendEntry[];
  events: CalendarEvent[];
  templates: Templates;
  prefs: Prefs;
  /** Dish name (lower-case) → ingredient lines, used by "Send ingredients to Groceries". */
  recipes: Record<string, string[]>;
  exercises: Exercise[];
  splits: SplitTemplate[];
  /** Index 0 = Monday … 6 = Sunday: a split id, or null for rest. */
  trainingPlan: (string | null)[];
  workouts: Record<ISODate, WorkoutSession>;
  bodyProfile: BodyProfile;
  salahByDate: Record<ISODate, SalahLog>;
  salahSettings: SalahSettings;
  cycleData: CycleData;
  notificationRules: NotificationRule[];
  nutritionEntries: Record<ISODate, NutritionEntry[]>;
}

export type TabId = 'today' | 'calendar' | 'groceries' | 'skin-hair' | 'products' | 'money' | 'gym' | 'salah' | 'body';
