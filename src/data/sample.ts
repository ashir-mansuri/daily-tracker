import { DEFAULT_RATES_DATE, DEFAULT_RATES_PER_USD } from '../lib/currency';
import { cycleDayType } from '../lib/cycle';
import { addDays, daysBetween, startOfWeek, toISO } from '../lib/date';
import type { AppData, Bill, CalendarEvent, DayLog, DayTypeId, ISODate, Routine, SpendEntry, Templates } from '../types';
import { EXERCISES, SPLITS, TRAINING_PLAN, sampleWorkouts } from './gymLibrary';
import { defaultNotificationRules, defaultSalahSettings, emptyBodyProfile, emptyCycleData, sampleWellness } from './wellness';

/**
 * Realistic sample data, built relative to "today" so it always looks current.
 * Load it any time from Settings → Load sample data.
 */

export const DEFAULT_PREFS: AppData['prefs'] = {
  reduceMotion: false,
  waterGoal: 8,
  readingGoal: 30,
  dailySpendBudget: 1500,
  budgetCurrency: 'INR',
  displayCurrency: 'INR',
  ratesPerUSD: { ...DEFAULT_RATES_PER_USD },
  ratesUpdatedAt: DEFAULT_RATES_DATE,
  weightUnit: 'kg',
  heightUnit: 'cm',
  theme: 'auto',
  reminderChime: false,
};

/** Wellness slices for a clean slate. */
export function wellnessDefaults(): Pick<AppData, 'bodyProfile' | 'salahByDate' | 'salahSettings' | 'cycleData' | 'notificationRules' | 'nutritionEntries'> {
  return {
    bodyProfile: emptyBodyProfile(),
    salahByDate: {},
    salahSettings: defaultSalahSettings(),
    cycleData: emptyCycleData(),
    notificationRules: defaultNotificationRules(),
    nutritionEntries: {},
  };
}

/** Gym library and split templates survive "Clear all data"; logged workouts do not. */
export function gymDefaults(): Pick<AppData, 'exercises' | 'splits' | 'trainingPlan' | 'workouts'> {
  return {
    exercises: structuredClone(EXERCISES),
    splits: structuredClone(SPLITS),
    trainingPlan: [...TRAINING_PLAN],
    workouts: {},
  };
}

export const emptyRoutine = (): Routine => ({ morning: [], night: [], hair: [] });

export function emptyDayLog(): DayLog {
  return {
    scheduleDone: [],
    routineDone: [],
    supplementsTaken: [],
    habitsDone: [],
    water: 0,
    readingMin: 0,
    intentions: [],
    notes: '',
  };
}

/** A clean slate: no lists, empty routines, default goals. */
export function createEmptyData(): AppData {
  return {
    byDate: {},
    routinesByDayType: {
      exfoliate: emptyRoutine(),
      retinoid: emptyRoutine(),
      recovery: emptyRoutine(),
      wash: emptyRoutine(),
    },
    products: [],
    groceryItems: [],
    mealPlan: Array.from({ length: 7 }, () => ({ breakfast: '', lunch: '', snack: '', dinner: '' })),
    bills: [],
    weeklySpend: [],
    events: [],
    templates: { schedule: [], supplements: [], habits: [] },
    prefs: { ...DEFAULT_PREFS },
    recipes: {},
    ...gymDefaults(),
    ...wellnessDefaults(),
  };
}

