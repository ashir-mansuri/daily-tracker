import { Fragment, useEffect, useState, type ReactNode, type Ref } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Minus, Plus, Timer, Trophy, X } from 'lucide-react';
import { TONE } from '../../config';
import { formatShort } from '../../lib/date';
import { cx } from '../../lib/format';
import { displayLoad, formatClock, formatLoad, toKg, type Best } from '../../lib/gym';
import { spring } from '../../motion/tokens';
import type { Exercise, ISODate, WeightUnit, WorkoutEntry } from '../../types';
import { CheckMark } from '../../components/motion/Check';
import { Button, IconButton, Pill } from '../../components/ui/primitives';
import { HoldTimer, IntervalTimer, primeAudio, useRestTimer } from './timers';
import type { Actions } from '../../state/store';

const MUSCLE_TONE: Record<string, 'rose' | 'sky' | 'sand' | 'sage' | 'lilac' | 'stone'> = {
  Chest: 'rose',
  Back: 'sky',
  Shoulders: 'lilac',
  Arms: 'sand',
  Legs: 'sage',
  Glutes: 'sage',
  Core: 'stone',
  Cardio: 'rose',
  Mobility: 'sky',
};
export const muscleTone = (m: string) => MUSCLE_TONE[m] ?? 'stone';

/**
 * Numeric input that keeps the user's draft while focused ("62." stays "62.")
 * and commits a parsed value on blur or Enter.
 */
export function NumberCell({
  value,
  onCommit,
  label,
  placeholder,
  decimals = true,
  className,
}: {
  value: string;
  onCommit: (raw: string) => void;
  label: string;
  placeholder?: string;
  decimals?: boolean;
  className?: string;
}) {
  const [draft, setDraft] = useState(value);
  const [focused, setFocused] = useState(false);
  useEffect(() => {
    if (!focused) setDraft(value);
  }, [value, focused]);
  return (
    <input
      inputMode={decimals ? 'decimal' : 'numeric'}
      aria-label={label}
      placeholder={placeholder}
      value={draft}
      onFocus={(e) => {
        setFocused(true);
        e.currentTarget.select();
      }}
      onChange={(e) => setDraft(e.target.value.replace(decimals ? /[^\d.,]/g : /\D/g, '').replace(',', '.'))}
      onBlur={() => {
        setFocused(false);
        if (draft !== value) onCommit(draft);
      }}
      onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
      className={cx(
        'tnum h-10 w-full min-w-0 rounded-lg border border-line bg-white px-2 text-center text-[15px] outline-none placeholder:text-muted/60 focus:border-ink-soft focus:ring-3 focus:ring-ink/8',
        className,
      )}
    />
  );
}

const num = (raw: string) => {
  const n = parseFloat(raw);
  return Number.isFinite(n) && n >= 0 ? n : null;
};

interface CardProps {
  date: ISODate;
  entry: WorkoutEntry;
  exercise: Exercise;
  unit: WeightUnit;
  actions: Actions;
  best: Best | null;
  ref?: Ref<HTMLLIElement>;
}

function CardShell({
  exercise,
  onRemove,
  aside,
  children,
  ref,
  done,
}: {
  exercise: Exercise;
  onRemove: () => void;
  aside?: ReactNode;
  children: ReactNode;
  ref?: Ref<HTMLLIElement>;
  done: boolean;
}) {
  return (
    <motion.li
      ref={ref}
      layout="position"
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.98, transition: { duration: 0.12 } }}
      transition={spring.standard}
      className={cx('rounded-2xl border bg-card shadow-card transition-colors duration-200', done ? 'border-sage-500/35' : 'border-line')}
    >
      <header className="flex items-start gap-3 px-4 pt-3.5 pb-2 sm:px-5">
        <div className="min-w-0 flex-1">
          <h3 className="text-[15px] leading-snug font-semibold">{exercise.name}</h3>
          <div className="mt-1 flex flex-wrap items-center gap-1.5">
            <Pill tone={muscleTone(exercise.muscle)} dot>
              {exercise.muscle}
            </Pill>
            {exercise.equipment && <span className="text-xs text-muted">{exercise.equipment}</span>}
            {aside}
          </div>
        </div>
        <IconButton icon={X} label={`Remove ${exercise.name}`} size="sm" subtle onClick={onRemove} className="-mr-2" />
      </header>
      <div className="px-4 pb-4 sm:px-5">{children}</div>
    </motion.li>
  );
}

/* ---------- Strength / weights ---------- */

