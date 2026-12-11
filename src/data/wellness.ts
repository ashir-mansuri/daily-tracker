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
  FlowLevel,
  ISODate,
  NotificationRule,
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

export function emptyBodyProfile(): BodyProfile {
  return {
    sex: null,
    age: null,
    heightCm: null,
    weightKg: null,
    goalWeightKg: null,
    activity: 'moderate',
    bloodGroup: null,
    measurements: {},
  };
}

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
      body: 'Log your weight and measurements in Wellness.',
      time: '09:00',
      days: [6],
    },
  ];
}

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
    bloodGroup: 'B+',
    measurements: { waistCm: 72, hipsCm: 96, chestCm: 86, armsCm: 27 },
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

  return { bodyProfile, salahByDate, salahSettings, cycleData, notificationRules };
}
