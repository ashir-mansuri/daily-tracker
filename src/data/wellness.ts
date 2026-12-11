import { addDays } from '../lib/date';
import type {
  ActivityLevel,
  BloodGroup,
  BodyProfile,
  CalcMethod,
  CrampLevel,
  CycleData,
  CycleMood,
  ExtraPrayerId,
  FitnessGoal,
  FlowLevel,
  HealthLog,
  ISODate,
  MealSlot,
  NotificationRule,
  NutritionEntry,
  PrayerId,
  PrayerLocation,
  SalahLog,
  SalahSettings,
} from '../types';

/* ---------- Salah ---------- */

export const PRAYERS: { id: PrayerId; label: string; arabic: string }[] = [
  { id: 'fajr', label: 'Fajr', arabic: 'الفجر' },
  { id: 'dhuhr', label: 'Dhuhr', arabic: 'الظهر' },
  { id: 'asr', label: 'Asr', arabic: 'العصر' },
  { id: 'maghrib', label: 'Maghrib', arabic: 'المغرب' },
  { id: 'isha', label: 'Isha', arabic: 'العشاء' },
];
export const PRAYER_IDS = PRAYERS.map((p) => p.id);
export const PRAYER_LABEL = Object.fromEntries(PRAYERS.map((p) => [p.id, p.label])) as Record<PrayerId, string>;

export const EXTRA_PRAYERS: { id: ExtraPrayerId; label: string; hint: string }[] = [
  { id: 'sunnah', label: 'Sunnah', hint: 'Rawatib with the fard prayers' },
  { id: 'tahajjud', label: 'Tahajjud', hint: 'Night prayer, best in the last third' },
  { id: 'witr', label: 'Witr', hint: 'After Isha, before Fajr' },
];
export const EXTRA_IDS = EXTRA_PRAYERS.map((e) => e.id);

/** Calculation methods offered (adhan's presets). */
export const CALC_METHODS: { id: CalcMethod; label: string }[] = [
  { id: 'Karachi', label: 'University of Islamic Sciences, Karachi' },
  { id: 'MuslimWorldLeague', label: 'Muslim World League' },
  { id: 'NorthAmerica', label: 'ISNA (North America)' },
  { id: 'Egyptian', label: 'Egyptian General Authority' },
  { id: 'UmmAlQura', label: 'Umm al-Qura, Makkah' },
  { id: 'Dubai', label: 'Dubai' },
  { id: 'Kuwait', label: 'Kuwait' },
  { id: 'Qatar', label: 'Qatar' },
  { id: 'Singapore', label: 'Singapore, Malaysia, Indonesia' },
  { id: 'Turkey', label: 'Diyanet, Turkey' },
  { id: 'Tehran', label: 'Institute of Geophysics, Tehran' },
  { id: 'MoonsightingCommittee', label: 'Moonsighting Committee' },
];
export const CALC_METHOD_IDS = CALC_METHODS.map((m) => m.id);