const templates: Templates = {
  schedule: [
    { id: 'blk-wake', time: '06:30', title: 'Wake up, glass of water', durationMin: 10, category: 'wellness' },
    { id: 'blk-am-skin', time: '06:45', title: 'Morning skincare', durationMin: 10, category: 'self-care' },
    { id: 'blk-yoga', time: '07:00', title: 'Yoga & mobility', durationMin: 30, category: 'wellness' },
    { id: 'blk-breakfast', time: '07:45', title: 'Breakfast', durationMin: 20, category: 'meal' },
    { id: 'blk-deep', time: '08:30', title: 'Deep work block', durationMin: 120, category: 'work' },
    { id: 'blk-walk', time: '11:00', title: 'Walk + sunlight', durationMin: 15, category: 'wellness' },
    { id: 'blk-lunch', time: '13:00', title: 'Lunch away from desk', durationMin: 30, category: 'meal' },
    { id: 'blk-admin', time: '14:00', title: 'Meetings & admin', durationMin: 90, category: 'work' },
    { id: 'blk-errands', time: '17:30', title: 'Errands / groceries', durationMin: 45, category: 'home' },
    { id: 'blk-dinner', time: '19:30', title: 'Cook & dinner', durationMin: 45, category: 'meal' },
    { id: 'blk-pm-skin', time: '21:30', title: 'Night skincare + read', durationMin: 30, category: 'self-care' },
    { id: 'blk-sleep', time: '22:30', title: 'Lights out', durationMin: 480, category: 'wellness' },
  ],
  supplements: [
    { id: 'sup-d3', name: 'Vitamin D3', detail: '1 capsule · morning' },
    { id: 'sup-omega', name: 'Omega-3', detail: '1 softgel · with food' },
    { id: 'sup-b12', name: 'B12', detail: '1 tablet · morning' },
    { id: 'sup-mag', name: 'Magnesium', detail: '1 capsule · bedtime' },
  ],
  habits: [
    { id: 'hab-steps', name: '8k steps' },
    { id: 'hab-nophone', name: 'No phone first hour' },
    { id: 'hab-stretch', name: 'Stretch 10 min' },
    { id: 'hab-journal', name: 'Journal 3 lines' },
    { id: 'hab-floss', name: 'Floss' },
    { id: 'hab-bed', name: 'In bed by 11' },
  ],
};

