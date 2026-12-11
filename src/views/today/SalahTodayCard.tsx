import { motion } from 'motion/react';
import { ArrowRight, Moon } from 'lucide-react';
import { PRAYERS } from '../../data/wellness';
import { formatTime } from '../../lib/date';
import { cx } from '../../lib/format';
import { nextPrayer, prayerTimesFor, salahCount, toHHMM } from '../../lib/prayer';
import { untilLabel, useNow } from '../../lib/useNow';
import { spring } from '../../motion/tokens';
import { useStore } from '../../state/store';
import type { ISODate, TabId } from '../../types';
import { Button, Card, Pill } from '../../components/ui/primitives';

/** Remaining prayers on Today: tap one to mark it prayed on time (tap again to clear). */
export function SalahTodayCard({ date, today, goTo }: { date: ISODate; today: ISODate; goTo: (t: TabId) => void }) {
  const { data, actions } = useStore();
  const times = prayerTimesFor(data.salahSettings, date);
  const log = data.salahByDate[date];
  const now = useNow();
  const next = date === today ? nextPrayer(times, now) : null;
  const { done } = salahCount(log);

  return (
    <Card
      title="Salah"
      icon={Moon}
      action={
        <Pill tone={done === 5 ? 'sage' : 'stone'} dot>
          {done}/5
        </Pill>
      }
    >
      <ul className="grid grid-cols-5 gap-1.5">
        {PRAYERS.map((p) => {
          const s = log?.prayers[p.id];
          return (
            <li key={p.id}>
              <button
                type="button"
                aria-pressed={Boolean(s)}
                aria-label={`${p.label} ${formatTime(times.hhmm[p.id])}: ${s === 'on-time' ? 'prayed on time' : s === 'late' ? 'prayed late' : 'not yet'}`}
                onClick={() => actions.setPrayerStatus(date, p.id, s ? null : 'on-time')}
                className={cx(
                  'press relative flex w-full flex-col items-center gap-0.5 rounded-xl border px-1 py-2 transition-colors duration-150',
                  s === 'on-time' && 'border-sage-500/40 bg-sage-50 text-sage-700',
                  s === 'late' && 'border-sand-500/40 bg-sand-50 text-sand-700',
                  !s && 'border-line bg-white text-ink hover:bg-subtle/60',
                  next?.id === p.id && !s && 'ring-2 ring-sky-500/40',
                )}
              >
                <motion.span
                  className="text-[12.5px] font-semibold"
                  key={s ?? 'none'}
                  initial={{ scale: s ? 0.85 : 1 }}
                  animate={{ scale: 1 }}
                  transition={spring.playful}
                >
                  {p.label}
                </motion.span>
                <span className="tnum text-[10.5px] opacity-75">{formatTime(times.hhmm[p.id]).replace(/ (am|pm)$/, '')}</span>
              </button>
            </li>
          );
        })}
      </ul>
      <p className="mt-2.5 text-[13px] text-muted">
        {next ? (
          <>
            Next: <span className="font-medium text-ink-soft">{PRAYERS.find((p) => p.id === next.id)?.label}</span> at{' '}
            {formatTime(toHHMM(next.at))} · {untilLabel(next.at, now)}
          </>
        ) : done === 5 ? (
          'All five prayed today.'
        ) : (
          `${5 - done} still to log`
        )}
      </p>
      <Button size="sm" className="mt-3 w-full" onClick={() => goTo('wellness')}>
        Open Salah tracker <ArrowRight className="size-3.5" aria-hidden />
      </Button>
    </Card>
  );
}