/** Built-in cities so auto times work offline; each suggests a common local method. */
export const CITIES: (PrayerLocation & { method: CalcMethod })[] = [
  { name: 'Mumbai', lat: 19.076, lng: 72.8777, method: 'Karachi' },
  { name: 'Delhi', lat: 28.6139, lng: 77.209, method: 'Karachi' },
  { name: 'Hyderabad', lat: 17.385, lng: 78.4867, method: 'Karachi' },
  { name: 'Bengaluru', lat: 12.9716, lng: 77.5946, method: 'Karachi' },
  { name: 'Chennai', lat: 13.0827, lng: 80.2707, method: 'Karachi' },
  { name: 'Kolkata', lat: 22.5726, lng: 88.3639, method: 'Karachi' },
  { name: 'Lucknow', lat: 26.8467, lng: 80.9462, method: 'Karachi' },
  { name: 'Ahmedabad', lat: 23.0225, lng: 72.5714, method: 'Karachi' },
  { name: 'Pune', lat: 18.5204, lng: 73.8567, method: 'Karachi' },
  { name: 'Srinagar', lat: 34.0837, lng: 74.7973, method: 'Karachi' },
  { name: 'Kozhikode', lat: 11.2588, lng: 75.7804, method: 'Karachi' },
  { name: 'Karachi', lat: 24.8607, lng: 67.0011, method: 'Karachi' },
  { name: 'Lahore', lat: 31.5204, lng: 74.3587, method: 'Karachi' },
  { name: 'Islamabad', lat: 33.6844, lng: 73.0479, method: 'Karachi' },
  { name: 'Dhaka', lat: 23.8103, lng: 90.4125, method: 'Karachi' },
  { name: 'Makkah', lat: 21.3891, lng: 39.8579, method: 'UmmAlQura' },
  { name: 'Madinah', lat: 24.5247, lng: 39.5692, method: 'UmmAlQura' },
  { name: 'Riyadh', lat: 24.7136, lng: 46.6753, method: 'UmmAlQura' },
  { name: 'Jeddah', lat: 21.4858, lng: 39.1925, method: 'UmmAlQura' },
  { name: 'Dubai', lat: 25.2048, lng: 55.2708, method: 'Dubai' },
  { name: 'Abu Dhabi', lat: 24.4539, lng: 54.3773, method: 'Dubai' },
  { name: 'Doha', lat: 25.2854, lng: 51.531, method: 'Qatar' },
  { name: 'Kuwait City', lat: 29.3759, lng: 47.9774, method: 'Kuwait' },
  { name: 'Muscat', lat: 23.588, lng: 58.3829, method: 'MuslimWorldLeague' },
  { name: 'Manama', lat: 26.2285, lng: 50.586, method: 'MuslimWorldLeague' },
  { name: 'Amman', lat: 31.9454, lng: 35.9284, method: 'MuslimWorldLeague' },
  { name: 'Baghdad', lat: 33.3152, lng: 44.3661, method: 'MuslimWorldLeague' },
  { name: 'Cairo', lat: 30.0444, lng: 31.2357, method: 'Egyptian' },
  { name: 'Istanbul', lat: 41.0082, lng: 28.9784, method: 'Turkey' },
  { name: 'Tehran', lat: 35.6892, lng: 51.389, method: 'Tehran' },
  { name: 'Jakarta', lat: -6.2088, lng: 106.8456, method: 'Singapore' },
  { name: 'Kuala Lumpur', lat: 3.139, lng: 101.6869, method: 'Singapore' },
  { name: 'Singapore', lat: 1.3521, lng: 103.8198, method: 'Singapore' },
  { name: 'Lagos', lat: 6.5244, lng: 3.3792, method: 'MuslimWorldLeague' },
  { name: 'Nairobi', lat: -1.2921, lng: 36.8219, method: 'MuslimWorldLeague' },
  { name: 'Casablanca', lat: 33.5731, lng: -7.5898, method: 'MuslimWorldLeague' },
  { name: 'Johannesburg', lat: -26.2041, lng: 28.0473, method: 'MuslimWorldLeague' },
  { name: 'London', lat: 51.5074, lng: -0.1278, method: 'MoonsightingCommittee' },
  { name: 'Birmingham', lat: 52.4862, lng: -1.8904, method: 'MoonsightingCommittee' },
  { name: 'Paris', lat: 48.8566, lng: 2.3522, method: 'MuslimWorldLeague' },
  { name: 'Berlin', lat: 52.52, lng: 13.405, method: 'MuslimWorldLeague' },
  { name: 'Amsterdam', lat: 52.3676, lng: 4.9041, method: 'MuslimWorldLeague' },
  { name: 'New York', lat: 40.7128, lng: -74.006, method: 'NorthAmerica' },
  { name: 'Toronto', lat: 43.6532, lng: -79.3832, method: 'NorthAmerica' },
  { name: 'Chicago', lat: 41.8781, lng: -87.6298, method: 'NorthAmerica' },
  { name: 'Houston', lat: 29.7604, lng: -95.3698, method: 'NorthAmerica' },
  { name: 'Los Angeles', lat: 34.0522, lng: -118.2437, method: 'NorthAmerica' },
  { name: 'Sydney', lat: -33.8688, lng: 151.2093, method: 'MuslimWorldLeague' },
  { name: 'Melbourne', lat: -37.8136, lng: 144.9631, method: 'MuslimWorldLeague' },
];