const routines: Record<DayTypeId, Routine> = {
  exfoliate: {
    morning: [
      { id: 'ex-am-1', name: 'Gentle cleanse', product: 'CeraVe Hydrating Cleanser' },
      { id: 'ex-am-2', name: 'Vitamin C serum', product: 'Klairs Vitamin Drop' },
      { id: 'ex-am-3', name: 'Moisturizer', product: 'CeraVe Moisturising Cream' },
      { id: 'ex-am-4', name: 'Sunscreen', product: 'Beauty of Joseon SPF 50+', note: 'Two finger lengths' },
    ],
    night: [
      { id: 'ex-pm-1', name: 'Cleansing balm', product: 'Banila Co Clean It Zero' },
      { id: 'ex-pm-2', name: 'Gentle cleanse', product: 'CeraVe Hydrating Cleanser' },
      { id: 'ex-pm-3', name: 'BHA exfoliant', product: "Paula's Choice 2% BHA", note: 'Wait 10 min after' },
      { id: 'ex-pm-4', name: 'Moisturizer', product: 'CeraVe Moisturising Cream' },
    ],
    hair: [
      { id: 'ex-h-1', name: 'Scalp massage', note: '3 minutes' },
      { id: 'ex-h-2', name: 'Leave-in on ends', product: 'Moroccanoil Treatment' },
    ],
  },
  retinoid: {
    morning: [
      { id: 'rt-am-1', name: 'Water rinse' },
      { id: 'rt-am-2', name: 'Niacinamide serum', product: 'Minimalist 10% Niacinamide' },
      { id: 'rt-am-3', name: 'Moisturizer', product: 'CeraVe Moisturising Cream' },
      { id: 'rt-am-4', name: 'Sunscreen', product: 'Beauty of Joseon SPF 50+' },
    ],
    night: [
      { id: 'rt-pm-1', name: 'Double cleanse', product: 'Clean It Zero + CeraVe' },
      { id: 'rt-pm-2', name: 'Retinal serum', product: 'Medik8 Crystal Retinal', note: 'Pea-sized, on dry skin' },
      { id: 'rt-pm-3', name: 'Moisturizer', product: 'CeraVe Moisturising Cream' },
      { id: 'rt-pm-4', name: 'Lip mask', product: 'Laneige Lip Sleeping Mask' },
    ],
    hair: [
      { id: 'rt-h-1', name: 'Detangle', note: 'Wide-tooth comb' },
      { id: 'rt-h-2', name: 'Loose braid + silk scrunchie' },
    ],
  },
  recovery: {
    morning: [
      { id: 'rc-am-1', name: 'Water rinse' },
      { id: 'rc-am-2', name: 'Hyaluronic serum', product: 'The Ordinary HA 2% + B5' },
      { id: 'rc-am-3', name: 'Moisturizer', product: 'CeraVe Moisturising Cream' },
      { id: 'rc-am-4', name: 'Sunscreen', product: 'Beauty of Joseon SPF 50+' },
    ],
    night: [
      { id: 'rc-pm-1', name: 'Gentle cleanse', product: 'CeraVe Hydrating Cleanser' },
      { id: 'rc-pm-2', name: 'Hydrating serum', product: 'The Ordinary HA 2% + B5' },
      { id: 'rc-pm-3', name: 'Barrier balm', product: 'La Roche-Posay Cicaplast B5' },
      { id: 'rc-pm-4', name: 'Lip mask', product: 'Laneige Lip Sleeping Mask' },
    ],
    hair: [
      { id: 'rc-h-1', name: 'Scalp serum', product: 'Bringadi oil, light' },
      { id: 'rc-h-2', name: 'Silk bonnet for sleep' },
    ],
  },
  wash: {
    morning: [
      { id: 'ws-am-1', name: 'Gentle cleanse', product: 'CeraVe Hydrating Cleanser' },
      { id: 'ws-am-2', name: 'Niacinamide serum', product: 'Minimalist 10% Niacinamide' },
      { id: 'ws-am-3', name: 'Moisturizer', product: 'CeraVe Moisturising Cream' },
      { id: 'ws-am-4', name: 'Sunscreen', product: 'Beauty of Joseon SPF 50+' },
    ],
    night: [
      { id: 'ws-pm-1', name: 'Double cleanse', product: 'Clean It Zero + CeraVe' },
      { id: 'ws-pm-2', name: 'Hydrating serum', product: 'The Ordinary HA 2% + B5' },
      { id: 'ws-pm-3', name: 'Moisturizer', product: 'CeraVe Moisturising Cream' },
    ],
    hair: [
      { id: 'ws-h-1', name: 'Pre-wash oil', product: 'Kama Bringadi Oil', note: '45 min before' },
      { id: 'ws-h-2', name: 'Shampoo scalp twice', product: 'Olaplex No.4' },
      { id: 'ws-h-3', name: 'Condition mid-lengths', product: 'Olaplex No.5', note: 'Leave 3 min' },
      { id: 'ws-h-4', name: 'Heat protectant', product: 'TRESemmé Heat Defence' },
      { id: 'ws-h-5', name: 'Leave-in + diffuse', product: 'Moroccanoil Treatment' },
    ],
  },
};

