import { useMemo, useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Plus, Search } from 'lucide-react';
import { cx } from '../../lib/format';
import { useStore } from '../../state/store';
import type { Exercise, ExerciseKind, MuscleGroup } from '../../types';
import { Segmented } from '../../components/motion/Segmented';
import { Button, inputClass, Pill, selectClass, selectStyle } from '../../components/ui/primitives';
import { muscleTone } from './EntryCards';

const MUSCLES: MuscleGroup[] = ['Chest', 'Back', 'Shoulders', 'Arms', 'Legs', 'Glutes', 'Core', 'Cardio', 'Mobility'];
type KindFilter = 'all' | ExerciseKind;

/** Exercise library: search, filter by type and muscle group, or create a custom move. */
export function ExercisePicker({ onPick, recentIds = [] }: { onPick: (ex: Exercise) => void; recentIds?: string[] }) {
  const { data, actions } = useStore();
  const [query, setQuery] = useState('');
  const [kind, setKind] = useState<KindFilter>('all');
  const [muscle, setMuscle] = useState<MuscleGroup | 'all'>('all');
  const [creating, setCreating] = useState(false);

  const groups = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = data.exercises.filter(
      (e) =>
        (kind === 'all' || e.kind === kind) &&
        (muscle === 'all' || e.muscle === muscle) &&
        (!q || `${e.name} ${e.equipment ?? ''} ${e.muscle}`.toLowerCase().includes(q)),
    );
    return MUSCLES.map((m) => ({ muscle: m, items: list.filter((e) => e.muscle === m) })).filter((g) => g.items.length);
  }, [data.exercises, query, kind, muscle]);

  return (
    <div>
      <label className="relative block">
        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" aria-hidden />
        <input
          data-autofocus
          className={cx(inputClass, 'pl-9')}
          placeholder="Search exercises"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          aria-label="Search exercises"
        />
      </label>
      <div className="no-scrollbar mt-3 overflow-x-auto">
        <Segmented<KindFilter>
          ariaLabel="Exercise type"
          size="xs"
          value={kind}
          onChange={setKind}
          options={[
            { value: 'all', label: 'All' },
            { value: 'strength', label: 'Strength' },
            { value: 'cardio', label: 'Cardio' },
            { value: 'mobility', label: 'Mobility' },
          ]}
        />
      </div>
      <div className="no-scrollbar mt-2 flex gap-1.5 overflow-x-auto pb-1" role="group" aria-label="Muscle group">
        {(['all', ...MUSCLES] as const).map((m) => (
          <button
            key={m}
            type="button"
            aria-pressed={muscle === m}
            onClick={() => setMuscle(m)}
            className={cx(
              'press h-8 shrink-0 rounded-full border px-3 text-xs font-medium',
              muscle === m ? 'border-ink bg-ink text-white' : 'border-line bg-white text-ink-soft hover:bg-subtle',
            )}
          >
            {m === 'all' ? 'Any muscle' : m}
          </button>
        ))}
      </div>

      <div className="mt-3 max-h-[min(46dvh,420px)] overflow-y-auto overscroll-contain rounded-xl border border-line">
        {groups.length === 0 && <p className="px-3 py-6 text-center text-sm text-muted">No exercises match.</p>}
        {groups.map((g) => (
          <div key={g.muscle}>
            <p className="sticky top-0 z-10 bg-subtle/95 px-3 py-1.5 text-[11px] font-semibold text-muted uppercase backdrop-blur">{g.muscle}</p>
            <ul>
              {g.items.map((e) => (
                <li key={e.id}>
                  <button
                    type="button"
                    onClick={() => onPick(e)}
                    className="press flex w-full items-center gap-3 px-3 py-2.5 text-left hover:bg-subtle/70"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[14px] font-medium">{e.name}</span>
                      <span className="block text-xs text-muted">
                        {e.equipment ?? '—'}
                        {recentIds.includes(e.id) && ' · in this session'}
                      </span>
                    </span>
                    <Pill tone={muscleTone(e.muscle)}>{e.kind === 'strength' ? (e.weighted === false ? 'Bodyweight' : 'Weights') : e.kind === 'cardio' ? 'Cardio' : 'Mobility'}</Pill>
                    <Plus className="size-4 text-muted" aria-hidden />
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      <div className="mt-3">
        <AnimatePresence initial={false} mode="popLayout">
          {creating ? (
            <motion.div key="form" initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, transition: { duration: 0.1 } }}>
              <CustomExerciseForm
                onCancel={() => setCreating(false)}
                onCreate={(ex) => {
                  const created = actions.addExercise(ex);
                  setCreating(false);
                  onPick(created);
                }}
              />
            </motion.div>
          ) : (
            <motion.div key="btn" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.08 } }}>
              <Button size="sm" variant="ghost" icon={Plus} onClick={() => setCreating(true)}>
                Create a custom exercise
              </Button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

function CustomExerciseForm({ onCreate, onCancel }: { onCreate: (ex: Omit<Exercise, 'id'>) => void; onCancel: () => void }) {
  const [name, setName] = useState('');
  const [kind, setKind] = useState<ExerciseKind>('strength');
  const [muscle, setMuscle] = useState<MuscleGroup>('Chest');
  const [weighted, setWeighted] = useState(true);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onCreate({
      name: name.trim(),
      kind,
      muscle: kind === 'cardio' ? 'Cardio' : kind === 'mobility' && muscle !== 'Core' ? 'Mobility' : muscle,
      weighted: kind === 'strength' ? weighted : undefined,
      equipment: kind === 'strength' ? (weighted ? 'Weights' : 'Bodyweight') : undefined,
    });
  };
  return (
    <form onSubmit={submit} className="space-y-2 rounded-xl bg-subtle/60 p-3">
      <input autoFocus className={inputClass} placeholder="Exercise name" value={name} onChange={(e) => setName(e.target.value)} aria-label="Exercise name" />
      <div className="grid grid-cols-2 gap-2">
        <select className={selectClass} style={selectStyle} value={kind} onChange={(e) => setKind(e.target.value as ExerciseKind)} aria-label="Type">
          <option value="strength">Strength</option>
          <option value="cardio">Cardio</option>
          <option value="mobility">Mobility / hold</option>
        </select>
        <select
          className={selectClass}
          style={selectStyle}
          value={muscle}
          onChange={(e) => setMuscle(e.target.value as MuscleGroup)}
          aria-label="Muscle group"
          disabled={kind === 'cardio'}
        >
          {MUSCLES.filter((m) => m !== 'Cardio').map((m) => (
            <option key={m}>{m}</option>
          ))}
        </select>
      </div>
      {kind === 'strength' && (
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={weighted} onChange={(e) => setWeighted(e.target.checked)} className="size-4 accent-[#2b2723]" />
          Uses external load (uncheck for bodyweight)
        </label>
      )}
      <div className="flex justify-end gap-2">
        <Button size="sm" variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
        <Button size="sm" type="submit" variant="primary" disabled={!name.trim()}>
          Create & add
        </Button>
      </div>
    </form>
  );
}
