import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { createEmptyData, createSampleData, DEFAULT_PREFS, emptyDayLog, gymDefaults, wellnessDefaults } from '../data/sample';
import { emptySalahLog } from '../data/wellness';
import { toCents } from '../lib/currency';
import { newId } from '../lib/format';
import { entryFor, exerciseMap, lastLoad, newSet, sessionFromSplit, trainingFor } from '../lib/gym';
import { dishKey } from '../lib/groceries';
import { migrate, SLICES } from '../lib/migrate';
import { createLocalStorageAdapter, type StorageAdapter } from '../lib/storage';
import { billStatus, currentOccurrence } from '../lib/selectors';
import type {
  AppData,
  Bill,
  BodyMeasurements,
  BodyProfile,
  CalendarEvent,
  CycleData,
  CycleDayLog,
  ExtraPrayerId,
  HealthLog,
  HeightUnit,
  NotificationRule,
  NutritionEntry,
  PrayerId,
  PrayerStatus,
  SalahLog,
  SalahSettings,
  ThemeMode,
  CurrencyCode,
  DayLog,
  DayTypeId,
  Exercise,
  GroceryItem,
  ISODate,
  MealSlot,
  MoodId,
  Product,
  ProductStatus,
  RoutineSlot,
  RoutineStep,
  ScheduleBlock,
  SpendEntry,
  StrengthSet,
  WeightUnit,
  WorkoutEntry,
  WorkoutSession,
} from '../types';

export { SLICES };

const META = '__meta';

/**
 * Sample data only on a genuine first visit. If the metadata key is missing but
 * any slice exists, the user has data: load it rather than overwrite it.
 */
function hydrate(storage: StorageAdapter): { data: AppData; fresh: boolean } {
  const meta = storage.load<{ seeded: boolean }>(META);
  if (!meta?.seeded && !storage.hasAny(SLICES)) return { data: createSampleData(new Date()), fresh: true };
  const raw: Record<string, unknown> = {};
  for (const key of SLICES) raw[key] = storage.load<unknown>(key);
  return { data: migrate(raw), fresh: false };
}

type Updater<T> = (prev: T) => T;

