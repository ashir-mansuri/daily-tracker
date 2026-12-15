import { useMemo, useState, type FormEvent, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Bell, BellOff, BellRing, CalendarArrowDown, CircleCheck, Plus, Share, SquarePlus, Trash2, Volume2 } from 'lucide-react';
import { PRAYER_LABEL, REMINDER_PRESETS } from '../../data/wellness';
import { formatMedium, formatTime, toISO } from '../../lib/date';
import { cx } from '../../lib/format';
import { buildIcs, ICS_FILENAME } from '../../lib/ics';
import { saveTextFile } from '../../lib/platform';
import { prayerTimesFor, toHHMM } from '../../lib/prayer';
import { upcoming } from '../../lib/reminders';
import { useNow } from '../../lib/useNow';
import { spring } from '../../motion/tokens';
import { useNotifications } from '../../state/notifications';
import { useStore } from '../../state/store';
import type { CustomRule, CycleRule, NotificationRule, SalahRule } from '../../types';
import { Toggle } from '../../components/motion/Toggle';
import { useToast } from '../../components/motion/Toast';
import { Button, Card, IconButton, inputClass, selectClass, selectStyle } from '../../components/ui/primitives';

const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const OFFSETS = [0, 5, 10, 15, 30];

const rowMotion = {
  layout: true,
  initial: { opacity: 0, y: -6 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, transition: { duration: 0.12 } },
  transition: spring.standard,
} as const;

/**
 * Reminders for one page: the Salah page manages prayer reminders, the Body
 * page cycle and custom ones. Permission, chime and the calendar export are
 * shared, so both pages show them.
 */
