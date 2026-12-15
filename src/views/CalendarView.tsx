import { useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { CalendarDays, ChevronLeft, ChevronRight, Dumbbell, Plus, Receipt, X } from 'lucide-react';
import { DAY_TYPE_BY_ID, DAY_TYPES, EVENT_KINDS, TONE } from '../config';
import { formatLong, formatMonth, formatTime, fromISO, monthGrid, relativeDay } from '../lib/date';
import { cx } from '../lib/format';
import { billsDueOn, completionFor, dayTypeFor } from '../lib/selectors';
import { spring } from '../motion/tokens';
import { useReduceMotion } from '../motion/reduced-motion';
import { useStore } from '../state/store';
import { useMoney } from '../state/useMoney';
import { CurrencyBadge } from '../components/ui/money';
import type { CalendarEvent, EventKind } from '../types';
import { ProgressBar } from '../components/motion/Progress';
import { Segmented } from '../components/motion/Segmented';
import { slideVariants, useSlideDirection } from '../components/WeekStrip';
import { Button, Card, IconButton, inputClass, Pill, selectClass, selectStyle } from '../components/ui/primitives';
import type { ViewProps } from './types';

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export function CalendarView({ date, setDate, today, goTo }: ViewProps) {
  const { data, actions } = useStore();
  const d = fromISO(date);
  const [cursor, setCursor] = useState({ y: d.getFullYear(), m: d.getMonth() });
  const monthIndex = cursor.y * 12 + cursor.m;
  const dir = useSlideDirection(monthIndex) * (useReduceMotion() ? 0 : 1);
  const cells = monthGrid(cursor.y, cursor.m);

  // Selecting a day in another month follows it.
  const select = (iso: string) => {
    setDate(iso);
    const n = fromISO(iso);
    if (n.getMonth() !== cursor.m || n.getFullYear() !== cursor.y) setCursor({ y: n.getFullYear(), m: n.getMonth() });
  };
  const shiftMonth = (delta: number) => {
    const n = new Date(cursor.y, cursor.m + delta, 1);
    setCursor({ y: n.getFullYear(), m: n.getMonth() });
  };

  const eventsByDate = new Map<string, CalendarEvent[]>();
  for (const e of data.events) {
    const list = eventsByDate.get(e.date) ?? [];
    list.push(e);
    eventsByDate.set(e.date, list);
  }
  for (const list of eventsByDate.values()) list.sort((a, b) => (a.time ?? '99').localeCompare(b.time ?? '99'));

  return (
    <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
      <section className="rounded-3xl border border-line bg-card p-4 shadow-card sm:p-5" aria-label="Month">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-[22px] font-semibold tracking-[-0.02em]">{formatMonth(cursor.y, cursor.m)}</h1>
          <div className="flex items-center gap-1.5">
            <Button
              size="sm"
              variant="ghost"
              onClick={() => select(today)}
              disabled={date === today && cursor.m === fromISO(today).getMonth()}
            >
              Today
            </Button>
            <IconButton icon={ChevronLeft} label="Previous month" onClick={() => shiftMonth(-1)} />
            <IconButton icon={ChevronRight} label="Next month" onClick={() => shiftMonth(1)} />
          </div>
        </div>

        <div className="grid grid-cols-7 gap-1 pb-1.5 text-center text-[11.5px] font-medium text-muted uppercase">
          {WEEKDAYS.map((w) => (
            <span key={w}>{w}</span>
          ))}
        </div>

        <div className="relative overflow-hidden">
          <AnimatePresence mode="popLayout" initial={false} custom={dir}>
            <motion.div
              key={monthIndex}
              custom={dir}
              variants={slideVariants}
              initial="enter"
              animate="center"
              exit="exit"
              className="grid grid-cols-7 gap-1"
              role="group"
              aria-label={formatMonth(cursor.y, cursor.m)}
            >
              {cells.map((iso) => {
                const n = fromISO(iso);
                const inMonth = n.getMonth() === cursor.m;
                const selected = iso === date;
                const isToday = iso === today;
                const type = DAY_TYPE_BY_ID[dayTypeFor(data, iso)];
                const events = eventsByDate.get(iso) ?? [];
                const bills = billsDueOn(data.bills, iso);
                return (
                  <button
                    key={iso}
                    type="button"
                    aria-pressed={selected}
                    aria-label={`${formatLong(iso)}. ${type.label}. ${events.length} events${bills.length ? `, ${bills.length} bills due` : ''}`}
                    onClick={() => select(iso)}
                    className={cx(
                      'press relative z-0 flex min-h-16 flex-col items-stretch gap-1 rounded-xl border p-1.5 text-left sm:min-h-24 sm:p-2',
                      selected ? 'border-ink' : 'border-transparent hover:border-line hover:bg-subtle/50',
                      !inMonth && 'opacity-45',
                    )}
                  >
                    {selected && (
                      <motion.span
                        layoutId={`cal-sel-${monthIndex}`}
                        className="absolute inset-0 -z-10 rounded-xl bg-subtle/70"
                        transition={spring.snappy}
                      />
                    )}
                    <span className="flex items-center justify-between">
                      <span
                        className={cx(
                          'tnum grid size-6 place-items-center rounded-full text-[13px] font-medium',
                          isToday ? 'bg-ink text-on-ink' : 'text-ink',
                        )}
                      >
                        {n.getDate()}
                      </span>
                      <span className="flex items-center gap-1">
                        {data.workouts[iso]?.completed && <Dumbbell className="size-3 text-ink-soft" aria-hidden />}
                        {bills.length > 0 && <Receipt className="size-3 text-sand-700" aria-hidden />}
                        <span className={cx('size-1.5 rounded-full', TONE[type.tone].dot)} title={type.label} aria-hidden />
                      </span>
                    </span>
                    <span className="hidden flex-col gap-0.5 sm:flex">
                      {events.slice(0, 2).map((e) => (
                        <span key={e.id} className={cx('truncate rounded-md px-1.5 py-px text-[11px] leading-4', TONE[EVENT_KINDS[e.kind].tone].pill)}>
                          {e.title}
                        </span>
                      ))}
                      {events.length > 2 && <span className="px-1.5 text-[11px] text-muted">+{events.length - 2} more</span>}
                    </span>
                    {events.length > 0 && (
                      <span className="flex gap-0.5 sm:hidden" aria-hidden>
                        {events.slice(0, 3).map((e) => (
                          <span key={e.id} className={cx('size-1 rounded-full', TONE[EVENT_KINDS[e.kind].tone].dot)} />
                        ))}
                      </span>
                    )}
                  </button>
                );
              })}
            </motion.div>
          </AnimatePresence>
        </div>

        {/* Legend */}
        <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-line pt-3 text-xs text-muted">
          <span className="font-medium text-ink-soft">Routine</span>
          {DAY_TYPES.map((t) => (
            <span key={t.id} className="flex items-center gap-1.5">
              <span className={cx('size-1.5 rounded-full', TONE[t.tone].dot)} aria-hidden />
              {t.label}
            </span>
          ))}
          <span className="ml-auto flex items-center gap-1.5">
            <Dumbbell className="size-3 text-ink-soft" aria-hidden /> Workout done
          </span>
          <span className="flex items-center gap-1.5">
            <Receipt className="size-3 text-sand-700" aria-hidden /> Bill due
          </span>
        </div>
      </section>

      <DayAgenda date={date} today={today} events={eventsByDate.get(date) ?? []} goTo={goTo} onAdd={actions.addEvent} onRemove={actions.removeEvent} />
    </div>
  );
}

function DayAgenda({
  date,
  today,
  events,
  goTo,
  onAdd,
  onRemove,
}: {
  date: string;
  today: string;
  events: CalendarEvent[];
  goTo: ViewProps['goTo'];
  onAdd: (e: Omit<CalendarEvent, 'id'>) => void;
  onRemove: (id: string) => void;
}) {
  const { data, actions } = useStore();
  const money = useMoney();
  const type = dayTypeFor(data, date);
  const bills = billsDueOn(data.bills, date);
  const c = completionFor(data, date);
  const [title, setTitle] = useState('');
  const [time, setTime] = useState('');
  const [kind, setKind] = useState<EventKind>('event');

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    onAdd({ date, title: title.trim(), time: time || undefined, kind });
    setTitle('');
    setTime('');
  };

  return (
    <div className="space-y-5">
      <Card title={formatLong(date)} subtitle={relativeDay(date, today)} icon={CalendarDays}>
        <div className="mb-4">
          <p className="mb-2 text-[13px] font-medium text-ink-soft">Routine day</p>
          <Segmented
            ariaLabel="Routine day type"
            size="xs"
            fill
            value={type}
            onChange={(t) => actions.setDayType(date, t)}
            options={DAY_TYPES.map((t) => ({
              value: t.id,
              label: t.id === 'exfoliate' ? 'Exfoliate' : t.label,
              indicatorClassName: TONE[t.tone].soft,
            }))}
          />
        </div>

        <div className="mb-4">
          <div className="mb-1.5 flex justify-between text-[13px]">
            <span className="font-medium text-ink-soft">Completion</span>
            <span className="tnum text-muted">{c.overall.pct}%</span>
          </div>
          <ProgressBar value={c.overall.pct} label={`Completion ${c.overall.pct}%`} />
        </div>

        <p className="mb-2 text-[13px] font-medium text-ink-soft">Agenda</p>
        <ul className="space-y-1.5">
          <AnimatePresence initial={false}>
            {events.map((e) => {
              const k = EVENT_KINDS[e.kind];
              return (
                <motion.li
                  key={e.id}
                  layout="position"
                  initial={{ opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, transition: { duration: 0.12 } }}
                  className="group flex items-center gap-3 rounded-xl border border-line px-3 py-2"
                >
                  <span className={cx('h-8 w-1 shrink-0 rounded-full', TONE[k.tone].dot)} aria-hidden />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[14px] font-medium">{e.title}</span>
                    <span className="block text-xs text-muted">
                      {e.time ? formatTime(e.time) : 'All day'} · {k.label}
                    </span>
                  </span>
                  <IconButton
                    icon={X}
                    label={`Delete ${e.title}`}
                    size="sm"
                    subtle
                    onClick={() => onRemove(e.id)}
                    className="opacity-0 group-hover:opacity-100 focus-visible:opacity-100 [@media(hover:none)]:opacity-100"
                  />
                </motion.li>
              );
            })}
          </AnimatePresence>
          {bills.map((b) => (
            <li key={b.id}>
              <button
                type="button"
                onClick={() => goTo('money')}
                className="press flex w-full items-center gap-3 rounded-xl border border-dashed border-line-strong px-3 py-2 text-left hover:bg-subtle/60"
              >
                <Receipt className="size-4 text-sand-700" aria-hidden />
                <span className="flex-1 text-[14px]">{b.name}</span>
                <span className="tnum flex items-center gap-1.5 text-[13px] text-muted">
                  {money.isForeign(b.currency) && <CurrencyBadge code={b.currency} />}
                  {money.fmtIn(b.amount, b.currency)}
                </span>
              </button>
            </li>
          ))}
          {events.length === 0 && bills.length === 0 && <li className="text-sm text-muted">Nothing scheduled.</li>}
        </ul>
      </Card>

      <Card title="Add to this day" icon={Plus}>
        <form onSubmit={submit} className="space-y-3">
          <input
            className={inputClass}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Physio appointment"
            aria-label="Event title"
          />
          <div className="grid grid-cols-2 gap-2">
            <input type="time" className={inputClass} value={time} onChange={(e) => setTime(e.target.value)} aria-label="Time (optional)" />
            <select className={selectClass} style={selectStyle} value={kind} onChange={(e) => setKind(e.target.value as EventKind)} aria-label="Type">
              {Object.entries(EVENT_KINDS).map(([id, k]) => (
                <option key={id} value={id}>
                  {k.label}
                </option>
              ))}
            </select>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="flex gap-1.5">
              {Object.entries(EVENT_KINDS).map(([id, k]) => (
                <Pill key={id} tone={k.tone} dot>
                  {k.label}
                </Pill>
              ))}
            </span>
            <Button type="submit" variant="primary" size="sm" icon={Plus} disabled={!title.trim()}>
              Add
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}
