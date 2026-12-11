import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { CalendarRange, History, LayoutList, Plus, Timer, X } from 'lucide-react';
import { TONE } from '../../config';
import { addDays, formatMedium, formatWeekdayShort, startOfWeek, weekdayIndex } from '../../lib/date';
import { cx } from '../../lib/format';
import { estimateMinutes, exerciseMap, formatClock, sessionProgress } from '../../lib/gym';
import { spring } from '../../motion/tokens';
import { useStore } from '../../state/store';
import type { IntervalConfig, ISODate, SplitTemplate } from '../../types';
import { CheckMark } from '../../components/motion/Check';
import { Dialog, useDialog } from '../../components/motion/Dialog';
import { Button, Card, IconButton, selectClass, selectStyle } from '../../components/ui/primitives';
import { ExercisePicker } from './ExercisePicker';
import { IntervalTimer } from './timers';

/* ---------- Weekly plan ---------- */

export function WeekPlanCard({ date, onSelect }: { date: ISODate; onSelect: (d: ISODate) => void }) {
  const { data, actions } = useStore();
  const monday = startOfWeek(date);
  const selectedIdx = weekdayIndex(date);
  return (
    <Card title="Weekly plan" icon={CalendarRange} subtitle="training & rest days" bodyClassName="px-3 pb-3">
      <ul className="space-y-1">
        {data.trainingPlan.map((splitId, i) => {
          const d = addDays(monday, i);
          const split = data.splits.find((s) => s.id === splitId);
          const done = data.workouts[d]?.completed;
          return (
            <li key={i} className={cx('flex items-center gap-2 rounded-xl px-2 py-1', i === selectedIdx && 'bg-subtle')}>
              <button
                type="button"
                onClick={() => onSelect(d)}
                className="press h-9 w-11 shrink-0 rounded-lg text-left text-[13px] font-medium"
                aria-label={`Go to ${formatMedium(d)}`}
              >
                {formatWeekdayShort(d)}
              </button>
              <span className={cx('size-1.5 shrink-0 rounded-full', split ? TONE[split.tone].dot : 'bg-line-strong')} aria-hidden />
              <select
                aria-label={`${formatWeekdayShort(d)} training`}
                value={splitId ?? ''}
                onChange={(e) => actions.setTrainingPlan(i, e.target.value || null)}
                className={cx(selectClass, 'h-9 flex-1 text-[13px]')}
                style={selectStyle}
              >
                <option value="">Rest day</option>
                {data.splits.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
              <span className="grid w-6 place-items-center" aria-label={done ? 'Workout completed' : undefined}>
                {done && <CheckMark checked size={18} />}
              </span>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}

/* ---------- Split templates ---------- */

export function TemplatesCard() {
  const { data } = useStore();
  const dialog = useDialog();
  const [editing, setEditing] = useState<string | null>(null);
  const split = data.splits.find((s) => s.id === editing) ?? null;
  return (
    <Card title="Split templates" icon={LayoutList} bodyClassName="px-3 pb-3">
      <ul>
        {data.splits.map((s) => (
          <li key={s.id}>
            <button
              type="button"
              onClick={(e) => {
                setEditing(s.id);
                dialog.open(e);
              }}
              className="press flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left hover:bg-subtle/70"
            >
              <span className={cx('size-2 shrink-0 rounded-full', TONE[s.tone].dot)} aria-hidden />
              <span className="min-w-0 flex-1">
                <span className="block text-[14px] font-medium">{s.name}</span>
                <span className="block truncate text-xs text-muted">{s.focus}</span>
              </span>
              <span className="tnum shrink-0 text-xs text-muted">
                {s.items.length} · ~{estimateMinutes(s)}m
              </span>
            </button>
          </li>
        ))}
      </ul>
      <Dialog dialog={dialog} title={split ? `${split.name} template` : 'Template'} description={split?.focus} width={520}>
        {split && <TemplateEditor split={split} />}
      </Dialog>
    </Card>
  );
}

function TemplateEditor({ split }: { split: SplitTemplate }) {
  const { data, actions } = useStore();
  const exMap = exerciseMap(data);
  const [adding, setAdding] = useState(false);
  return (
    <div>
      <AnimatePresence mode="popLayout" initial={false}>
        {adding ? (
          <motion.div key="picker" initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 16, transition: { duration: 0.12 } }} transition={spring.standard}>
            <ExercisePicker
              recentIds={split.items.map((i) => i.exerciseId)}
              onPick={(ex) => {
                actions.addSplitItem(split.id, ex);
                setAdding(false);
              }}
            />
            <Button size="sm" variant="ghost" className="mt-2" onClick={() => setAdding(false)}>
              Back to template
            </Button>
          </motion.div>
        ) : (
          <motion.div key="list" initial={{ opacity: 0, x: -16 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -16, transition: { duration: 0.12 } }} transition={spring.standard}>
            <ol className="divide-y divide-line rounded-xl border border-line">
              <AnimatePresence initial={false}>
                {split.items.map((item, i) => {
                  const ex = exMap.get(item.exerciseId);
                  if (!ex) return null;
                  const target = item.sets
                    ? `${item.sets} × ${item.reps ?? '—'}`
                    : item.durationMin
                      ? `${item.durationMin} min`
                      : item.interval
                        ? `${item.interval.rounds} × ${item.interval.workSec}s/${item.interval.restSec}s`
                        : `${item.rounds ?? 2} rounds${item.holdSec ? ` × ${item.holdSec}s` : ''}`;
                  return (
                    <motion.li
                      key={item.id}
                      layout="position"
                      exit={{ opacity: 0, transition: { duration: 0.1 } }}
                      className="flex items-center gap-3 px-3 py-2"
                    >
                      <span className="tnum w-5 text-sm text-muted">{i + 1}</span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[14px] font-medium">{ex.name}</span>
                        <span className="block text-xs text-muted">
                          {target}
                          {item.restSec ? ` · rest ${formatClock(item.restSec)}` : ''}
                        </span>
                      </span>
                      <IconButton icon={X} label={`Remove ${ex.name} from ${split.name}`} size="sm" subtle onClick={() => actions.removeSplitItem(split.id, item.id)} />
                    </motion.li>
                  );
                })}
              </AnimatePresence>
            </ol>
            <Button size="sm" icon={Plus} className="mt-3" onClick={() => setAdding(true)}>
              Add exercise
            </Button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/* ---------- Standalone interval timer ---------- */

export function IntervalCard() {
  const [config, setConfig] = useState<IntervalConfig>({ workSec: 30, restSec: 15, rounds: 10 });
  return (
    <Card title="Interval timer" icon={Timer} subtitle="HIIT & EMOM">
      <IntervalTimer config={config} onConfig={setConfig} />
    </Card>
  );
}

/* ---------- History ---------- */

export function HistoryCard({ date, onSelect }: { date: ISODate; onSelect: (d: ISODate) => void }) {
  const { data } = useStore();
  const exMap = exerciseMap(data);
  const unit = data.prefs.weightUnit;
  const recent = Object.entries(data.workouts)
    .filter(([, s]) => s.completed)
    .sort((a, b) => b[0].localeCompare(a[0]))
    .slice(0, 6);
  return (
    <Card title="Recent sessions" icon={History} bodyClassName="px-3 pb-3">
      {recent.length === 0 && <p className="px-2 pb-2 text-sm text-muted">Finished workouts show up here.</p>}
      <ul>
        {recent.map(([d, s]) => {
          const split = data.splits.find((x) => x.id === s.splitId);
          const p = sessionProgress(s, exMap);
          const mins = s.startedAt && s.finishedAt ? Math.round((s.finishedAt - s.startedAt) / 60_000) : null;
          const volume = unit === 'kg' ? p.volumeKg : p.volumeKg * 2.20462;
          return (
            <li key={d}>
              <button
                type="button"
                onClick={() => onSelect(d)}
                className={cx('press flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left hover:bg-subtle/70', d === date && 'bg-subtle')}
              >
                <span className={cx('size-2 shrink-0 rounded-full', split ? TONE[split.tone].dot : 'bg-muted')} aria-hidden />
                <span className="min-w-0 flex-1">
                  <span className="block text-[13.5px] font-medium">{split?.name ?? 'Freestyle'}</span>
                  <span className="block text-xs text-muted">{formatMedium(d)}</span>
                </span>
                <span className="text-right text-xs text-muted">
                  {mins != null && <span className="tnum block">{mins} min</span>}
                  {volume > 0 && (
                    <span className="tnum block">
                      {Math.round(volume).toLocaleString('en-IN')} {unit === 'kg' ? 'kg' : 'lb'}
                    </span>
                  )}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      {recent.length > 0 && (
        <p className="px-2 pt-1 text-[11.5px] text-muted">
          Volume is load × reps across completed sets.
        </p>
      )}
    </Card>
  );
}
