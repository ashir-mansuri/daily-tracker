import { useMemo } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ChevronLeft, ChevronRight, Dumbbell, Flag, Moon, NotebookPen, Play, Plus, RotateCcw, Trash2, Trophy } from 'lucide-react';
import { TONE } from '../../config';
import { addDays, formatLong, formatShort, relativeDay } from '../../lib/date';
import { cx } from '../../lib/format';
import { estimateMinutes, exerciseMap, formatClock, formatLoad, previousBest, sessionProgress, trainingFor } from '../../lib/gym';
import { spring, staggerDelay } from '../../motion/tokens';
import { useStore } from '../../state/store';
import type { SplitTemplate } from '../../types';
import { Dialog, useDialog } from '../../components/motion/Dialog';
import { ProgressBar } from '../../components/motion/Progress';
import { RollingNumber } from '../../components/motion/RollingNumber';
import { Segmented } from '../../components/motion/Segmented';
import { Button, Card, EmptyState, IconButton, inputClass, Pill } from '../../components/ui/primitives';
import type { ViewProps } from '../types';
import { CardioCard, MobilityCard, StrengthCard } from './EntryCards';
import { ExercisePicker } from './ExercisePicker';
import { HistoryCard, IntervalCard, TemplatesCard, WeekPlanCard } from './GymAside';
import { useTicker } from './timers';

export function GymView({ date, setDate, today }: ViewProps) {
  const { data, actions } = useStore();
  const exMap = useMemo(() => exerciseMap(data), [data]);
  const planned = trainingFor(data, date);
  const session = data.workouts[date];
  const activeSplit = session ? (data.splits.find((s) => s.id === session.splitId) ?? null) : planned.split;
  const unit = data.prefs.weightUnit;
  const progress = sessionProgress(session, exMap);
  const live = Boolean(session && !session.completed && session.startedAt);
  useTicker(live, 1000);
  const pickerDialog = useDialog();
  const discardDialog = useDialog();

  const elapsedSec = session?.startedAt ? ((session.completed ? (session.finishedAt ?? Date.now()) : Date.now()) - session.startedAt) / 1000 : 0;
  const volume = unit === 'kg' ? progress.volumeKg : progress.volumeKg * 2.20462;

  return (
    <div className="space-y-5">
      {/* ---------- Header ---------- */}
      <section className="rounded-3xl border border-line bg-card p-5 shadow-card sm:p-6" aria-label="Training for the day">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="flex items-center gap-1">
              <IconButton icon={ChevronLeft} label="Previous day" size="sm" subtle onClick={() => setDate(addDays(date, -1))} />
              <p className="text-[13px] text-muted">
                {formatLong(date)} · {relativeDay(date, today)}
              </p>
              <IconButton icon={ChevronRight} label="Next day" size="sm" subtle onClick={() => setDate(addDays(date, 1))} />
            </div>
            <h1 className="mt-1 flex items-center gap-3 text-[28px] leading-tight font-semibold tracking-[-0.02em]">
              {activeSplit ? activeSplit.name : session ? 'Freestyle session' : 'Rest day'}
              {activeSplit && <span className={cx('size-2.5 rounded-full', TONE[activeSplit.tone].dot)} aria-hidden />}
            </h1>
            <p className="mt-1 text-sm text-muted">
              {activeSplit
                ? `${activeSplit.focus} · ${activeSplit.items.length} exercises · ~${estimateMinutes(activeSplit)} min`
                : session
                  ? 'Add exercises as you go.'
                  : 'Recovery counts. A short mobility flow helps.'}
            </p>
          </div>

          {session && (
            <div className="w-full sm:w-[260px]">
              <div className="flex items-baseline justify-between gap-3">
                <span className="text-[13px] font-medium text-ink-soft">
                  {session.completed ? 'Completed' : session.startedAt ? 'In progress' : 'Logged'}
                </span>
                <span className="tnum text-xl font-semibold">{session.startedAt ? formatClock(elapsedSec) : '—'}</span>
              </div>
              <ProgressBar value={progress.pct} label={`Workout ${progress.pct}% done`} className="mt-2" height="h-2" fillClassName={session.completed ? 'bg-sage-500' : 'bg-ink'} />
              <p className="mt-1.5 flex justify-between text-xs text-muted">
                <span>
                  <RollingNumber value={progress.done} /> of {progress.total} sets & blocks
                </span>
                {volume > 0 && (
                  <span className="tnum">
                    {Math.round(volume).toLocaleString('en-IN')} {unit === 'kg' ? 'kg' : 'lb'} volume
                  </span>
                )}
              </p>
            </div>
          )}
        </div>

        {/* Which training for this day (before starting) */}
        {!session && (
          <div className="no-scrollbar mt-5 overflow-x-auto pb-1">
            <Segmented<string>
              ariaLabel="Training for this day"
              size="sm"
              value={planned.split?.id ?? 'rest'}
              onChange={(v) => actions.setTraining(date, v === 'rest' ? null : v)}
              options={[
                ...data.splits.map((s) => ({
                  value: s.id,
                  label: (
                    <span className="flex items-center gap-1.5">
                      <span className={cx('size-1.5 rounded-full', TONE[s.tone].dot)} aria-hidden />
                      {s.name}
                    </span>
                  ),
                })),
                { value: 'rest', label: 'Rest', icon: Moon },
              ]}
            />
          </div>
        )}

        {session && (
          <div className="mt-5 flex flex-wrap gap-2">
            {session.completed ? (
              <Button size="sm" icon={RotateCcw} onClick={() => actions.reopenWorkout(date)}>
                Reopen workout
              </Button>
            ) : (
              <Button variant="primary" icon={Flag} onClick={() => actions.finishWorkout(date)}>
                Finish workout
              </Button>
            )}
            <Button size={session.completed ? 'sm' : 'md'} icon={Plus} onClick={(e) => pickerDialog.open(e)}>
              Add exercise
            </Button>
            <Button size={session.completed ? 'sm' : 'md'} variant="ghost" icon={Trash2} onClick={(e) => discardDialog.open(e)} className="ml-auto text-rose-700">
              Discard
            </Button>
          </div>
        )}
      </section>

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-5">
          {session ? (
            <>
              <ul className="relative space-y-3">
                <AnimatePresence mode="popLayout" initial={false}>
                  {session.entries.map((entry) => {
                    const ex = exMap.get(entry.exerciseId);
                    if (!ex) return null;
                    const props = { date, entry, exercise: ex, unit, actions, best: ex.kind === 'strength' ? previousBest(data, ex.id, date) : null };
                    return ex.kind === 'strength' ? (
                      <StrengthCard key={entry.id} {...props} />
                    ) : ex.kind === 'cardio' ? (
                      <CardioCard key={entry.id} {...props} />
                    ) : (
                      <MobilityCard key={entry.id} {...props} />
                    );
                  })}
                </AnimatePresence>
              </ul>
              {session.entries.length === 0 && (
                <EmptyState icon={Dumbbell} title="No exercises yet">
                  Add from the library to start logging.
                </EmptyState>
              )}
              <Card title="Session notes" icon={NotebookPen}>
                <textarea
                  value={session.notes}
                  onChange={(e) => actions.setWorkoutNotes(date, e.target.value)}
                  rows={3}
                  aria-label="Session notes"
                  placeholder="How did it feel? Anything to change next time?"
                  className={cx(inputClass, 'h-auto min-h-24 resize-y py-2.5 leading-relaxed')}
                />
              </Card>
            </>
          ) : (
            <PlanPreview split={planned.split} onStart={(splitId) => actions.startWorkout(date, splitId)} date={date} />
          )}
        </div>

        <aside className="space-y-5" aria-label="Plan and tools">
          <WeekPlanCard date={date} onSelect={setDate} />
          <IntervalCard />
          <TemplatesCard />
          <HistoryCard date={date} onSelect={setDate} />
        </aside>
      </div>

      <Dialog dialog={pickerDialog} title="Add exercise" description="Strength, cardio or mobility, from the library or your own." width={520}>
        <ExercisePicker
          recentIds={session?.entries.map((e) => e.exerciseId)}
          onPick={(ex) => {
            actions.addWorkoutEntry(date, ex);
            pickerDialog.close();
          }}
        />
      </Dialog>

      <Dialog dialog={discardDialog} title="Discard this workout?" description="Everything logged for this day's session is removed. It can't be undone.">
        <div className="flex justify-end gap-2">
          <Button data-autofocus onClick={discardDialog.close}>
            Keep it
          </Button>
          <Button
            variant="danger"
            onClick={() => {
              actions.discardWorkout(date);
              discardDialog.close();
            }}
          >
            Discard
          </Button>
        </div>
      </Dialog>
    </div>
  );
}