const products: AppData['products'] = [
  { id: 'p-1', name: 'Hydrating Cleanser', brand: 'CeraVe', category: 'Cleansers', status: 'have' },
  { id: 'p-2', name: 'Clean It Zero Balm', brand: 'Banila Co', category: 'Cleansers', status: 'have' },
  { id: 'p-3', name: 'Low pH Good Morning Gel Cleanser', brand: 'COSRX', category: 'Cleansers', status: 'buy' },
  { id: 'p-4', name: '2% BHA Liquid Exfoliant', brand: "Paula's Choice", category: 'Exfoliants', status: 'have' },
  { id: 'p-5', name: 'Glycolic Acid 7% Toner', brand: 'The Ordinary', category: 'Exfoliants', status: 'buy' },
  { id: 'p-6', name: '10% Niacinamide Serum', brand: 'Minimalist', category: 'Serums', status: 'have' },
  { id: 'p-7', name: 'Freshly Juiced Vitamin Drop', brand: 'Klairs', category: 'Serums', status: 'have' },
  { id: 'p-8', name: 'Hyaluronic Acid 2% + B5', brand: 'The Ordinary', category: 'Serums', status: 'have' },
  { id: 'p-9', name: 'Crystal Retinal 3', brand: 'Medik8', category: 'Serums', status: 'buy' },
  { id: 'p-10', name: 'Moisturising Cream', brand: 'CeraVe', category: 'Moisturizers', status: 'have' },
  { id: 'p-11', name: 'Cicaplast Baume B5', brand: 'La Roche-Posay', category: 'Moisturizers', status: 'have' },
  { id: 'p-12', name: 'Relief Sun SPF 50+', brand: 'Beauty of Joseon', category: 'Sunscreen', status: 'have' },
  { id: 'p-13', name: 'Ultra Matte Dry Touch SPF 50', brand: "Re'equil", category: 'Sunscreen', status: 'buy' },
  { id: 'p-14', name: 'Acne Pimple Master Patch', brand: 'COSRX', category: 'Treatments', status: 'have' },
  { id: 'p-15', name: 'Lip Sleeping Mask', brand: 'Laneige', category: 'Treatments', status: 'have' },
  { id: 'p-16', name: 'Bringadi Hair Oil', brand: 'Kama Ayurveda', category: 'Hair care', status: 'have' },
  { id: 'p-17', name: 'No.4 Bond Maintenance Shampoo', brand: 'Olaplex', category: 'Hair care', status: 'have' },
  { id: 'p-18', name: 'No.5 Bond Maintenance Conditioner', brand: 'Olaplex', category: 'Hair care', status: 'buy' },
  { id: 'p-19', name: 'Moroccanoil Treatment', brand: 'Moroccanoil', category: 'Hair care', status: 'have' },
];

const groceryItems: AppData['groceryItems'] = [
  { id: 'g-1', name: 'Spinach', qty: '2 bunches', category: 'Produce', done: false },
  { id: 'g-2', name: 'Tomatoes', qty: '1 kg', category: 'Produce', done: false },
  { id: 'g-3', name: 'Bananas', qty: '6', category: 'Produce', done: true },
  { id: 'g-4', name: 'Avocados', qty: '2', category: 'Produce', done: false },
  { id: 'g-5', name: 'Paneer', qty: '400 g', category: 'Protein', done: false },
  { id: 'g-6', name: 'Eggs', qty: '12', category: 'Protein', done: true },
  { id: 'g-7', name: 'Greek yogurt', qty: '2 tubs', category: 'Dairy', done: false },
  { id: 'g-8', name: 'Milk', qty: '1 L', category: 'Dairy', done: false },
  { id: 'g-9', name: 'Rolled oats', qty: '1 kg', category: 'Pantry', done: true },
  { id: 'g-10', name: 'Toor dal', qty: '500 g', category: 'Pantry', done: false },
  { id: 'g-11', name: 'Chia seeds', qty: '', category: 'Pantry', done: false },
  { id: 'g-12', name: 'Frozen peas', qty: '500 g', category: 'Frozen', done: false },
  { id: 'g-13', name: 'Dish soap', qty: '', category: 'Household', done: false },
];

const mealPlan: AppData['mealPlan'] = [
  { breakfast: 'Overnight oats & berries', lunch: 'Dal, rice & kachumber', snack: 'Apple + peanut butter', dinner: 'Paneer tikka wraps' },
  { breakfast: 'Besan chilla', lunch: 'Quinoa veggie bowl', snack: 'Roasted chana', dinner: 'Palak dal & rotis' },
  { breakfast: 'Greek yogurt parfait', lunch: 'Leftover palak dal', snack: 'Banana smoothie', dinner: 'Veg pulao & raita' },
  { breakfast: 'Poha with peanuts', lunch: 'Egg salad sandwich', snack: 'Trail mix', dinner: 'Rajma chawal' },
  { breakfast: 'Masala omelette & toast', lunch: 'Rajma bowl', snack: 'Fruit chaat', dinner: 'Pasta primavera' },
  { breakfast: 'Banana pancakes', lunch: 'Brunch out', snack: '', dinner: 'Homemade pizza' },
  { breakfast: 'Idli & sambar', lunch: 'Moong dal khichdi', snack: 'Makhana', dinner: 'Soup + meal prep' },
];

