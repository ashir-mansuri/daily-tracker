import { useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { CalendarClock, Clock, Plus, X } from 'lucide-react';
import { SCHEDULE_CATEGORIES } from '../../config';
import { formatDuration, formatTime, minutesOf } from '../../lib/date';
import { cx } from '../../lib/format';
import { getDay } from '../../lib/selectors';
import { useStore } from '../../state/store';
import type { ISODate, ScheduleCategory } from '../../types';
import { CheckMark } from '../../components/motion/Check';
import { Dialog, useDialog } from '../../components/motion/Dialog';
import { Button, Card, EmptyState, Field, IconButton, inputClass, Pill, selectClass, selectStyle } from '../../components/ui/primitives';

const DURATIONS = [10, 15, 20, 30, 45, 60, 90, 120];

export function ScheduleCard({ date, today }: { date: ISODate; today: ISODate }) {
  const { data, actions } = useStore();
  const day = getDay(data, date);
  const blocks = data.templates.schedule;
  const addDialog = useDialog();
  const done = blocks.filter((b) => day.scheduleDone.includes(b.id)).length;

  const now = new Date();
  const nowMin = now.getHours() * 60 + now.getMinutes();

  return (
    <Card
      title="Daily schedule"
      icon={Clock}
      subtitle={blocks.length ? `${done} of ${blocks.length} done` : undefined}
      action={
        <Button size="sm" icon={Plus} onClick={(e) => addDialog.open(e)}>
          Add block
        </Button>
      }
      bodyClassName="px-3 pb-3"
    >
      {blocks.length === 0 ? (
        <div className="px-2 pb-2">
          <EmptyState icon={CalendarClock} title="No time blocks yet">
            Add your first block to build a daily rhythm.
          </EmptyState>
        </div>
      ) : (
        <ol>
          <AnimatePresence initial={false}>
            {blocks.map((b) => {
              const checked = day.scheduleDone.includes(b.id);
              const cat = SCHEDULE_CATEGORIES[b.category];
              const start = minutesOf(b.time);
              const isNow = date === today && nowMin >= start && nowMin < start + b.durationMin;
              return (
                <motion.li
                  key={b.id}
                  layout="position"
                  initial={{ opacity: 0, y: -6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, transition: { duration: 0.12 } }}
                  className={cx('group flex items-center rounded-xl', isNow ? 'bg-subtle' : 'hover:bg-subtle/70')}
                >
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={checked}
                    onClick={() => actions.toggleSchedule(date, b.id)}
                    className="press flex min-w-0 flex-1 items-center gap-3 px-2 py-2.5 text-left"
                  >
                    <span className="tnum w-[3.9rem] shrink-0 text-[13px] text-muted">{formatTime(b.time)}</span>
                    <CheckMark checked={checked} />
                    <span className="flex min-w-0 flex-1 flex-col gap-1 sm:flex-row sm:items-center sm:gap-2">
                      <span
                        className={cx(
                          'truncate text-[14.5px] transition-colors duration-150',
                          checked ? 'text-muted line-through decoration-line-strong' : 'text-ink',
                        )}
                      >
                        {b.title}
                      </span>
                      <span className="flex shrink-0 flex-wrap gap-1.5">
                        {isNow && <Pill className="bg-ink text-on-ink">Now</Pill>}
                        <Pill>{formatDuration(b.durationMin)}</Pill>
                        <Pill tone={cat.tone} dot>
                          {cat.label}
                        </Pill>
                      </span>
                    </span>
                  </button>
                  <IconButton
                    icon={X}
                    label={`Remove “${b.title}” from the schedule`}
                    size="sm"
                    subtle
                    onClick={() => actions.removeScheduleBlock(b.id)}
                    className="mr-1 opacity-0 group-hover:opacity-100 focus-visible:opacity-100 [@media(hover:none)]:opacity-100"
                  />
                </motion.li>
              );
            })}
          </AnimatePresence>
        </ol>
      )}

      <Dialog dialog={addDialog} title="Add time block" description="Blocks repeat every day and count toward completion.">
        <AddBlockForm
          onSubmit={(block) => {
            actions.addScheduleBlock(block);
            addDialog.close();
          }}
          onCancel={addDialog.close}
        />
      </Dialog>
    </Card>
  );
}

function AddBlockForm({
  onSubmit,
  onCancel,
}: {
  onSubmit: (b: { time: string; title: string; durationMin: number; category: ScheduleCategory }) => void;
  onCancel: () => void;
}) {
  const [title, setTitle] = useState('');
  const [time, setTime] = useState('09:00');
  const [durationMin, setDuration] = useState(30);
  const [category, setCategory] = useState<ScheduleCategory>('wellness');
  const [error, setError] = useState('');

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return setError('Give the block a name.');
    onSubmit({ title: title.trim(), time, durationMin, category });
  };

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <Field label="What" error={error}>
        <input
          data-autofocus
          className={inputClass}
          value={title}
          onChange={(e) => (setTitle(e.target.value), setError(''))}
          placeholder="e.g. Evening walk"
        />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Start">
          <input type="time" className={inputClass} value={time} onChange={(e) => setTime(e.target.value || '09:00')} />
        </Field>
        <Field label="Duration">
          <select className={selectClass} style={selectStyle} value={durationMin} onChange={(e) => setDuration(Number(e.target.value))}>
            {DURATIONS.map((d) => (
              <option key={d} value={d}>
                {formatDuration(d)}
              </option>
            ))}
          </select>
        </Field>
      </div>
      <Field label="Category">
        <select className={selectClass} style={selectStyle} value={category} onChange={(e) => setCategory(e.target.value as ScheduleCategory)}>
          {Object.entries(SCHEDULE_CATEGORIES).map(([id, c]) => (
            <option key={id} value={id}>
              {c.label}
            </option>
          ))}
        </select>
      </Field>
      <div className="flex justify-end gap-2 pt-1">
        <Button onClick={onCancel}>Cancel</Button>
        <Button type="submit" variant="primary" icon={Plus}>
          Add block
        </Button>
      </div>
    </form>
  );
}
