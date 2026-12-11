import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import { BellRing, Check, X } from 'lucide-react';
import { toISO } from '../lib/date';
import { ease, spring } from '../motion/tokens';
import { useNotifications } from '../state/notifications';
import { useStore } from '../state/store';
import type { TabId } from '../types';
import { Button } from './ui/primitives';

/**
 * In-app alert when a reminder fires while the app is open. Slides down from
 * the top edge (where notifications live on phones), stacks up to three with
 * layout animation, and stays until dismissed. Salah reminders get a one-tap
 * "Prayed" action.
 */
export function ReminderBanners({ goTo }: { goTo: (t: TabId) => void }) {
  const { banners, dismiss } = useNotifications();
  const { data, actions } = useStore();

  return createPortal(
    <div
      role="region"
      aria-label="Reminders"
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 top-[calc(env(safe-area-inset-top)+0.5rem)] z-[110] flex flex-col items-center gap-2 px-3"
    >
      <AnimatePresence initial={false}>
        {banners.map((b) => {
          const rule = data.notificationRules.find((r) => r.id === b.ruleId);
          const prayer = rule?.kind === 'salah' ? rule.prayer : null;
          return (
            <motion.div
              key={b.key}
              layout
              initial={{ opacity: 0, y: -18, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1, transition: spring.standard }}
              exit={{ opacity: 0, y: -10, transition: { duration: 0.15, ease: ease.accelerate } }}
              className="pointer-events-auto flex w-full max-w-[440px] items-start gap-3 rounded-2xl border border-line bg-white p-3 pr-2 shadow-pop"
              data-reminder={b.ruleId}
            >
              <span className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-full bg-rose-50 text-rose-700" aria-hidden>
                <BellRing className="size-4" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[14px] font-semibold">{b.title}</p>
                {b.body && <p className="text-[13px] text-ink-soft">{b.body}</p>}
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {prayer && (
                    <Button
                      size="sm"
                      variant="primary"
                      icon={Check}
                      onClick={() => {
                        actions.setPrayerStatus(toISO(b.at), prayer, 'on-time');
                        dismiss(b.key);
                      }}
                    >
                      Prayed
                    </Button>
                  )}
                  <Button
                    size="sm"
                    onClick={() => {
                      goTo(b.tab);
                      dismiss(b.key);
                    }}
                  >
                    Open
                  </Button>
                </div>
              </div>
              <button
                type="button"
                aria-label={`Dismiss ${b.title}`}
                onClick={() => dismiss(b.key)}
                className="press grid size-9 shrink-0 place-items-center rounded-full text-muted hover:bg-subtle hover:text-ink"
              >
                <X className="size-4" aria-hidden />
              </button>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>,
    document.body,
  );
}