/** Occurrence of a monthly bill in the month of `iso`, as an ISODate. */
function monthlyOccurrence(iso: ISODate, day: number): ISODate {
  const [y, m] = iso.split('-').map(Number);
  const last = new Date(y, m, 0).getDate();
  return toISO(new Date(y, m - 1, Math.min(day, last)));
}

function sampleBills(today: ISODate): Bill[] {
  const year = Number(today.slice(0, 4));
  const paidIfPast = (occ: ISODate) => (occ < today ? [occ] : []);
  const monthly = (
    id: string,
    name: string,
    amount: number,
    dueDay: number,
    category: Bill['category'],
    autopay: boolean,
    currency: Bill['currency'] = 'INR',
  ): Bill => ({
    id,
    name,
    amount,
    currency,
    cadence: 'monthly',
    dueDay,
    category,
    autopay,
    paidCycles: paidIfPast(monthlyOccurrence(today, dueDay)),
  });
  const yearlyOcc = (month: number, day: number) => toISO(new Date(year, month - 1, day));
  return [
    monthly('b-rent', 'Rent', 28000, 1, 'Housing', false),
    monthly('b-elec', 'Electricity', 2150, Number(addDays(today, 1).slice(8)), 'Utilities', false),
    monthly('b-net', 'Home fibre internet', 999, Number(addDays(today, 4).slice(8)), 'Internet & phone', true),
    monthly('b-phone', 'Mobile postpaid', 599, Number(addDays(today, 7).slice(8)), 'Internet & phone', true),
    monthly('b-netflix', 'Netflix', 649, 9, 'Subscriptions', true),
    monthly('b-spotify', 'Spotify', 139, Number(addDays(today, 9).slice(8)), 'Subscriptions', true),
    monthly('b-icloud', 'iCloud+ 50 GB', 75, Number(addDays(today, 12).slice(8)), 'Subscriptions', true),
    monthly('b-gym', 'Gym membership', 2500, 5, 'Health', false),
    monthly('b-notion', 'Notion Plus', 12, Number(addDays(today, 6).slice(8)), 'Subscriptions', true, 'USD'),
    {
      id: 'b-health',
      name: 'Health insurance',
      amount: 18400,
      currency: 'INR',
      cadence: 'yearly',
      dueDay: 3,
      dueMonth: 3,
      category: 'Insurance',
      autopay: false,
      paidCycles: paidIfPast(yearlyOcc(3, 3)),
    },
    {
      id: 'b-prime',
      name: 'Amazon Prime',
      amount: 1499,
      currency: 'INR',
      cadence: 'yearly',
      dueDay: 14,
      dueMonth: 1,
      category: 'Subscriptions',
      autopay: true,
      paidCycles: paidIfPast(yearlyOcc(1, 14)),
    },
    {
      id: 'b-proton',
      name: 'Proton Unlimited',
      amount: 119.88,
      currency: 'EUR',
      cadence: 'yearly',
      dueDay: 20,
      dueMonth: 4,
      category: 'Subscriptions',
      autopay: true,
      paidCycles: paidIfPast(yearlyOcc(4, 20)),
    },
  ];
}

function sampleSpend(today: ISODate): SpendEntry[] {
  // [daysFromThisMonday, amount, label, category, currency?]
  const rows: [number, number, string, SpendEntry['category'], SpendEntry['currency']?][] = [
    [-7, 1840, 'Weekly groceries', 'Groceries'],
    [-7, 220, 'Metro card top-up', 'Transport'],
    [-6, 450, 'Lunch with team', 'Dining'],
    [-5, 1299, 'Running socks', 'Shopping'],
    [-4, 260, 'Coffee + croissant', 'Dining'],
    [-4, 640, 'Pharmacy', 'Wellness'],
    [-3, 2100, 'Dinner out', 'Dining'],
    [-2, 380, 'Auto rides', 'Transport'],
    [-1, 920, 'Farmers market', 'Groceries'],
    [-1, 8.99, 'Kindle ebook', 'Shopping', 'USD'],
    [0, 1240, 'BigBasket order', 'Groceries'],
    [0, 180, 'Chai & samosa', 'Dining'],
    [1, 310, 'Uber to office', 'Transport'],
    [1, 540, 'Pottery class supplies', 'Shopping'],
    [2, 860, 'Thai takeaway', 'Dining'],
    [2, 1499, 'Moisturizer refill', 'Wellness'],
    [3, 240, 'Metro + auto', 'Transport'],
    [3, 2380, 'Birthday gift', 'Shopping'],
    [3, 12, 'Domain renewal', 'Other', 'USD'],
    [4, 420, 'Fruit & veg', 'Groceries'],
    [4, 150, 'Coffee', 'Dining'],
  ];
  const monday = startOfWeek(today);
  return rows
    .map(([offset, amount, label, category, currency = 'INR'], i) => ({
      id: `s-${i + 1}`,
      date: addDays(monday, offset),
      amount,
      currency,
      label,
      category,
    }))
    .filter((e) => e.date <= today);
}