export function StrengthCard({ date, entry, exercise, unit, actions, best, ref }: CardProps) {
  const rest = useRestTimer();
  const weighted = exercise.weighted !== false;
  const targetLow = parseInt(entry.targetReps ?? '', 10);
  const doneSets = entry.sets.filter((s) => s.done).length;

  return (
    <CardShell
      ref={ref}
      exercise={exercise}
      done={entry.sets.length > 0 && doneSets === entry.sets.length}
      onRemove={() => actions.removeWorkoutEntry(date, entry.id)}
      aside={
        best && (
          <span className="inline-flex items-center gap-1 rounded-full bg-sand-50 px-2 py-0.5 text-[11.5px] leading-5 font-medium text-sand-700">
            <Trophy className="size-3" aria-hidden />
            Prev best {weighted ? formatLoad(best.loadKg, unit) : 'BW'} × {best.reps}
            <span className="font-normal opacity-75">· {formatShort(best.date)}</span>
          </span>
        )
      }
    >
      <p className="mb-2 text-xs text-muted">
        Target {entry.sets.length} × {entry.targetReps ?? '—'} · Rest {formatClock(entry.restSec)}
        <span className="float-right tnum">
          {doneSets}/{entry.sets.length} sets
        </span>
      </p>
      <div className="grid grid-cols-[2rem_minmax(0,1fr)_minmax(0,1fr)_2.75rem] items-center gap-x-2 gap-y-1.5">
        <span className="text-[11px] font-medium text-muted uppercase">
          Set
        </span>
        <span className="text-center text-[11px] font-medium text-muted uppercase">
          {weighted ? unit : 'Load'}
        </span>
        <span className="text-center text-[11px] font-medium text-muted uppercase">
          Reps
        </span>
        <span>
          <span className="sr-only-text">Done</span>
        </span>
        {entry.sets.map((s, i) => (
            <Fragment key={s.id}>
              <span className={cx('tnum text-sm font-medium', s.done ? 'text-muted' : 'text-ink')}>
                {i + 1}
              </span>
              <span>
                {weighted ? (
                  <NumberCell
                    label={`Set ${i + 1} load in ${unit}`}
                    value={displayLoad(s.loadKg, unit)}
                    placeholder="0"
                    onCommit={(raw) => {
                      const v = num(raw);
                      actions.patchSet(date, entry.id, s.id, { loadKg: v == null ? null : toKg(v, unit) });
                    }}
                    className={s.done ? 'bg-subtle/70 text-ink-soft' : undefined}
                  />
                ) : (
                  <span className="grid h-10 place-items-center rounded-lg bg-subtle/70 text-sm text-muted">BW</span>
                )}
              </span>
              <span>
                <NumberCell
                  label={`Set ${i + 1} reps`}
                  decimals={false}
                  value={s.reps == null ? '' : String(s.reps)}
                  placeholder={Number.isFinite(targetLow) ? String(targetLow) : '0'}
                  onCommit={(raw) => actions.patchSet(date, entry.id, s.id, { reps: raw === '' ? null : Math.round(num(raw) ?? 0) })}
                  className={s.done ? 'bg-subtle/70 text-ink-soft' : undefined}
                />
              </span>
              <span className="flex justify-center">
                <button
                  type="button"
                  role="checkbox"
                  aria-checked={s.done}
                  aria-label={`Set ${i + 1} done`}
                  onClick={() => {
                    primeAudio();
                    const done = !s.done;
                    // Logging an empty set takes the target reps, so one tap is enough.
                    const reps = done && s.reps == null && Number.isFinite(targetLow) ? targetLow : s.reps;
                    actions.patchSet(date, entry.id, s.id, { done, reps });
                    if (done) rest.start(entry.restSec, exercise.name);
                  }}
                  className="press grid size-11 place-items-center rounded-full"
                >
                  <CheckMark checked={s.done} size={26} />
                </button>
              </span>
            </Fragment>
          ))}
      </div>
      <div className="mt-2 flex gap-1.5">
        <Button size="sm" variant="ghost" icon={Plus} onClick={() => actions.addSet(date, entry.id)}>
          Add set
        </Button>
        {entry.sets.length > 1 && (
          <Button size="sm" variant="ghost" icon={Minus} onClick={() => actions.removeSet(date, entry.id, entry.sets[entry.sets.length - 1].id)}>
            Remove last
          </Button>
        )}
      </div>
    </CardShell>
  );
}

/* ---------- Cardio & conditioning ---------- */

