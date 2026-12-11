import { useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowRight,
  Bell,
  CalendarDays,
  ListChecks,
  NotebookPen,
  Package,
  Plus,
  Receipt,
  ShoppingBasket,
  Sparkles,
  Target,
  X,
} from 'lucide-react';
import { DAY_TYPE_BY_ID, ROUTINE_SLOTS, TONE } from '../../config';
import { formatTime, fromISO, relativeDay } from '../../lib/date';
import { cx } from '../../lib/format';
import { dayTypeFor, getDay, routineFor, upcomingReminders } from '../../lib/selectors';
import { useStore } from '../../state/store';
import type { ISODate, TabId } from '../../types';
import { CheckButton } from '../../components/motion/Check';
import { ProgressBar } from '../../components/motion/Progress';
import { Button, Card, IconButton, inputClass, Pill } from '../../components/ui/primitives';

const listItem = {
  initial: { opacity: 0, y: -4 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, transition: { duration: 0.12 } },
};

/* ---------- Upcoming reminders ---------- */

export function RemindersCard({ today, goTo }: { today: ISODate; goTo: (t: TabId, d?: ISODate) => void }) {
  const { data } = useStore();
  const items = upcomingReminders(data, today).slice(0, 5);
  const toBuy = data.products.filter((p) => p.status === 'buy').length;
  const groceriesLeft = data.groceryItems.filter((g) => !g.done).length;

  return (
    <Card title="Upcoming" icon={Bell} subtitle="next 7 days" bodyClassName="px-3 pb-3">
      <ul>
        {items.map((r) => {
          const Icon = r.kind === 'bill' ? Receipt : CalendarDays;
          const time = r.when.includes('T') ? formatTime(r.when.split('T')[1]) : null;
          return (
            <li key={`${r.kind}-${r.id}`}>
              <button
                type="button"
                onClick={() => (r.kind === 'bill' ? goTo('money') : goTo('calendar', r.date))}
                className="press flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left hover:bg-subtle/70"
              >
                <span className={cx('grid size-8 shrink-0 place-items-center rounded-lg', TONE[r.tone].pill)}>
                  <Icon className="size-4" strokeWidth={1.75} aria-hidden />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13.5px] font-medium">{r.title}</span>
                  <span className="block text-xs text-muted">
                    {r.date && relativeDay(r.date, today)}
                    {time && ` · ${time}`}
                    {r.kind === 'bill' && r.date && r.date < today && ' · overdue'}
                  </span>
                </span>
              </button>
            </li>
          );
        })}
        {items.length === 0 && <li className="px-2 py-2 text-sm text-muted">Nothing due this week.</li>}
      </ul>
      {(toBuy > 0 || groceriesLeft > 0) && (
        <div className="mt-2 flex flex-wrap gap-2 border-t border-line px-2 pt-3">
          {groceriesLeft > 0 && (
            <Button size="sm" variant="ghost" icon={ShoppingBasket} onClick={() => goTo('groceries')} className="bg-subtle/70">
              {groceriesLeft} groceries left
            </Button>
          )}
          {toBuy > 0 && (
            <Button size="sm" variant="ghost" icon={Package} onClick={() => goTo('products')} className="bg-subtle/70">
              {toBuy} products to buy
            </Button>
          )}
        </div>
      )}
    </Card>
  );
}

/* ---------- Habits ---------- */

export function HabitsCard({ date }: { date: ISODate }) {
  const { data, actions } = useStore();
  const day = getDay(data, date);
  const [draft, setDraft] = useState('');
  const habits = data.templates.habits;
  const done = habits.filter((h) => day.habitsDone.includes(h.id)).length;

  const add = (e: FormEvent) => {
    e.preventDefault();
    if (draft.trim()) actions.addHabit(draft.trim());
    setDraft('');
  };

  return (
    <Card title="Habits" icon={ListChecks} subtitle={habits.length ? `${done}/${habits.length}` : undefined} bodyClassName="px-3 pb-3">
      <ul className="grid grid-cols-1 gap-0.5">
        <AnimatePresence initial={false}>
          {habits.map((h) => (
            <motion.li key={h.id} layout="position" {...listItem} className="group flex items-center rounded-xl hover:bg-subtle/70">
              <CheckButton
                checked={day.habitsDone.includes(h.id)}
                onToggle={() => actions.toggleHabit(date, h.id)}
                className="min-w-0 flex-1 px-2 py-2"
              >
                <span className="truncate text-[14px]">{h.name}</span>
              </CheckButton>
              <IconButton
                icon={X}
                label={`Remove habit ${h.name}`}
                size="sm"
                subtle
                onClick={() => actions.removeHabit(h.id)}
                className="mr-1 opacity-0 group-hover:opacity-100 focus-visible:opacity-100 [@media(hover:none)]:opacity-100"
              />
            </motion.li>
          ))}
        </AnimatePresence>
      </ul>
      <form onSubmit={add} className="mt-2 flex gap-2 px-2">
        <input
          className={cx(inputClass, 'h-9')}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="Add a habit"
          aria-label="New habit"
        />
        <IconButton icon={Plus} label="Add habit" type="submit" disabled={!draft.trim()} />
      </form>
    </Card>
  );
}