/** Before a session starts: the planned split with targets and personal bests. */
function PlanPreview({ split, onStart, date }: { split: SplitTemplate | null; onStart: (splitId: string | null) => void; date: string }) {
  const { data } = useStore();
  const exMap = exerciseMap(data);
  const unit = data.prefs.weightUnit;

  if (!split) {
    return (
      <Card>
        <EmptyState icon={Moon} title="Rest day">
          Pick a split above to train anyway, or log a freestyle session.
        </EmptyState>
        <div className="mt-4 flex justify-center">
          <Button icon={Play} onClick={() => onStart(null)}>
            Start freestyle session
          </Button>
        </div>
      </Card>
    );
  }

  return (
    <Card
      title="Today's plan"
      icon={Dumbbell}
      subtitle={`${split.items.length} exercises`}
      action={
        <Button variant="primary" icon={Play} onClick={() => onStart(split.id)}>
          Start workout
        </Button>
      }
      bodyClassName="px-3 pb-3"
    >
      <ol>
        {split.items.map((item, i) => {
          const ex = exMap.get(item.exerciseId);
          if (!ex) return null;
          const best = ex.kind === 'strength' ? previousBest(data, ex.id, date) : null;
          const target = item.sets
            ? `${item.sets} × ${item.reps ?? '—'}`
            : item.durationMin
              ? `${item.durationMin} min`
              : item.interval
                ? `${item.interval.rounds} rounds · ${item.interval.workSec}s / ${item.interval.restSec}s`
                : `${item.rounds ?? 2} rounds${item.holdSec ? ` · ${item.holdSec}s hold` : ''}`;
          return (
            <motion.li
              key={item.id}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0, transition: { ...spring.standard, delay: staggerDelay(i, 0.03) } }}
              className="flex items-center gap-3 rounded-xl px-2 py-2.5"
            >
              <span className="tnum grid size-7 shrink-0 place-items-center rounded-full bg-subtle text-xs font-semibold text-ink-soft">{i + 1}</span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[14.5px] font-medium">{ex.name}</span>
                <span className="block text-xs text-muted">
                  {target}
                  {item.restSec ? ` · rest ${formatClock(item.restSec)}` : ''}
                </span>
              </span>
              {best && (
                <Pill tone="sand" className="max-sm:hidden">
                  <Trophy className="size-3" aria-hidden />
                  {ex.weighted === false ? 'BW' : formatLoad(best.loadKg, unit)} × {best.reps}
                </Pill>
              )}
              {best && <span className="text-[11px] text-muted max-sm:hidden">{formatShort(best.date)}</span>}
            </motion.li>
          );
        })}
      </ol>
    </Card>
  );
}