export function NotificationsCard({ today, scope }: { today: string; scope: 'salah' | 'body' }) {
  const { data, actions } = useStore();
  const toast = useToast();
  const now = useNow();
  const female = data.bodyProfile.sex === 'female';
  const rules = data.notificationRules;
  const salah = rules.filter((r): r is SalahRule => r.kind === 'salah');
  const cycle = rules.filter((r): r is CycleRule => r.kind === 'cycle');
  const custom = rules.filter((r): r is CustomRule => r.kind === 'custom');
  const times = prayerTimesFor(data.salahSettings, today);
  const next = useMemo(() => {
    const kinds = new Map(rules.map((r) => [r.id, r.kind]));
    return upcoming(data, now, toISO(now), 12)
      .filter((o) => (scope === 'salah' ? kinds.get(o.ruleId) === 'salah' : kinds.get(o.ruleId) !== 'salah'))
      .slice(0, 3);
  }, [data, now, rules, scope]);

  const exportIcs = async () => {
    const { text, count } = buildIcs(data, today);
    if (!count) {
      toast({ message: 'Turn on a reminder first', detail: 'The calendar file only includes reminders that are on.', tone: 'error' });
      return;
    }
    const outcome = await saveTextFile(ICS_FILENAME, text, 'text/calendar');
    if (outcome === 'saved') {
      toast({
        message: `Calendar alerts ready (${count})`,
        detail: 'Open the file to add them to your calendar. Re-download after changing times.',
        tone: 'success',
      });
    } else if (outcome === 'failed') {
      toast({ message: 'Couldn’t save the calendar file', tone: 'error' });
    }
  };

  return (
    <Card title={scope === 'salah' ? 'Salah reminders' : 'Reminders'} icon={Bell} subtitle={scope === 'body' ? (female ? 'Cycle & custom' : 'Custom') : undefined}>
      <div className="space-y-4">
        <PermissionPanel />

        <ChimeRow />

        {scope === 'salah' && (
          <Group title="Prayers">
            {salah.map((r) => {
              const at = new Date(times.at[r.prayer].getTime() - r.offsetMin * 60_000);
              return (
                <RuleRow
                  key={r.id}
                  rule={r}
                  label={PRAYER_LABEL[r.prayer]}
                  detail={`Today ${formatTime(toHHMM(at))}`}
                  nowrap
                  controls={
                    <select
                      aria-label={`${PRAYER_LABEL[r.prayer]} reminder timing`}
                      className={cx(selectClass, 'h-9 w-[8.5rem] shrink-0 text-[13px]')}
                      style={selectStyle}
                      value={r.offsetMin}
                      onChange={(e) => actions.updateRule(r.id, { offsetMin: Number(e.target.value) })}
                    >
                      {OFFSETS.map((m) => (
                        <option key={m} value={m}>
                          {m ? `${m} min before` : 'At the time'}
                        </option>
                      ))}
                    </select>
                  }
                />
              );
            })}
          </Group>
        )}

        <AnimatePresence initial={false}>
          {scope === 'body' && female && (
            <motion.div key="cycle" {...rowMotion}>
              <Group title="Period & ovulation">
                {!data.cycleData.lastPeriodStart && <p className="px-1 text-xs text-muted">Add your last period in the Cycle card to get these.</p>}
                {cycle.map((r) => (
                  <RuleRow
                    key={r.id}
                    rule={r}
                    label={r.event === 'period' ? 'Expected period' : 'Ovulation window starts'}
                    detail={`at ${formatTime(r.time)}`}
                    controls={
                      <div className="flex w-full gap-1.5 sm:w-auto">
                        <select
                          aria-label={`${r.event === 'period' ? 'Period' : 'Ovulation'} reminder days before`}
                          className={cx(selectClass, 'h-9 min-w-[8.75rem] flex-1 text-[13px]')}
                          style={selectStyle}
                          value={r.daysBefore}
                          onChange={(e) => actions.updateRule(r.id, { daysBefore: Number(e.target.value) })}
                        >
                          {[0, 1, 2, 3, 5, 7].map((d) => (
                            <option key={d} value={d}>
                              {d === 0 ? 'On the day' : `${d} day${d === 1 ? '' : 's'} before`}
                            </option>
                          ))}
                        </select>
                        <input
                          type="time"
                          aria-label={`${r.event === 'period' ? 'Period' : 'Ovulation'} reminder time`}
                          className={cx(inputClass, 'h-9 w-[8rem] shrink-0 text-[13px]')}
                          value={r.time}
                          onChange={(e) => /^\d{2}:\d{2}$/.test(e.target.value) && actions.updateRule(r.id, { time: e.target.value })}
                        />
                      </div>
                    }
                  />
                ))}
              </Group>
            </motion.div>
          )}
        </AnimatePresence>

        {scope === 'body' && (
          <Group title="Custom">
            <AnimatePresence initial={false}>
              {custom.map((r) => (
                <motion.div key={r.id} {...rowMotion}>
                  <RuleRow
                    rule={r}
                    label={r.title}
                    detail={`${formatTime(r.time)} · ${daysLabel(r.days)}`}
                    controls={<IconButton icon={Trash2} label={`Delete ${r.title}`} size="sm" subtle onClick={() => actions.removeRule(r.id)} />}
                  />
                </motion.div>
              ))}
            </AnimatePresence>
            <AddCustomForm onAdd={(r) => actions.addRule(r)} />
          </Group>
        )}

        <div className="rounded-2xl bg-subtle/60 p-3">
          <p className="text-[13px] font-medium text-ink-soft">Up next</p>
          {next.length ? (
            <ul className="mt-1.5 space-y-1">
              <AnimatePresence initial={false}>
                {next.map((o) => (
                  <motion.li key={o.key} {...rowMotion} className="flex items-baseline justify-between gap-3 text-[13px]">
                    <span className="truncate">{o.title}</span>
                    <span className="tnum shrink-0 text-muted">
                      {toISO(o.at) === toISO(now) ? 'Today' : formatMedium(toISO(o.at))}, {formatTime(toHHMM(o.at))}
                    </span>
                  </motion.li>
                ))}
              </AnimatePresence>
            </ul>
          ) : (
            <p className="mt-1 text-[13px] text-muted">Nothing scheduled. Turn on a reminder above.</p>
          )}
        </div>

        <div>
          <Button className="w-full" icon={CalendarArrowDown} onClick={exportIcs}>
            Download calendar alerts (.ics)
          </Button>
          <p className="mt-1.5 text-xs text-muted">
            Your phone’s calendar alerts you even when this app is closed. One file holds all your reminders that are on: Salah for the
            next 30 days, the next three cycles and your custom ones. Download again after changing times.
          </p>
        </div>
      </div>
    </Card>
  );
}

function daysLabel(days: number[]): string {
  if (days.length === 7) return 'Every day';
  if (days.length === 5 && days.every((d) => d < 5)) return 'Weekdays';
  if (days.length === 2 && days.includes(5) && days.includes(6)) return 'Weekends';
  return days.map((d) => WEEKDAYS[d].slice(0, 3)).join(', ');
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section aria-label={`${title} reminders`}>
      <h3 className="mb-1.5 text-xs font-semibold tracking-wide text-muted uppercase">{title}</h3>
      <div className="space-y-1.5">{children}</div>
    </section>
  );
}