export function defaultSalahSettings(): SalahSettings {
  return {
    mode: 'auto',
    location: null,
    method: 'MuslimWorldLeague',
    asr: 'standard',
    manualTimes: { fajr: '05:30', dhuhr: '12:45', asr: '16:00', maghrib: '18:05', isha: '19:30' },
  };
}

export const emptySalahLog = (): SalahLog => ({ prayers: {}, extras: [] });

/* ---------- Body ---------- */

export const ACTIVITY_LEVELS: { id: ActivityLevel; label: string; hint: string; factor: number; extraWaterMl: number }[] = [
  { id: 'sedentary', label: 'Sedentary', hint: 'Desk-based, little exercise', factor: 1.2, extraWaterMl: 0 },
  { id: 'light', label: 'Light', hint: 'Exercise 1–3 days a week', factor: 1.375, extraWaterMl: 250 },
  { id: 'moderate', label: 'Moderate', hint: 'Exercise 3–5 days a week', factor: 1.55, extraWaterMl: 500 },
  { id: 'active', label: 'Active', hint: 'Hard exercise 6–7 days a week', factor: 1.725, extraWaterMl: 750 },
  { id: 'very-active', label: 'Very active', hint: 'Physical job or twice-a-day training', factor: 1.9, extraWaterMl: 1000 },
];
export const ACTIVITY_IDS = ACTIVITY_LEVELS.map((a) => a.id);

export const BLOOD_GROUPS: BloodGroup[] = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];

/**
 * Goals: calories relative to maintenance, protein in g per kg of reference
 * body weight (goal weight when losing toward one, otherwise current).
 */
export const GOALS: { id: FitnessGoal; label: string; hint: string; kcalDelta: number; proteinPerKg: number }[] = [
  { id: 'maintain', label: 'Maintain', hint: 'Keep weight steady', kcalDelta: 0, proteinPerKg: 1.6 },
  { id: 'fat-loss', label: 'Fat loss', hint: 'About 500 kcal under maintenance', kcalDelta: -500, proteinPerKg: 2.0 },
  { id: 'lean-gain', label: 'Lean gain / Recomp', hint: 'Small surplus, high protein', kcalDelta: 250, proteinPerKg: 1.8 },
];
export const GOAL_IDS = GOALS.map((g) => g.id);

export function emptyBodyProfile(): BodyProfile {
  return {
    sex: null,
    age: null,
    heightCm: null,
    weightKg: null,
    goalWeightKg: null,
    activity: 'moderate',
    goal: 'maintain',
    bloodGroup: null,
    measurements: {},
    targets: {},
  };
}

/* ---------- Health factors ---------- */

/** 1–5 scales, each with its own words so the numbers are never the only cue. */
export const HEALTH_SCALES: { key: 'sleepQuality' | 'soreness' | 'stress' | 'readiness'; label: string; words: [string, string, string, string, string] }[] = [
  { key: 'sleepQuality', label: 'Sleep quality', words: ['Poor', 'Restless', 'Okay', 'Good', 'Great'] },
  { key: 'readiness', label: 'Readiness', words: ['Drained', 'Low', 'Okay', 'Ready', 'Charged'] },
  { key: 'soreness', label: 'Soreness', words: ['None', 'Light', 'Some', 'Sore', 'Very sore'] },
  { key: 'stress', label: 'Stress', words: ['Calm', 'Low', 'Some', 'High', 'Very high'] },
];

/* ---------- Cycle ---------- */

export const FLOW_LEVELS: { id: FlowLevel; label: string }[] = [
  { id: 'none', label: 'None' },
  { id: 'light', label: 'Light' },
  { id: 'medium', label: 'Medium' },
  { id: 'heavy', label: 'Heavy' },
];
export const CRAMP_LEVELS: { id: CrampLevel; label: string }[] = [
  { id: 'none', label: 'None' },
  { id: 'mild', label: 'Mild' },
  { id: 'moderate', label: 'Moderate' },
  { id: 'strong', label: 'Strong' },
];
export const CYCLE_MOODS: { id: CycleMood; label: string }[] = [
  { id: 'calm', label: 'Calm' },
  { id: 'happy', label: 'Happy' },
  { id: 'energetic', label: 'Energetic' },
  { id: 'irritable', label: 'Irritable' },
  { id: 'low', label: 'Low' },
  { id: 'anxious', label: 'Anxious' },
];