function useActions(setData: (fn: Updater<AppData>) => void) {
  return useMemo(() => {
    const set = <K extends keyof AppData>(key: K, fn: Updater<AppData[K]>) =>
      setData((d) => ({ ...d, [key]: fn(d[key]) }));

    const updateDay = (date: ISODate, fn: Updater<DayLog>) =>
      set('byDate', (byDate) => ({ ...byDate, [date]: fn(byDate[date] ?? emptyDayLog()) }));

    const toggleIn = (list: string[], id: string) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);

    /* Workout helpers: every gym change rewrites one session immutably. */
    const updateSession = (date: ISODate, fn: Updater<WorkoutSession>) =>
      set('workouts', (w) => (w[date] ? { ...w, [date]: fn(w[date]) } : w));
    const updateEntry = (date: ISODate, entryId: string, fn: Updater<WorkoutEntry>) =>
      updateSession(date, (s) => ({ ...s, entries: s.entries.map((e) => (e.id === entryId ? fn(e) : e)) }));

    /** Build a session from the day's split, prefilling each lift with its last working load. */
    const buildSession = (d: AppData, date: ISODate, splitId?: string | null): WorkoutSession => {
      const split = splitId === undefined ? trainingFor(d, date).split : (d.splits.find((s) => s.id === splitId) ?? null);
      return sessionFromSplit(split, exerciseMap(d), (exId) => lastLoad(d, exId, date));
    };

    return {
      /* ----- Day log ----- */
      toggleSchedule: (date: ISODate, id: string) =>
        updateDay(date, (d) => ({ ...d, scheduleDone: toggleIn(d.scheduleDone, id) })),
      toggleRoutineStep: (date: ISODate, id: string) =>
        updateDay(date, (d) => ({ ...d, routineDone: toggleIn(d.routineDone, id) })),
      toggleSupplement: (date: ISODate, id: string) =>
        updateDay(date, (d) => ({ ...d, supplementsTaken: toggleIn(d.supplementsTaken, id) })),
      toggleHabit: (date: ISODate, id: string) =>
        updateDay(date, (d) => ({ ...d, habitsDone: toggleIn(d.habitsDone, id) })),
      setWater: (date: ISODate, water: number) => updateDay(date, (d) => ({ ...d, water: Math.max(0, Math.min(20, water)) })),
      setReading: (date: ISODate, min: number) =>
        updateDay(date, (d) => ({ ...d, readingMin: Math.max(0, Math.min(600, min)) })),
      setMood: (date: ISODate, mood: MoodId | undefined) => updateDay(date, (d) => ({ ...d, mood })),
      setEnergy: (date: ISODate, energy: number | undefined) => updateDay(date, (d) => ({ ...d, energy })),
      setDayType: (date: ISODate, dayType: DayTypeId | undefined) => updateDay(date, (d) => ({ ...d, dayType })),
      /** split id, null = rest day, undefined = follow the weekly plan */
      setTraining: (date: ISODate, training: string | null | undefined) =>
        updateDay(date, (d) => {
          const next = { ...d, training };
          if (training === undefined) delete next.training;
          return next;
        }),
      setNotes: (date: ISODate, notes: string) => updateDay(date, (d) => ({ ...d, notes })),
      addIntention: (date: ISODate, text: string) =>
        updateDay(date, (d) => ({ ...d, intentions: [...d.intentions, { id: newId('int'), text, done: false }] })),
      toggleIntention: (date: ISODate, id: string) =>
        updateDay(date, (d) => ({
          ...d,
          intentions: d.intentions.map((i) => (i.id === id ? { ...i, done: !i.done } : i)),
        })),
      removeIntention: (date: ISODate, id: string) =>
        updateDay(date, (d) => ({ ...d, intentions: d.intentions.filter((i) => i.id !== id) })),

      /* ----- Templates ----- */
      addScheduleBlock: (block: Omit<ScheduleBlock, 'id'>) =>
        set('templates', (t) => ({
          ...t,
          schedule: [...t.schedule, { ...block, id: newId('blk') }].sort((a, b) => a.time.localeCompare(b.time)),
        })),
      removeScheduleBlock: (id: string) =>
        set('templates', (t) => ({ ...t, schedule: t.schedule.filter((b) => b.id !== id) })),
      addHabit: (name: string) =>
        set('templates', (t) => ({ ...t, habits: [...t.habits, { id: newId('hab'), name }] })),
      removeHabit: (id: string) => set('templates', (t) => ({ ...t, habits: t.habits.filter((h) => h.id !== id) })),

      /* ----- Routines ----- */
      addRoutineStep: (dayType: DayTypeId, slot: RoutineSlot, step: Omit<RoutineStep, 'id'>) =>
        set('routinesByDayType', (r) => ({
          ...r,
          [dayType]: { ...r[dayType], [slot]: [...r[dayType][slot], { ...step, id: newId('step') }] },
        })),
      removeRoutineStep: (dayType: DayTypeId, slot: RoutineSlot, id: string) =>
        set('routinesByDayType', (r) => ({
          ...r,
          [dayType]: { ...r[dayType], [slot]: r[dayType][slot].filter((s) => s.id !== id) },
        })),

      /* ----- Products ----- */
      addProduct: (p: Omit<Product, 'id'>) => set('products', (list) => [{ ...p, id: newId('p') }, ...list]),
      setProductStatus: (id: string, status: ProductStatus) =>
        set('products', (list) => list.map((p) => (p.id === id ? { ...p, status } : p))),
      removeProduct: (id: string) => set('products', (list) => list.filter((p) => p.id !== id)),

      /* ----- Groceries & meals ----- */
      addGrocery: (item: Omit<GroceryItem, 'id' | 'done'>) =>
        set('groceryItems', (list) => [...list, { ...item, id: newId('g'), done: false }]),
      /**
       * Adds items not already on the open list and returns the ids it created (for Undo).
       * Ids are made here, outside the state updater, so the return value is reliable.
       */
      addGroceries: (items: Omit<GroceryItem, 'id' | 'done'>[], current: GroceryItem[]): string[] => {
        const open = new Set(current.filter((g) => !g.done).map((g) => g.name.toLowerCase()));
        const fresh: GroceryItem[] = [];
        for (const i of items) {
          const key = i.name.toLowerCase();
          if (open.has(key)) continue;
          open.add(key);
          fresh.push({ ...i, id: newId('g'), done: false });
        }
        if (fresh.length) set('groceryItems', (list) => [...list, ...fresh]);
        return fresh.map((g) => g.id);
      },
      removeGroceries: (ids: string[]) => set('groceryItems', (list) => list.filter((g) => !ids.includes(g.id))),
      toggleGrocery: (id: string) =>
        set('groceryItems', (list) => list.map((g) => (g.id === id ? { ...g, done: !g.done } : g))),
      removeGrocery: (id: string) => set('groceryItems', (list) => list.filter((g) => g.id !== id)),
      clearCheckedGroceries: () => set('groceryItems', (list) => list.filter((g) => !g.done)),
      setMeal: (weekday: number, slot: MealSlot, text: string) =>
        set('mealPlan', (plan) => plan.map((day, i) => (i === weekday ? { ...day, [slot]: text } : day))),
      setRecipe: (dish: string, ingredients: string[]) => set('recipes', (r) => ({ ...r, [dishKey(dish)]: ingredients })),

      /* ----- Money ----- */
      addBill: (bill: Omit<Bill, 'id' | 'paidCycles'>, today: ISODate) =>
        set('bills', (list) => {
          const draft: Bill = { ...bill, amount: toCents(bill.amount), id: newId('b'), paidCycles: [] };
          // A new bill whose date already passed this cycle starts as paid, not overdue.
          const occ = currentOccurrence(draft, today);
          if (occ < today) draft.paidCycles = [occ];
          return [...list, draft];
        }),
      toggleBillPaid: (id: string, today: ISODate) =>
        set('bills', (list) =>
          list.map((b) => {
            if (b.id !== id) return b;
            const { occurrence } = billStatus(b, today);
            const paid = b.paidCycles.includes(occurrence);
            return {
              ...b,
              paidCycles: paid ? b.paidCycles.filter((c) => c !== occurrence) : [...b.paidCycles, occurrence],
            };
          }),
        ),
      removeBill: (id: string) => set('bills', (list) => list.filter((b) => b.id !== id)),
      addSpend: (entry: Omit<SpendEntry, 'id'>) =>
        set('weeklySpend', (list) => [...list, { ...entry, amount: toCents(entry.amount), id: newId('s') }]),
      removeSpend: (id: string) => set('weeklySpend', (list) => list.filter((s) => s.id !== id)),

      /* ----- Calendar ----- */
      addEvent: (ev: Omit<CalendarEvent, 'id'>) => set('events', (list) => [...list, { ...ev, id: newId('e') }]),
      removeEvent: (id: string) => set('events', (list) => list.filter((e) => e.id !== id)),

      /* ----- Gym ----- */
      startWorkout: (date: ISODate, splitId?: string | null) =>
        setData((d) => {
          const session = { ...buildSession(d, date, splitId), startedAt: Date.now() };
          return { ...d, workouts: { ...d.workouts, [date]: session } };
        }),
      /** One-tap toggle from Today: creates a completed session from the plan if none exists. */
      toggleWorkoutComplete: (date: ISODate) =>
        setData((d) => {
          const existing = d.workouts[date];
          const session = existing ?? buildSession(d, date);
          const completed = !session.completed;
          return {
            ...d,
            workouts: { ...d.workouts, [date]: { ...session, completed, finishedAt: completed ? Date.now() : undefined } },
          };
        }),
      finishWorkout: (date: ISODate) => updateSession(date, (s) => ({ ...s, completed: true, finishedAt: Date.now() })),
      reopenWorkout: (date: ISODate) => updateSession(date, (s) => ({ ...s, completed: false, finishedAt: undefined })),
      discardWorkout: (date: ISODate) =>
        set('workouts', (w) => {
          const next = { ...w };
          delete next[date];
          return next;
        }),
      setWorkoutNotes: (date: ISODate, notes: string) => updateSession(date, (s) => ({ ...s, notes })),
      addWorkoutEntry: (date: ISODate, exercise: Exercise) =>
        setData((d) => {
          const session = d.workouts[date] ?? { ...buildSession(d, date, null), startedAt: Date.now() };
          const entry = entryFor(exercise, undefined, exercise.weighted === false ? null : lastLoad(d, exercise.id, date));
          return { ...d, workouts: { ...d.workouts, [date]: { ...session, entries: [...session.entries, entry] } } };
        }),
      removeWorkoutEntry: (date: ISODate, entryId: string) =>
        updateSession(date, (s) => ({ ...s, entries: s.entries.filter((e) => e.id !== entryId) })),
      patchEntry: (date: ISODate, entryId: string, patch: Partial<WorkoutEntry>) =>
        updateEntry(date, entryId, (e) => ({ ...e, ...patch })),
      patchSet: (date: ISODate, entryId: string, setId: string, patch: Partial<StrengthSet>) =>
        updateEntry(date, entryId, (e) => {
          const sets = e.sets.map((s) => (s.id === setId ? { ...s, ...patch } : s));
          return { ...e, sets, done: sets.length > 0 && sets.every((s) => s.done) };
        }),
      addSet: (date: ISODate, entryId: string) =>
        updateEntry(date, entryId, (e) => {
          const last = e.sets[e.sets.length - 1];
          return { ...e, sets: [...e.sets, { ...newSet(last?.loadKg ?? null), reps: last?.reps ?? null }], done: false };
        }),
      removeSet: (date: ISODate, entryId: string, setId: string) =>
        updateEntry(date, entryId, (e) => ({ ...e, sets: e.sets.filter((s) => s.id !== setId) })),
      setTrainingPlan: (weekday: number, splitId: string | null) =>
        set('trainingPlan', (plan) => plan.map((p, i) => (i === weekday ? splitId : p))),
      addSplitItem: (splitId: string, exercise: Exercise) =>
        set('splits', (splits) =>
          splits.map((s) =>
            s.id !== splitId
              ? s
              : {
                  ...s,
                  items: [
                    ...s.items,
                    exercise.kind === 'strength'
                      ? { id: newId('si'), exerciseId: exercise.id, sets: 3, reps: '8–10', restSec: 90 }
                      : exercise.kind === 'cardio'
                        ? { id: newId('si'), exerciseId: exercise.id, durationMin: 20, restSec: 60 }
                        : { id: newId('si'), exerciseId: exercise.id, rounds: 3, holdSec: 30, restSec: 20 },
                  ],
                },
          ),
        ),
      removeSplitItem: (splitId: string, itemId: string) =>
        set('splits', (splits) => splits.map((s) => (s.id === splitId ? { ...s, items: s.items.filter((i) => i.id !== itemId) } : s))),
      addExercise: (ex: Omit<Exercise, 'id'>): Exercise => {
        const created = { ...ex, id: newId('ex') };
        set('exercises', (list) => [...list, created]);
        return created;
      },

      /* ----- Body profile ----- */
      setBodyProfile: (patch: Partial<Omit<BodyProfile, 'measurements'>>) =>
        set('bodyProfile', (b) => ({ ...b, ...patch })),
      setMeasurement: (key: keyof BodyMeasurements, cm: number | undefined) =>
        set('bodyProfile', (b) => {
          const measurements = { ...b.measurements, [key]: cm };
          if (cm === undefined) delete measurements[key];
          return { ...b, measurements };
        }),

      /** Your own daily target; undefined returns to the calculated one. */
      setTarget: (key: keyof BodyProfile['targets'], value: number | undefined) =>
        set('bodyProfile', (b) => {
          const targets = { ...b.targets, [key]: value };
          if (value === undefined) delete targets[key];
          return { ...b, targets };
        }),

      /* ----- Nutrition ----- */
      /** Returns the new entry's id (for Undo). */
      addFood: (date: ISODate, food: Omit<NutritionEntry, 'id'>): string => {
        const id = newId('food');
        set('nutritionEntries', (all) => ({ ...all, [date]: [...(all[date] ?? []), { ...food, id }] }));
        return id;
      },
      removeFood: (date: ISODate, id: string) =>
        set('nutritionEntries', (all) => {
          const list = (all[date] ?? []).filter((f) => f.id !== id);
          const next = { ...all, [date]: list };
          if (!list.length) delete next[date];
          return next;
        }),
      /** Undo for removeFood: puts the entry back where it was. */
      restoreFood: (date: ISODate, food: NutritionEntry, index: number) =>
        set('nutritionEntries', (all) => {
          const list = [...(all[date] ?? [])].filter((f) => f.id !== food.id);
          list.splice(Math.min(index, list.length), 0, food);
          return { ...all, [date]: list };
        }),

      /* ----- Health factors ----- */
      setHealth: (date: ISODate, patch: Partial<HealthLog>) =>
        updateDay(date, (d) => {
          const health: HealthLog = { ...d.health, ...patch };
          for (const k of Object.keys(health) as (keyof HealthLog)[]) if (health[k] === undefined) delete health[k];
          return { ...d, health };
        }),

      /* ----- Salah ----- */
      /** null clears the prayer back to "Not yet". */
      setPrayerStatus: (date: ISODate, prayer: PrayerId, status: PrayerStatus | null) =>
        set('salahByDate', (all) => {
          const log: SalahLog = all[date] ?? emptySalahLog();
          const prayers = { ...log.prayers };
          if (status) prayers[prayer] = status;
          else delete prayers[prayer];
          return { ...all, [date]: { ...log, prayers } };
        }),
      toggleExtraPrayer: (date: ISODate, extra: ExtraPrayerId) =>
        set('salahByDate', (all) => {
          const log: SalahLog = all[date] ?? emptySalahLog();
          return { ...all, [date]: { ...log, extras: toggleIn(log.extras, extra) as ExtraPrayerId[] } };
        }),
      setSalahSettings: (patch: Partial<SalahSettings>) => set('salahSettings', (s) => ({ ...s, ...patch })),
      setManualPrayerTime: (prayer: PrayerId, time: string) =>
        set('salahSettings', (s) => ({ ...s, manualTimes: { ...s.manualTimes, [prayer]: time } })),

      /* ----- Cycle ----- */
      setCycle: (patch: Partial<Pick<CycleData, 'lastPeriodStart' | 'cycleLength' | 'periodLength'>>) =>
        set('cycleData', (c) => ({ ...c, ...patch, pastStarts: c.pastStarts.filter((d) => d !== (patch.lastPeriodStart ?? c.lastPeriodStart)) })),
      /** "Period started" on a date: the newest start becomes the current one, the rest move to history. */
      logPeriodStart: (date: ISODate) =>
        set('cycleData', (c) => {
          const starts = [...new Set([date, ...(c.lastPeriodStart ? [c.lastPeriodStart] : []), ...c.pastStarts])].sort((a, b) =>
            b.localeCompare(a),
          );
          return { ...c, lastPeriodStart: starts[0], pastStarts: starts.slice(1, 60) };
        }),
      /**
       * Bulk import (merge): adds period starts to the history without touching anything
       * else, optionally adopting averages. Returns how many starts were new, computed
       * from `current` outside the updater so the number is reliable.
       */
      importPeriods: (
        starts: ISODate[],
        current: CycleData,
        averages: { cycleLength?: number; periodLength?: number } = {},
      ): number => {
        const known = new Set([...(current.lastPeriodStart ? [current.lastPeriodStart] : []), ...current.pastStarts]);
        const added = new Set(starts.filter((d) => !known.has(d))).size;
        set('cycleData', (c) => {
          const all = [...new Set([...starts, ...(c.lastPeriodStart ? [c.lastPeriodStart] : []), ...c.pastStarts])].sort((x, y) =>
            y.localeCompare(x),
          );
          return {
            ...c,
            lastPeriodStart: all[0] ?? c.lastPeriodStart,
            pastStarts: all.slice(1, 60),
            cycleLength: averages.cycleLength ?? c.cycleLength,
            periodLength: averages.periodLength ?? c.periodLength,
          };
        });
        return added;
      },
      setCycleLog: (date: ISODate, patch: Partial<CycleDayLog>) =>
        set('cycleData', (c) => {
          const next: CycleDayLog = { ...c.logs[date], ...patch };
          for (const k of Object.keys(next) as (keyof CycleDayLog)[]) if (next[k] === undefined) delete next[k];
          const logs = { ...c.logs, [date]: next };
          if (Object.keys(next).length === 0) delete logs[date];
          return { ...c, logs };
        }),

      /* ----- Reminders ----- */
      addRule: (rule: NotificationRule) => set('notificationRules', (list) => [...list, { ...rule, id: newId('rem') }]),
      updateRule: (id: string, patch: Partial<NotificationRule>) =>
        set('notificationRules', (list) => list.map((r) => (r.id === id ? ({ ...r, ...patch } as NotificationRule) : r))),
      removeRule: (id: string) => set('notificationRules', (list) => list.filter((r) => r.id !== id)),

      /* ----- Preferences & data ----- */
      setHeightUnit: (heightUnit: HeightUnit) => set('prefs', (p) => ({ ...p, heightUnit })),
      setTheme: (theme: ThemeMode) => set('prefs', (p) => ({ ...p, theme })),
      setReminderChime: (reminderChime: boolean) => set('prefs', (p) => ({ ...p, reminderChime })),
      setWaterGoal: (glasses: number) => set('prefs', (p) => ({ ...p, waterGoal: Math.max(1, Math.min(20, Math.round(glasses))) })),
      setReduceMotion: (on: boolean) => set('prefs', (p) => ({ ...p, reduceMotion: on })),
      setWeightUnit: (weightUnit: WeightUnit) => set('prefs', (p) => ({ ...p, weightUnit })),
      setDisplayCurrency: (displayCurrency: CurrencyCode) => set('prefs', (p) => ({ ...p, displayCurrency })),
      setRates: (ratesPerUSD: Record<CurrencyCode, number>, updatedAt: ISODate) =>
        set('prefs', (p) => ({ ...p, ratesPerUSD, ratesUpdatedAt: updatedAt })),
      setBudget: (amount: number, currency: CurrencyCode) =>
        set('prefs', (p) => ({ ...p, dailySpendBudget: Math.max(0, toCents(amount)), budgetCurrency: currency })),
      loadSampleData: () => setData((d) => ({ ...createSampleData(new Date()), prefs: { ...DEFAULT_PREFS, reduceMotion: d.prefs.reduceMotion } })),
      clearAllData: () =>
        setData((d) => ({
          ...createEmptyData(),
          ...gymDefaults(),
          ...wellnessDefaults(),
          prefs: { ...d.prefs },
          // Location and calculation method are settings, like prefs: they stay.
          salahSettings: d.salahSettings,
        })),
      /** Replace everything (restore from Drive or a JSON import). */
      replaceAll: (next: AppData) => setData(() => next),
    };
  }, [setData]);
}