function sampleEvents(today: ISODate): CalendarEvent[] {
  const ev = (id: string, offset: number, title: string, kind: CalendarEvent['kind'], time?: string): CalendarEvent => ({
    id,
    date: addDays(today, offset),
    title,
    kind,
    time,
  });
  return [
    ev('e-1', -6, 'Yoga workshop', 'event', '08:00'),
    ev('e-2', -2, 'Pottery class', 'event', '19:00'),
    ev('e-3', 0, 'Pick up dry cleaning', 'reminder', '18:00'),
    ev('e-4', 1, 'Brunch with Riya', 'event', '11:30'),
    ev('e-5', 3, 'Dermatologist follow-up', 'appointment', '10:30'),
    ev('e-6', 5, 'Dentist cleaning', 'appointment', '16:00'),
    ev('e-7', 8, "Mom's birthday", 'event'),
    ev('e-8', 12, 'Haircut & trim', 'appointment', '17:00'),
    ev('e-9', 16, 'Car service', 'reminder', '09:00'),
    ev('e-10', 20, 'Book club', 'event', '19:30'),
  ];
}

/** Deterministic past-day logs so the week strip and calendar have history. */
function sampleByDate(today: ISODate): AppData['byDate'] {
  const byDate: AppData['byDate'] = {};
  const blocks = templates.schedule.map((b) => b.id);
  const moods = ['good', 'great', 'okay', 'good', 'low', 'good', 'great'] as const;
  for (let back = 1; back <= 10; back++) {
    const date = addDays(today, -back);
    const seed = (back * 7) % 10; // 0..9, varies per day
    const doneCount = 6 + (seed % 6);
    byDate[date] = {
      ...emptyDayLog(),
      scheduleDone: blocks.slice(0, doneCount),
      routineDone: [], // filled below once the day type is known
      supplementsTaken: templates.supplements.slice(0, 2 + (seed % 3)).map((s) => s.id),
      habitsDone: templates.habits.slice(0, 2 + (seed % 5)).map((h) => h.id),
      water: 5 + (seed % 4),
      readingMin: [20, 35, 10, 30, 45, 15, 30][back % 7],
      mood: moods[back % 7],
      energy: 2 + (seed % 4),
      notes: '',
    };
  }
  byDate[today] = {
    ...emptyDayLog(),
    scheduleDone: blocks.slice(0, 4),
    supplementsTaken: ['sup-d3', 'sup-b12'],
    habitsDone: ['hab-nophone', 'hab-stretch'],
    water: 3,
    readingMin: 10,
    mood: 'good',
    energy: 3,
    intentions: [
      { id: 'int-1', text: 'Finish the quarterly report draft', done: true },
      { id: 'int-2', text: 'Call Mom about the weekend', done: false },
      { id: 'int-3', text: 'Walk outside before lunch', done: false },
    ],
    notes: 'Skin felt a little tight this morning, so tonight stays simple: cleanse, hydrate, barrier balm.',
  };
  return byDate;
}