export const CYCLE_LIMITS = { cycle: [21, 40], period: [2, 10] } as const;

export function emptyCycleData(): CycleData {
  return { lastPeriodStart: null, cycleLength: 28, periodLength: 5, pastStarts: [], logs: {} };
}

/* ---------- Reminders ---------- */

/** The starter set: one rule per prayer, two cycle reminders, two custom check-ins. All off until you turn them on. */
export function defaultNotificationRules(): NotificationRule[] {
  return [
    ...PRAYER_IDS.map((prayer): NotificationRule => ({ id: `rem-${prayer}`, kind: 'salah', enabled: false, prayer, offsetMin: 10 })),
    { id: 'rem-period', kind: 'cycle', enabled: false, event: 'period', daysBefore: 2, time: '09:00' },
    { id: 'rem-ovulation', kind: 'cycle', enabled: false, event: 'ovulation', daysBefore: 0, time: '09:00' },
    {
      id: 'rem-water',
      kind: 'custom',
      enabled: false,
      title: 'Hydration check',
      body: 'Time for a glass of water.',
      time: '11:00',
      days: [0, 1, 2, 3, 4, 5, 6],
    },
    {
      id: 'rem-checkin',
      kind: 'custom',
      enabled: false,
      title: 'Body check-in',
      body: 'Log your weight and measurements in Body.',
      time: '09:00',
      days: [6],
    },
    {
      id: 'rem-meals',
      kind: 'custom',
      enabled: false,
      title: 'Log your meals',
      body: 'Add today’s food so calories and protein stay accurate.',
      time: '20:30',
      days: [0, 1, 2, 3, 4, 5, 6],
    },
    {
      id: 'rem-health',
      kind: 'custom',
      enabled: false,
      title: 'Health check-in',
      body: 'Sleep, soreness, stress and readiness take ten seconds.',
      time: '10:00',
      days: [0, 1, 2, 3, 4, 5, 6],
    },
  ];
}

/** One-tap presets for a new custom reminder. */
export const REMINDER_PRESETS: { title: string; body: string; time: string }[] = [
  { title: 'Hydration check', body: 'Time for a glass of water.', time: '11:00' },
  { title: 'Log your meals', body: 'Add today’s food so calories and protein stay accurate.', time: '20:30' },
  { title: 'Health check-in', body: 'Sleep, soreness, stress and readiness take ten seconds.', time: '10:00' },
];

/* ---------- Sample ---------- */