export function CardioCard({ date, entry, exercise, actions, ref }: CardProps) {
  const [showTimer, setShowTimer] = useState(Boolean(entry.interval));
  const interval = entry.interval ?? { workSec: 40, restSec: 20, rounds: 8 };
  const fields: [keyof WorkoutEntry, string, string][] = [
    ['durationMin', 'Duration', 'min'],
    ['distanceKm', 'Distance', 'km'],
    ['calories', 'Calories', 'kcal'],
  ];
  return (
    <CardShell ref={ref} exercise={exercise} done={entry.done} onRemove={() => actions.removeWorkoutEntry(date, entry.id)}>
      <div className="grid grid-cols-3 gap-2">
        {fields.map(([key, label, unitLabel]) => (
          <label key={key} className="block">
            <span className="mb-1 block text-[11px] font-medium text-muted uppercase">
              {label} <span className="normal-case">({unitLabel})</span>
            </span>
            <NumberCell
              label={`${label} in ${unitLabel}`}
              value={entry[key] == null ? '' : String(entry[key])}
              decimals={key === 'distanceKm'}
              placeholder="0"
              onCommit={(raw) => actions.patchEntry(date, entry.id, { [key]: num(raw) })}
            />
          </label>
        ))}
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <DoneToggle done={entry.done} onToggle={() => actions.patchEntry(date, entry.id, { done: !entry.done })} />
        <Button size="sm" variant="ghost" icon={Timer} onClick={() => setShowTimer((s) => !s)} aria-expanded={showTimer}>
          {showTimer ? 'Hide interval timer' : 'Interval timer'}
        </Button>
      </div>
      <AnimatePresence initial={false}>
        {showTimer && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, transition: { duration: 0.1 } }}
            className="mt-3"
          >
            <IntervalTimer
              compact
              config={interval}
              onConfig={(c) => actions.patchEntry(date, entry.id, { interval: c })}
              onComplete={(sec) =>
                actions.patchEntry(date, entry.id, {
                  interval,
                  done: true,
                  durationMin: Math.max(entry.durationMin ?? 0, Math.round(sec / 60)),
                })
              }
            />
          </motion.div>
        )}
      </AnimatePresence>
    </CardShell>
  );
}

/* ---------- Mobility / bodyweight ---------- */

export function MobilityCard({ date, entry, exercise, actions, ref }: CardProps) {
  const rounds = entry.rounds ?? 3;
  const doneRounds = entry.roundsDone ?? 0;
  const setRounds = (n: number) => {
    const v = Math.max(0, Math.min(rounds, n));
    actions.patchEntry(date, entry.id, { roundsDone: v, done: v >= rounds });
  };
  return (
    <CardShell ref={ref} exercise={exercise} done={entry.done} onRemove={() => actions.removeWorkoutEntry(date, entry.id)}>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
        <div>
          <p className="mb-1 text-[11px] font-medium text-muted uppercase">Rounds</p>
          <div className="flex items-center gap-2">
            <IconButton icon={Minus} label="One round less" size="sm" onClick={() => setRounds(doneRounds - 1)} disabled={doneRounds === 0} />
            <span className="tnum min-w-[3.5rem] text-center text-lg font-semibold">
              {doneRounds}
              <span className="text-sm font-normal text-muted"> / {rounds}</span>
            </span>
            <IconButton icon={Plus} label="One more round" size="sm" onClick={() => setRounds(doneRounds + 1)} disabled={doneRounds >= rounds} />
          </div>
        </div>
        <div className="w-24">
          <p className="mb-1 text-[11px] font-medium text-muted uppercase">Hold (s)</p>
          <NumberCell
            label="Hold seconds"
            decimals={false}
            value={entry.holdSec ? String(entry.holdSec) : ''}
            placeholder="—"
            onCommit={(raw) => actions.patchEntry(date, entry.id, { holdSec: num(raw) ? Math.round(num(raw)!) : undefined })}
          />
        </div>
        {entry.holdSec ? (
          <div className="self-end">
            <HoldTimer seconds={entry.holdSec} label={exercise.name} onDone={() => setRounds(doneRounds + 1)} />
          </div>
        ) : null}
      </div>
      <div className="mt-3">
        <DoneToggle done={entry.done} onToggle={() => actions.patchEntry(date, entry.id, { done: !entry.done, roundsDone: entry.done ? doneRounds : rounds })} />
      </div>
      <div className="mt-3 flex gap-1" aria-hidden>
        {Array.from({ length: rounds }, (_, i) => (
          <span key={i} className={cx('h-1.5 flex-1 rounded-full transition-colors duration-200', i < doneRounds ? TONE.sage.dot : 'bg-subtle')} />
        ))}
      </div>
    </CardShell>
  );
}

function DoneToggle({ done, onToggle }: { done: boolean; onToggle: () => void }) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={done}
      onClick={onToggle}
      className={cx(
        'press flex h-10 items-center gap-2 rounded-full border px-3.5 text-[13px] font-semibold',
        done ? 'border-sage-500/40 bg-sage-50 text-sage-700' : 'border-line bg-white hover:bg-subtle',
      )}
    >
      <CheckMark checked={done} size={18} />
      {done ? 'Done' : 'Mark done'}
    </button>
  );
}