export function createSampleData(now: Date): AppData {
  const today = toISO(now);
  const byDate = sampleByDate(today);
  // Tick routine steps for whatever day type the cycle gives each sample day.
  for (const [date, log] of Object.entries(byDate)) {
    const r = routines[cycleDayType(date)];
    if (date === today) {
      log.routineDone = r.morning.map((s) => s.id);
    } else {
      const skipHair = daysBetween(date, today) % 3 === 0;
      log.routineDone = [...r.morning, ...r.night, ...(skipHair ? [] : r.hair)].map((s) => s.id);
    }
  }
  const { health, ...wellness } = sampleWellness(today);
  for (const [date, h] of Object.entries(health)) byDate[date] = { ...(byDate[date] ?? emptyDayLog()), health: h };
  return {
    ...createEmptyData(),
    byDate,
    routinesByDayType: structuredClone(routines),
    products: structuredClone(products),
    groceryItems: structuredClone(groceryItems),
    mealPlan: structuredClone(mealPlan),
    bills: sampleBills(today),
    weeklySpend: sampleSpend(today),
    events: sampleEvents(today),
    templates: structuredClone(templates),
    prefs: { ...DEFAULT_PREFS },
    recipes: structuredClone(RECIPES),
    ...gymDefaults(),
    workouts: sampleWorkouts(today),
    ...wellness,
  };
}

/** Ingredients for the sample meal plan, keyed by lower-case dish name. */
export const RECIPES: Record<string, string[]> = {
  'overnight oats & berries': ['Rolled oats', 'Milk', 'Chia seeds', 'Mixed berries', 'Honey'],
  'dal, rice & kachumber': ['Toor dal', 'Basmati rice', 'Cucumber', 'Onion', 'Tomatoes', 'Lemons'],
  'apple + peanut butter': ['Apples', 'Peanut butter'],
  'paneer tikka wraps': ['Paneer', 'Greek yogurt', 'Bell peppers', 'Onion', 'Whole-wheat tortillas', 'Tikka masala'],
  'besan chilla': ['Besan', 'Onion', 'Tomatoes', 'Coriander', 'Green chillies'],
  'quinoa veggie bowl': ['Quinoa', 'Chickpeas', 'Cucumber', 'Cherry tomatoes', 'Feta', 'Lemons'],
  'roasted chana': ['Roasted chana'],
  'palak dal & rotis': ['Spinach', 'Moong dal', 'Garlic', 'Whole-wheat atta'],
  'greek yogurt parfait': ['Greek yogurt', 'Granola', 'Mixed berries', 'Honey'],
  'leftover palak dal': [],
  'banana smoothie': ['Bananas', 'Milk', 'Peanut butter'],
  'veg pulao & raita': ['Basmati rice', 'Frozen peas', 'Carrots', 'Curd', 'Cucumber'],
  'poha with peanuts': ['Poha', 'Peanuts', 'Onion', 'Curry leaves', 'Lemons'],
  'egg salad sandwich': ['Eggs', 'Whole-wheat bread', 'Mayonnaise', 'Lettuce'],
  'trail mix': ['Almonds', 'Cashews', 'Raisins'],
  'rajma chawal': ['Rajma', 'Basmati rice', 'Onion', 'Tomatoes', 'Ginger', 'Garlic'],
  'masala omelette & toast': ['Eggs', 'Onion', 'Tomatoes', 'Green chillies', 'Whole-wheat bread'],
  'rajma bowl': ['Rajma', 'Brown rice', 'Avocados', 'Lettuce'],
  'fruit chaat': ['Apples', 'Bananas', 'Pomegranate', 'Chaat masala'],
  'pasta primavera': ['Penne', 'Zucchini', 'Bell peppers', 'Cherry tomatoes', 'Parmesan', 'Garlic'],
  'banana pancakes': ['Bananas', 'Eggs', 'Rolled oats', 'Maple syrup'],
  'homemade pizza': ['Pizza base', 'Mozzarella', 'Tomato sauce', 'Bell peppers', 'Mushrooms'],
  'idli & sambar': ['Idli batter', 'Toor dal', 'Drumsticks', 'Sambar powder', 'Tamarind'],
  'moong dal khichdi': ['Moong dal', 'Basmati rice', 'Ghee', 'Cumin'],
  'makhana': ['Makhana'],
  'soup + meal prep': ['Carrots', 'Pumpkin', 'Ginger', 'Vegetable stock', 'Chickpeas'],
};