/** A realistic week: profile, Salah logs with a couple of late prayers, and a cycle on day 12 of 28. */
export function sampleWellness(today: ISODate) {
  const bodyProfile: BodyProfile = {
    sex: 'female',
    age: 29,
    heightCm: 163,
    weightKg: 61.5,
    goalWeightKg: 58,
    activity: 'moderate',
    goal: 'fat-loss',
    bloodGroup: 'B+',
    measurements: { waistCm: 72, hipsCm: 96, chestCm: 86, armsCm: 27 },
    targets: {},
  };

  const salahByDate: Record<ISODate, SalahLog> = {};
  const patterns: SalahLog[] = [
    { prayers: { fajr: 'on-time', dhuhr: 'on-time', asr: 'on-time', maghrib: 'on-time', isha: 'on-time' }, extras: ['sunnah', 'witr'] },
    { prayers: { fajr: 'late', dhuhr: 'on-time', asr: 'on-time', maghrib: 'on-time', isha: 'on-time' }, extras: ['witr'] },
    { prayers: { fajr: 'on-time', dhuhr: 'on-time', asr: 'late', maghrib: 'on-time', isha: 'on-time' }, extras: ['sunnah', 'witr'] },
    { prayers: { fajr: 'on-time', dhuhr: 'on-time', asr: 'on-time', maghrib: 'on-time', isha: 'on-time' }, extras: ['sunnah', 'tahajjud', 'witr'] },
    { prayers: { fajr: 'on-time', dhuhr: 'on-time', asr: 'on-time', maghrib: 'on-time', isha: 'on-time' }, extras: ['witr'] },
    { prayers: { fajr: 'on-time', dhuhr: 'late', asr: 'on-time', maghrib: 'on-time', isha: 'on-time' }, extras: ['sunnah', 'witr'] },
    { prayers: { fajr: 'on-time', dhuhr: 'on-time', asr: 'on-time', maghrib: 'on-time', isha: 'on-time' }, extras: ['sunnah', 'witr'] },
  ];
  patterns.forEach((p, i) => {
    salahByDate[addDays(today, -(i + 1))] = structuredClone(p);
  });
  salahByDate[today] = { prayers: { fajr: 'on-time', dhuhr: 'on-time' }, extras: ['sunnah'] };

  const lastPeriodStart = addDays(today, -11); // today is cycle day 12 of 28
  const logs: CycleData['logs'] = {
    [addDays(lastPeriodStart, 0)]: { flow: 'medium', cramps: 'moderate', mood: 'low' },
    [addDays(lastPeriodStart, 1)]: { flow: 'heavy', cramps: 'strong', mood: 'irritable' },
    [addDays(lastPeriodStart, 2)]: { flow: 'medium', cramps: 'mild', mood: 'calm' },
    [addDays(lastPeriodStart, 3)]: { flow: 'light', cramps: 'none', mood: 'calm' },
    [addDays(lastPeriodStart, 4)]: { flow: 'light', spotting: true, mood: 'happy' },
    [addDays(today, -1)]: { flow: 'none', mood: 'energetic' },
    [today]: { flow: 'none', cramps: 'none', mood: 'happy' },
  };
  const cycleData: CycleData = {
    lastPeriodStart,
    cycleLength: 28,
    periodLength: 5,
    pastStarts: [addDays(lastPeriodStart, -29), addDays(lastPeriodStart, -57)],
    logs,
  };

  const notificationRules = defaultNotificationRules().map((r) =>
    r.kind === 'salah' || r.id === 'rem-period' || r.id === 'rem-ovulation' || r.id === 'rem-water' ? { ...r, enabled: true } : r,
  );

  const mumbai = CITIES[0];
  const salahSettings: SalahSettings = {
    ...defaultSalahSettings(),
    mode: 'auto',
    location: { name: mumbai.name, lat: mumbai.lat, lng: mumbai.lng },
    method: 'Karachi',
    asr: 'hanafi',
  };

  return { bodyProfile, salahByDate, salahSettings, cycleData, notificationRules, nutritionEntries: sampleNutrition(today), health: sampleHealth(today) };
}

/* ---------- Sample nutrition & health ---------- */

/** Rough per-serving estimates for the sample meal plan's dishes. */
const DISH_MACROS: Record<string, [kcal: number, protein: number, carbs: number, fat: number, fiber: number]> = {
  'Overnight oats & berries': [350, 14, 55, 9, 8],
  'Besan chilla': [280, 14, 30, 11, 6],
  'Greek yogurt parfait': [300, 20, 38, 7, 4],
  'Poha with peanuts': [330, 9, 52, 10, 4],
  'Masala omelette & toast': [340, 20, 26, 17, 3],
  'Banana pancakes': [420, 12, 68, 11, 4],
  'Idli & sambar': [320, 12, 58, 4, 7],
  'Dal, rice & kachumber': [520, 18, 86, 10, 10],
  'Quinoa veggie bowl': [480, 17, 62, 17, 11],
  'Leftover palak dal': [430, 20, 55, 13, 12],
  'Egg salad sandwich': [410, 21, 36, 19, 4],
  'Rajma bowl': [520, 21, 82, 11, 15],
  'Brunch out': [650, 22, 70, 30, 6],
  'Moong dal khichdi': [450, 17, 72, 9, 9],
  'Apple + peanut butter': [270, 7, 28, 16, 6],
  'Roasted chana': [180, 10, 27, 3, 8],
  'Banana smoothie': [260, 10, 44, 5, 3],
  'Trail mix': [240, 7, 18, 16, 3],
  'Fruit chaat': [150, 2, 36, 1, 6],
  Makhana: [140, 5, 22, 3, 2],
  'Paneer tikka wraps': [560, 30, 52, 25, 7],
  'Palak dal & rotis': [520, 22, 74, 14, 13],
  'Veg pulao & raita': [540, 14, 86, 15, 6],
  'Rajma chawal': [560, 20, 92, 11, 14],
  'Pasta primavera': [580, 18, 86, 18, 8],
  'Homemade pizza': [720, 30, 82, 30, 5],
  'Soup + meal prep': [380, 22, 40, 12, 8],
};
const PLAN: Record<MealSlot, string>[] = [
  { breakfast: 'Overnight oats & berries', lunch: 'Dal, rice & kachumber', snack: 'Apple + peanut butter', dinner: 'Paneer tikka wraps' },
  { breakfast: 'Besan chilla', lunch: 'Quinoa veggie bowl', snack: 'Roasted chana', dinner: 'Palak dal & rotis' },
  { breakfast: 'Greek yogurt parfait', lunch: 'Leftover palak dal', snack: 'Banana smoothie', dinner: 'Veg pulao & raita' },
  { breakfast: 'Poha with peanuts', lunch: 'Egg salad sandwich', snack: 'Trail mix', dinner: 'Rajma chawal' },
  { breakfast: 'Masala omelette & toast', lunch: 'Rajma bowl', snack: 'Fruit chaat', dinner: 'Pasta primavera' },
  { breakfast: 'Banana pancakes', lunch: 'Brunch out', snack: '', dinner: 'Homemade pizza' },
  { breakfast: 'Idli & sambar', lunch: 'Moong dal khichdi', snack: 'Makhana', dinner: 'Soup + meal prep' },
];

