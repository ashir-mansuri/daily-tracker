import {
  Banknote,
  BookOpen,
  Briefcase,
  Car,
  CalendarDays,
  Droplets,
  Dumbbell,
  Flower2,
  House,
  Leaf,
  type LucideIcon,
  Moon,
  PersonStanding,
  Package,
  Receipt,
  Shield,
  ShoppingBasket,
  Sparkles,
  Stethoscope,
  Sun,
  Tv,
  Utensils,
  Wallet,
  Wifi,
  Wind,
  Zap,
} from 'lucide-react';
import type {
  BillCategory,
  DayTypeDef,
  DayTypeId,
  EventKind,
  GroceryCategory,
  MealSlot,
  MoodId,
  ProductCategory,
  RoutineSlot,
  ScheduleCategory,
  SpendCategory,
  TabId,
  Tone,
} from './types';

/** `short` is used on phones, where the tab strip scrolls. */
/** `mid` (optional) is used on laptop widths where eight full labels don't fit. */
export const TABS: { id: TabId; label: string; short: string; mid?: string; icon: LucideIcon }[] = [
  { id: 'today', label: 'Today', short: 'Today', icon: Sun },
  { id: 'calendar', label: 'Calendar', short: 'Calendar', icon: CalendarDays },
  { id: 'groceries', label: 'Groceries & Meal Plan', short: 'Meals', mid: 'Groceries', icon: ShoppingBasket },
  { id: 'skin-hair', label: 'Skin & Hair', short: 'Skin & Hair', icon: Sparkles },
  { id: 'gym', label: 'Gym', short: 'Gym', icon: Dumbbell },
  { id: 'salah', label: 'Salah', short: 'Salah', icon: Moon },
  { id: 'body', label: 'Body', short: 'Body', icon: PersonStanding },
  { id: 'products', label: 'Products', short: 'Products', icon: Package },
  { id: 'money', label: 'Money', short: 'Money', icon: Wallet },
];

/** Soft pill fill + readable ink, and a solid dot colour, per tone. */
export const TONE: Record<Tone, { pill: string; dot: string; soft: string }> = {
  stone: { pill: 'bg-subtle text-ink-soft', dot: 'bg-muted', soft: 'bg-subtle' },
  sage: { pill: 'bg-sage-50 text-sage-700', dot: 'bg-sage-500', soft: 'bg-sage-50' },
  sand: { pill: 'bg-sand-50 text-sand-700', dot: 'bg-sand-500', soft: 'bg-sand-50' },
  rose: { pill: 'bg-rose-50 text-rose-700', dot: 'bg-rose-500', soft: 'bg-rose-50' },
  sky: { pill: 'bg-sky-50 text-sky-700', dot: 'bg-sky-500', soft: 'bg-sky-50' },
  lilac: { pill: 'bg-lilac-50 text-lilac-700', dot: 'bg-lilac-500', soft: 'bg-lilac-50' },
};

export const DAY_TYPES: DayTypeDef[] = [
  { id: 'exfoliate', label: 'Exfoliation', description: 'Chemical exfoliant at night, then hydrate.', tone: 'sand' },
  { id: 'retinoid', label: 'Retinoid', description: 'Retinal at night on dry skin; keep the rest gentle.', tone: 'lilac' },
  { id: 'recovery', label: 'Recovery', description: 'Barrier repair only. No actives today.', tone: 'sage' },
  { id: 'wash', label: 'Wash Day', description: 'Full hair wash routine, simple skincare.', tone: 'sky' },
];

export const DAY_TYPE_BY_ID = Object.fromEntries(DAY_TYPES.map((d) => [d.id, d])) as Record<DayTypeId, DayTypeDef>;

/** The 4-day cycle repeats from this anchor (an Exfoliation day). */
export const CYCLE_ANCHOR = '2026-12-09';
export const CYCLE: DayTypeId[] = ['exfoliate', 'retinoid', 'recovery', 'wash'];