function RuleRow({
  rule,
  label,
  detail,
  controls,
  nowrap = false,
}: {
  rule: NotificationRule;
  label: string;
  detail: string;
  controls?: ReactNode;
  nowrap?: boolean;
}) {
  const { actions } = useStore();
  return (
    <div
      className={cx(
        'flex items-center gap-x-3 gap-y-2 rounded-xl border px-3 py-2 transition-colors duration-150',
        nowrap ? 'flex-nowrap' : 'flex-wrap',
        rule.enabled ? 'border-line bg-field' : 'border-line bg-subtle/40',
      )}
    >
      <button
        type="button"
        role="switch"
        aria-checked={rule.enabled}
        aria-label={`${label} reminder`}
        onClick={() => actions.updateRule(rule.id, { enabled: !rule.enabled })}
        className={cx('flex flex-1 items-center gap-3 text-left', nowrap ? 'min-w-0' : 'min-w-[150px]')}
      >
        <Toggle on={rule.enabled} />
        <span className="min-w-0">
          <span className={cx('block truncate text-[14px] font-medium transition-colors duration-150', !rule.enabled && 'text-ink-soft')}>{label}</span>
          <span className="block truncate text-xs text-muted">{detail}</span>
        </span>
      </button>
      {controls}
    </div>
  );
}

function ChimeRow() {
  const { data, actions } = useStore();
  const { playChime } = useNotifications();
  const on = data.prefs.reminderChime;
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      onClick={() => {
        actions.setReminderChime(!on);
        if (!on) playChime(); // a preview doubles as the audio unlock browsers need
      }}
      className="flex w-full items-center justify-between gap-3 rounded-xl border border-line px-3 py-2 text-left"
    >
      <span className="flex items-center gap-2.5">
        <Volume2 className="size-4 text-muted" aria-hidden />
        <span>
          <span className="block text-[14px] font-medium">Chime</span>
          <span className="block text-xs text-muted">A soft sound with in-app alerts</span>
        </span>
      </span>
      <Toggle on={on} />
    </button>
  );
}