/* ---------- Routine summary ---------- */

export function RoutineSummaryCard({ date, goTo }: { date: ISODate; goTo: (t: TabId) => void }) {
  const { data } = useStore();
  const day = getDay(data, date);
  const def = DAY_TYPE_BY_ID[dayTypeFor(data, date)];
  const routine = routineFor(data, date);

  return (
    <Card
      title="Routine"
      icon={Sparkles}
      action={
        <Pill tone={def.tone} dot>
          {def.label}
        </Pill>
      }
    >
      <ul className="space-y-3">
        {ROUTINE_SLOTS.map((slot) => {
          const steps = routine[slot.id];
          const done = steps.filter((s) => day.routineDone.includes(s.id)).length;
          const Icon = slot.icon;
          return (
            <li key={slot.id}>
              <div className="mb-1.5 flex items-center justify-between text-[13px]">
                <span className="flex items-center gap-2 text-ink-soft">
                  <Icon className="size-3.5 text-muted" aria-hidden />
                  {slot.label}
                </span>
                <span className="tnum text-muted">
                  {done}/{steps.length}
                </span>
              </div>
              <ProgressBar
                value={steps.length ? (done / steps.length) * 100 : 0}
                label={`${slot.label} ${done} of ${steps.length}`}
                fillClassName={TONE[def.tone].dot}
              />
            </li>
          );
        })}
      </ul>
      <Button size="sm" className="mt-4 w-full" onClick={() => goTo('skin-hair')}>
        Open routine <ArrowRight className="size-3.5" aria-hidden />
      </Button>
    </Card>
  );
}

/* ---------- Intentions ---------- */

export function IntentionsCard({ date }: { date: ISODate }) {
  const { data, actions } = useStore();
  const day = getDay(data, date);
  const [draft, setDraft] = useState('');
  const full = day.intentions.length >= 5;

  const add = (e: FormEvent) => {
    e.preventDefault();
    if (draft.trim() && !full) actions.addIntention(date, draft.trim());
    setDraft('');
  };

  return (
    <Card title="Intentions" icon={Target} subtitle={`for ${fromISO(date).toLocaleDateString('en-IN', { weekday: 'long' })}`} bodyClassName="px-3 pb-3">
      <ul>
        <AnimatePresence initial={false}>
          {day.intentions.map((i) => (
            <motion.li key={i.id} layout="position" {...listItem} className="group flex items-center rounded-xl hover:bg-subtle/70">
              <CheckButton checked={i.done} onToggle={() => actions.toggleIntention(date, i.id)} className="min-w-0 flex-1 px-2 py-2">
                <span className={cx('text-[14px] transition-colors duration-150', i.done && 'text-muted line-through decoration-line-strong')}>
                  {i.text}
                </span>
              </CheckButton>
              <IconButton
                icon={X}
                label={`Remove intention ${i.text}`}
                size="sm"
                subtle
                onClick={() => actions.removeIntention(date, i.id)}
                className="mr-1 opacity-0 group-hover:opacity-100 focus-visible:opacity-100 [@media(hover:none)]:opacity-100"
              />
            </motion.li>
          ))}
        </AnimatePresence>
      </ul>
      {day.intentions.length === 0 && <p className="px-2 pb-1 text-sm text-muted">What would make this day a good one?</p>}
      <form onSubmit={add} className="mt-2 flex gap-2 px-2">
        <input
          className={cx(inputClass, 'h-9')}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder={full ? 'Five is plenty' : 'Add an intention'}
          aria-label="New intention"
          disabled={full}
        />
        <IconButton icon={Plus} label="Add intention" type="submit" disabled={!draft.trim() || full} />
      </form>
    </Card>
  );
}

/* ---------- Notes ---------- */

export function NotesCard({ date }: { date: ISODate }) {
  const { data, actions } = useStore();
  const day = getDay(data, date);
  return (
    <Card title="Notes" icon={NotebookPen} subtitle="saves as you type">
      <textarea
        value={day.notes}
        onChange={(e) => actions.setNotes(date, e.target.value)}
        rows={4}
        aria-label="Daily notes"
        placeholder="How did today feel? Anything to remember?"
        className={cx(inputClass, 'h-auto min-h-28 resize-y py-2.5 leading-relaxed')}
      />
    </Card>
  );
}