export type Actions = ReturnType<typeof useActions>;

interface StoreValue {
  data: AppData;
  actions: Actions;
  /** Bumps on every change; sync uses it to schedule backups. */
  revision: number;
  /** Set when changes could not be written to durable storage. */
  saveError: string | null;
}

const StoreContext = createContext<StoreValue | null>(null);

const defaultAdapter = createLocalStorageAdapter();

export function StoreProvider({ children, storage = defaultAdapter }: { children: ReactNode; storage?: StorageAdapter }) {
  const [initial] = useState(() => hydrate(storage));
  const [data, setDataState] = useState<AppData>(initial.data);
  const [saveError, setSaveError] = useState<string | null>(
    storage.persistent ? null : 'This browser isn’t letting the app store data. Changes will be lost when you close the page; export a backup.',
  );
  const [revision, setRevision] = useState(0);
  const setData = useMemo(
    () => (fn: Updater<AppData>) => {
      setDataState(fn);
      setRevision((r) => r + 1);
    },
    [],
  );
  const actions = useActions(setData);

  // Persist only the slices that changed, debounced so typing stays cheap,
  // and flushed when the page is hidden so a quick refresh never loses a change.
  // Only a fresh sample is written up front; existing data is rewritten slice by
  // slice as it changes, so a load never clobbers what is already stored.
  const saved = useRef<AppData | null>(initial.fresh ? null : initial.data);
  const latest = useRef(data);
  latest.current = data;

  useEffect(() => {
    const flush = () => {
      const current = latest.current;
      if (saved.current === current) return;
      const failed = SLICES.filter((key) => saved.current?.[key] !== current[key] && !storage.save(key, current[key]));
      storage.save(META, { seeded: true });
      if (failed.length) {
        setSaveError(`Couldn’t save ${failed.join(', ')}: browser storage is full or blocked. Export a backup now.`);
        return; // keep `saved` stale so the next change retries these slices
      }
      if (storage.persistent) setSaveError(null);
      saved.current = current;
    };
    const t = window.setTimeout(flush, 200);
    window.addEventListener('pagehide', flush);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener('pagehide', flush);
    };
  }, [data, storage]);

  const value = useMemo(() => ({ data, actions, revision, saveError }), [data, actions, revision, saveError]);
  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore(): StoreValue {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside <StoreProvider>');
  return ctx;
}