export const ROUTINE_SLOTS: { id: RoutineSlot; label: string; icon: LucideIcon }[] = [
  { id: 'morning', label: 'Morning Skin', icon: Sun },
  { id: 'night', label: 'Night Skin', icon: Moon },
  { id: 'hair', label: 'Hair', icon: Wind },
];

export const SCHEDULE_CATEGORIES: Record<ScheduleCategory, { label: string; tone: Tone }> = {
  wellness: { label: 'Wellness', tone: 'sage' },
  work: { label: 'Work', tone: 'sky' },
  meal: { label: 'Meal', tone: 'sand' },
  'self-care': { label: 'Self-care', tone: 'rose' },
  home: { label: 'Home', tone: 'lilac' },
};

export const MOODS: { id: MoodId; label: string; tone: Tone }[] = [
  { id: 'great', label: 'Great', tone: 'sage' },
  { id: 'good', label: 'Good', tone: 'sky' },
  { id: 'okay', label: 'Okay', tone: 'stone' },
  { id: 'low', label: 'Low', tone: 'lilac' },
  { id: 'stressed', label: 'Stressed', tone: 'rose' },
];

/** Completion breakdown categories on Today. */
export const COMPLETION_CATEGORIES = [
  { id: 'schedule', label: 'Schedule', tone: 'sky' },
  { id: 'skin', label: 'Skin & Hair', tone: 'rose' },
  { id: 'trackers', label: 'Trackers', tone: 'sand' },
  { id: 'habits', label: 'Habits', tone: 'sage' },
] as const satisfies readonly { id: string; label: string; tone: Tone }[];

export const PRODUCT_CATEGORIES: { id: ProductCategory; icon: LucideIcon }[] = [
  { id: 'Cleansers', icon: Droplets },
  { id: 'Exfoliants', icon: Sparkles },
  { id: 'Serums', icon: Flower2 },
  { id: 'Moisturizers', icon: Leaf },
  { id: 'Sunscreen', icon: Sun },
  { id: 'Treatments', icon: Stethoscope },
  { id: 'Hair care', icon: Wind },
];

export const GROCERY_CATEGORIES: GroceryCategory[] = ['Produce', 'Protein', 'Dairy', 'Pantry', 'Frozen', 'Household'];

export const MEAL_SLOTS: { id: MealSlot; label: string }[] = [
  { id: 'breakfast', label: 'Breakfast' },
  { id: 'lunch', label: 'Lunch' },
  { id: 'snack', label: 'Snack' },
  { id: 'dinner', label: 'Dinner' },
];

export const BILL_CATEGORIES: Record<BillCategory, { icon: LucideIcon; tone: Tone }> = {
  Housing: { icon: House, tone: 'sand' },
  Utilities: { icon: Zap, tone: 'sand' },
  'Internet & phone': { icon: Wifi, tone: 'sky' },
  Subscriptions: { icon: Tv, tone: 'lilac' },
  Insurance: { icon: Shield, tone: 'sage' },
  Health: { icon: Stethoscope, tone: 'rose' },
};

export const SPEND_CATEGORIES: Record<SpendCategory, { icon: LucideIcon }> = {
  Groceries: { icon: ShoppingBasket },
  Dining: { icon: Utensils },
  Transport: { icon: Car },
  Shopping: { icon: Package },
  Wellness: { icon: Leaf },
  Other: { icon: Banknote },
};

export const EVENT_KINDS: Record<EventKind, { label: string; tone: Tone; icon: LucideIcon }> = {
  appointment: { label: 'Appointment', tone: 'rose', icon: Stethoscope },
  event: { label: 'Event', tone: 'sky', icon: CalendarDays },
  reminder: { label: 'Reminder', tone: 'sand', icon: Briefcase },
};

export const MISC_ICONS = { reading: BookOpen, bill: Receipt };
