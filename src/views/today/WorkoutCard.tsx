import { ArrowRight, Dumbbell, Moon } from 'lucide-react';
import { estimateMinutes, exerciseMap, sessionProgress, trainingFor } from '../../lib/gym';
import { cx } from '../../lib/format';
import { useStore } from '../../state/store';
import type { ISODate, TabId } from '../../types';
import { CheckButton } from '../../components/motion/Check';
import { ProgressBar } from '../../components/motion/Progress';
import { Button, Card, Pill } from '../../components/ui/primitives';

/** Today's scheduled workout with a one-tap completion toggle. */
export function WorkoutCard({ date, goTo }: { date: ISODate; goTo: (t: TabId) => void }) {
  const { data, actions } = useStore();
  const { split } = trainingFor(data, date);
  const session = data.workouts[date];
  const shown = session ? (data.splits.find((s) => s.id === session.splitId) ?? null) : split;
  const progress = sessionProgress(session, exerciseMap(data));
  const isTraining = Boolean(shown || session);

  return (
    <Card
      title="Workout"
      icon={Dumbbell}
      action={
        <Pill tone={shown?.tone ?? 'stone'} dot>
          {shown ? shown.name : session ? 'Freestyle' : 'Rest day'}
        </Pill>
      }
    >
      {isTraining ? (
        <>
          <p className="text-[13px] text-muted">
            {shown ? `${shown.focus} · ${shown.items.length} exercises · ~${estimateMinutes(shown)} min` : 'Freestyle session'}
          </p>
          {session && !session.completed && progress.total > 0 && (
            <div className="mt-3">
              <div className="mb-1 flex justify-between text-xs text-muted">
                <span>In progress</span>
                <span className="tnum">
                  {progress.done}/{progress.total}
                </span>
              </div>
              <ProgressBar value={progress.pct} label={`Workout ${progress.pct}% done`} />
            </div>
          )}
          <CheckButton
            checked={Boolean(session?.completed)}
            onToggle={() => actions.toggleWorkoutComplete(date)}
            className={cx(
              'mt-3 w-full rounded-xl border px-3 py-2.5',
              session?.completed ? 'border-sage-500/40 bg-sage-50' : 'border-line hover:bg-subtle/60',
            )}
            size={22}
          >
            <span className="text-[14px] font-medium">{session?.completed ? 'Workout complete' : 'Mark workout complete'}</span>
          </CheckButton>
        </>
      ) : (
        <p className="flex items-start gap-2 text-[13px] text-muted">
          <Moon className="mt-0.5 size-3.5 shrink-0" aria-hidden />
          Rest and recover. The Gym tab has a quick mobility split if you want to move.
        </p>
      )}
      <Button size="sm" className="mt-3 w-full" onClick={() => goTo('gym')}>
        {session && !session.completed ? 'Continue in Gym' : 'Open Gym'} <ArrowRight className="size-3.5" aria-hidden />
      </Button>
    </Card>
  );
}