function entry(id: string, name: string, slot: MealSlot, m: [number, number, number, number, number]): NutritionEntry {
  return { id, name, slot, kcal: m[0], protein: m[1], carbs: m[2], fat: m[3], fiber: m[4] };
}

/** Six full days of the meal plan (with chai and a protein shake on some), and today up to lunch. */
function sampleNutrition(today: ISODate): Record<ISODate, NutritionEntry[]> {
  const out: Record<ISODate, NutritionEntry[]> = {};
  const wd = (iso: ISODate) => (new Date(`${iso}T12:00:00`).getDay() + 6) % 7;
  for (let i = 6; i >= 0; i--) {
    const d = addDays(today, -i);
    const plan = PLAN[wd(d)];
    const list: NutritionEntry[] = [];
    const slots: MealSlot[] = i === 0 ? ['breakfast', 'lunch'] : ['breakfast', 'lunch', 'snack', 'dinner'];
    for (const slot of slots) {
      const name = plan[slot];
      if (name && DISH_MACROS[name]) list.push(entry(`food-${d}-${slot}`, name, slot, DISH_MACROS[name]));
    }
    list.push(entry(`food-${d}-chai`, 'Masala chai', 'snack', [90, 3, 12, 3, 0]));
    if (i % 2 === 1) list.push(entry(`food-${d}-whey`, 'Whey protein shake', 'snack', [130, 24, 4, 2, 1]));
    out[d] = list;
  }
  return out;
}

function sampleHealth(today: ISODate): Record<ISODate, HealthLog> {
  const rows: [number, number, number, number, number, number, number][] = [
    // sleepHours, sleepQuality, soreness, stress, readiness, restingHr, steps
    [8, 5, 1, 2, 5, 61, 11200],
    [7.5, 4, 2, 3, 4, 63, 7800],
    [6, 2, 3, 4, 2, 66, 4300],
    [7, 4, 1, 2, 4, 60, 9100],
    [8, 5, 2, 2, 4, 61, 10500],
    [6.5, 3, 3, 3, 3, 64, 6400],
    [7.5, 4, 2, 2, 4, 62, 8200],
  ];
  const out: Record<ISODate, HealthLog> = {};
  rows.forEach(([sleepHours, sleepQuality, soreness, stress, readiness, restingHr, steps], i) => {
    out[addDays(today, -(i + 1))] = { sleepHours, sleepQuality, soreness, stress, readiness, restingHr, steps };
  });
  out[today] = { sleepHours: 7.5, sleepQuality: 4, soreness: 2, stress: 2, readiness: 4, restingHr: 61, steps: 5400 };
  return out;
}