function PermissionPanel() {
  const { permission, ios, standalone, request, sendTest } = useNotifications();
  const toast = useToast();
  const test = async () => {
    const via = await sendTest();
    toast({ message: via === 'system' ? 'Test notification sent' : 'Test alert shown', detail: via === 'banner' ? 'System notifications are off, so only the in-app alert appears.' : undefined });
  };

  let body: ReactNode;
  if (permission === 'granted') {
    body = (
      <Status icon={CircleCheck} tone="sage" title="Notifications are on" text="Reminders also appear as system notifications while the app is open or in a background tab." />
    );
  } else if (permission === 'preview') {
    body = (
      <Status
        icon={BellOff}
        tone="stone"
        title="Not available in this preview"
        text="Open the app on its own site (for example your GitHub Pages link) to allow notifications. In-app alerts and the calendar file work here."
      />
    );
  } else if (permission === 'unsupported' && ios && !standalone) {
    body = (
      <div className="rounded-xl border border-sky-500/30 bg-sky-50 p-3">
        <p className="text-[14px] font-semibold text-sky-700">On iPhone, add the app to your Home Screen first</p>
        <ol className="mt-2 space-y-1.5 text-[13px] text-ink-soft">
          <li className="flex items-start gap-2">
            <Share className="mt-0.5 size-4 shrink-0 text-sky-700" aria-hidden />
            <span>
              In Safari, tap <strong>Share</strong>.
            </span>
          </li>
          <li className="flex items-start gap-2">
            <SquarePlus className="mt-0.5 size-4 shrink-0 text-sky-700" aria-hidden />
            <span>
              Choose <strong>Add to Home Screen</strong>, then <strong>Add</strong>.
            </span>
          </li>
          <li className="flex items-start gap-2">
            <BellRing className="mt-0.5 size-4 shrink-0 text-sky-700" aria-hidden />
            <span>
              Open <strong>Daily</strong> from your Home Screen and tap <strong>Allow notifications</strong> here. Needs iOS 16.4 or later.
            </span>
          </li>
        </ol>
        <p className="mt-2 text-xs text-muted">Home Screen apps keep their own data, so export a backup from Settings before switching.</p>
      </div>
    );
  } else if (permission === 'unsupported') {
    body = (
      <Status icon={BellOff} tone="stone" title="System notifications aren’t supported here" text="In-app alerts and the calendar file still work." />
    );
  } else if (permission === 'denied') {
    body = (
      <Status
        icon={BellOff}
        tone="rose"
        title="Notifications are blocked"
        text={
          ios
            ? 'Turn them back on in iPhone Settings → Notifications → Daily.'
            : 'Allow them again in your browser’s site settings (the icon next to the address), then reload.'
        }
      />
    );
  } else {
    body = (
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line p-3">
        <p className="min-w-[180px] flex-1 text-[13px] text-ink-soft">Get system notifications for these reminders while the app is open or in the background.</p>
        <Button
          variant="primary"
          icon={BellRing}
          onClick={async () => {
            const result = await request();
            if (result === 'granted') toast({ message: 'Notifications allowed', tone: 'success' });
            else if (result === 'denied') toast({ message: 'Notifications were declined', detail: 'In-app alerts still work.' });
          }}
        >
          Allow notifications
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {body}
      <Button size="sm" variant="ghost" icon={Bell} onClick={test}>
        Send a test
      </Button>
    </div>
  );
}

function Status({ icon: Icon, tone, title, text }: { icon: typeof Bell; tone: 'sage' | 'stone' | 'rose'; title: string; text: string }) {
  return (
    <div
      className={cx(
        'flex items-start gap-2.5 rounded-xl border p-3',
        tone === 'sage' && 'border-sage-500/30 bg-sage-50',
        tone === 'rose' && 'border-rose-500/30 bg-rose-50',
        tone === 'stone' && 'border-line bg-subtle/60',
      )}
    >
      <Icon
        className={cx('mt-0.5 size-4 shrink-0', tone === 'sage' ? 'text-sage-700' : tone === 'rose' ? 'text-rose-700' : 'text-muted')}
        aria-hidden
      />
      <div>
        <p className={cx('text-[14px] font-semibold', tone === 'sage' && 'text-sage-700', tone === 'rose' && 'text-rose-700')}>{title}</p>
        <p className="text-[13px] text-ink-soft">{text}</p>
      </div>
    </div>
  );
}

function AddCustomForm({ onAdd }: { onAdd: (r: CustomRule) => void }) {
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [time, setTime] = useState('20:00');
  const [days, setDays] = useState<number[]>([0, 1, 2, 3, 4, 5, 6]);
  const [error, setError] = useState<string | null>(null);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const t = title.trim();
    if (!t) return setError('Give the reminder a title.');
    if (!days.length) return setError('Pick at least one day.');
    if (!/^\d{2}:\d{2}$/.test(time)) return setError('Pick a time.');
    onAdd({ id: 'new', kind: 'custom', enabled: true, title: t.slice(0, 80), body: body.trim().slice(0, 200), time, days: [...days].sort((a, b) => a - b) });
    setTitle('');
    setBody('');
    setError(null);
    setOpen(false);
  };

  return (
    <AnimatePresence initial={false} mode="popLayout">
      {open ? (
        <motion.form key="form" {...rowMotion} onSubmit={submit} className="space-y-2.5 rounded-xl border border-line p-3">
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Presets">
            {REMINDER_PRESETS.map((p) => (
              <button
                key={p.title}
                type="button"
                onClick={() => {
                  setTitle(p.title);
                  setBody(p.body);
                  setTime(p.time);
                  setError(null);
                }}
                className="press h-8 rounded-full border border-line bg-field px-3 text-[12.5px] text-ink-soft hover:bg-subtle [@media(pointer:coarse)]:h-10"
              >
                {p.title}
              </button>
            ))}
          </div>
          <div className="grid gap-2 sm:grid-cols-[1fr_7rem]">
            <input
              className={inputClass}
              placeholder="Title, e.g. Evening walk"
              aria-label="Reminder title"
              value={title}
              maxLength={80}
              onChange={(e) => setTitle(e.target.value)}
              autoFocus
            />
            <input type="time" className={inputClass} aria-label="Reminder time" value={time} onChange={(e) => setTime(e.target.value)} />
          </div>
          <input
            className={inputClass}
            placeholder="Note (optional)"
            aria-label="Reminder note"
            value={body}
            maxLength={200}
            onChange={(e) => setBody(e.target.value)}
          />
          <div className="flex flex-wrap gap-1" role="group" aria-label="Repeat on">
            {WEEKDAYS.map((d, i) => {
              const on = days.includes(i);
              return (
                <button
                  key={d}
                  type="button"
                  aria-pressed={on}
                  aria-label={d}
                  onClick={() => setDays(on ? days.filter((x) => x !== i) : [...days, i])}
                  className={cx(
                    'press grid size-9 place-items-center rounded-full border text-[12.5px] font-semibold transition-colors duration-150',
                    on ? 'border-ink bg-ink text-on-ink' : 'border-line bg-field text-ink-soft hover:bg-subtle',
                  )}
                >
                  {d[0]}
                </button>
              );
            })}
          </div>
          {error && (
            <p role="alert" className="text-xs text-rose-700">
              {error}
            </p>
          )}
          <div className="flex justify-end gap-2">
            <Button size="sm" variant="ghost" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button size="sm" variant="primary" type="submit">
              Add reminder
            </Button>
          </div>
        </motion.form>
      ) : (
        <motion.div key="btn" {...rowMotion}>
          <Button size="sm" icon={Plus} onClick={() => setOpen(true)}>
            Add a reminder
          </Button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
