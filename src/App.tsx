import { useCallback, useEffect, useRef, useState, type MouseEvent, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { TABS } from './config';
import { toISO } from './lib/date';
import { trainingFor } from './lib/gym';
import { warmPlatform } from './lib/platform';
import { dayTypeFor } from './lib/selectors';
import { ease, spring } from './motion/tokens';
import { ReduceMotionProvider, useSystemReducedMotion } from './motion/reduced-motion';
import { StoreProvider, useStore } from './state/store';
import { SyncProvider } from './state/sync';
import { NotificationsProvider } from './state/notifications';
import type { ISODate, TabId } from './types';
import { Dialog, useDialog } from './components/motion/Dialog';
import { ToastProvider } from './components/motion/Toast';
import { SettingsDialog } from './components/settings/SettingsDialog';
import { TopNav } from './components/TopNav';
import { useSlideDirection } from './components/WeekStrip';
import { Button } from './components/ui/primitives';
import { ErrorBoundary } from './components/ErrorBoundary';
import { FloralBackdrop, GlowBackdrop, isGlass, resolveTheme, useThemeSync } from './components/FloralBackdrop';
import { DrawerProvider, DrawerScreen, NavDrawer } from './components/NavDrawer';
import { ReminderBanners } from './components/ReminderBanners';
import { BodyView, SalahView } from './views/wellness/WellnessView';
import { CalendarView } from './views/CalendarView';
import { GroceriesView } from './views/GroceriesView';
import { GymView } from './views/gym/GymView';
import { RestTimerProvider } from './views/gym/timers';
import { MoneyView } from './views/money/MoneyView';
import { ProductsView } from './views/ProductsView';
import { SkinHairView } from './views/SkinHairView';
import { TodayView } from './views/today/TodayView';
import type { ViewProps } from './views/types';

const TAB_IDS = TABS.map((t) => t.id);

/** Tabs live in the URL hash (#today, #gym…) so views are linkable and Back works. */
function readHash(): TabId {
  const h = window.location.hash.slice(1);
  if (h === 'wellness') return 'body'; // the earlier combined tab
  return (TAB_IDS as string[]).includes(h) ? (h as TabId) : 'today';
}

/** Local "today", refreshed when the app regains focus or the clock passes midnight. */
function useToday(): ISODate {
  const [today, setToday] = useState(() => toISO(new Date()));
  useEffect(() => {
    const update = () => setToday(toISO(new Date()));
    const id = window.setInterval(update, 60_000);
    document.addEventListener('visibilitychange', update);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', update);
    };
  }, []);
  return today;
}

/**
 * View transition between tabs: direction-aware (content slides the way the
 * tab indicator travelled), short (exit 140 ms, enter ~300 ms on a spring),
 * and overlapping via popLayout, so the new view starts immediately instead of
 * waiting for the old one to leave. Under reduced motion only the fade remains.
 */
const viewVariants = {
  enter: (dir: number) => ({ opacity: 0, x: dir * 20 }),
  center: { opacity: 1, x: 0, transition: { x: spring.standard, opacity: { duration: 0.2, ease: 'linear' as const } } },
  exit: (dir: number) => ({ opacity: 0, x: dir * -20, transition: { duration: 0.14, ease: ease.accelerate } }),
};

export default function App() {
  return (
    <StoreProvider>
      <SyncProvider>
        <Shell />
      </SyncProvider>
    </StoreProvider>
  );
}

function Shell() {
  const { data } = useStore();
  const systemReduce = useSystemReducedMotion();
  const theme = resolveTheme(data);
  useThemeSync(theme);
  return (
    <ReduceMotionProvider force={data.prefs.reduceMotion}>
      <ToastProvider>
        <NotificationsProvider>
          <RestTimerProvider>
            <FloralBackdrop on={theme === 'floral'} />
            <GlowBackdrop on={isGlass(theme)} />
            <Main reduce={data.prefs.reduceMotion || systemReduce} />
          </RestTimerProvider>
        </NotificationsProvider>
      </ToastProvider>
    </ReduceMotionProvider>
  );
}

function Main({ reduce }: { reduce: boolean }) {
  const { data, actions, saveError } = useStore();
  const today = useToday();
  const [date, setDate] = useState<ISODate>(today);
  const [tab, setTabState] = useState<TabId>(readHash);
  const dir = useSlideDirection(TAB_IDS.indexOf(tab)) * (reduce ? 0 : 1);
  const settingsDialog = useDialog();
  const sampleDialog = useDialog();
  const clearDialog = useDialog();

  useEffect(() => warmPlatform(), []);

  // Follow the calendar day forward if the app stays open past midnight.
  const [lastToday, setLastToday] = useState(today);
  if (lastToday !== today) {
    setLastToday(today);
    if (date === lastToday) setDate(today);
  }

  useEffect(() => {
    const onHash = () => setTabState(readHash());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const tabRef = useRef(tab);
  tabRef.current = tab;
  const goTo = useCallback((next: TabId, nextDate?: ISODate) => {
    if (nextDate) setDate(nextDate);
    if (tabRef.current !== next && window.scrollY > 0) window.scrollTo({ top: 0 });
    setTabState(next);
    if (window.location.hash.slice(1) !== next) window.location.hash = next;
  }, []);

  const props: ViewProps = { date, setDate, today, goTo };
  const views: Record<TabId, ReactNode> = {
    today: <TodayView {...props} />,
    calendar: <CalendarView {...props} />,
    groceries: <GroceriesView {...props} />,
    'skin-hair': <SkinHairView {...props} />,
    gym: <GymView {...props} />,
    salah: <SalahView {...props} />,
    body: <BodyView {...props} />,
    products: <ProductsView today={today} />,
    money: <MoneyView {...props} />,
  };

  const settingsButton = useRef<HTMLElement | null>(null);
  const openFromSettings = (dialog: typeof sampleDialog) => (e: MouseEvent<HTMLElement>) => dialog.open(e);

  return (
    <DrawerProvider>
      <DrawerScreen>
        <TopNav
          tab={tab}
          onTab={(t) => goTo(t)}
          date={date}
          dayType={dayTypeFor(data, date)}
          dayTypeIsOverride={Boolean(data.byDate[date]?.dayType)}
          onDayType={(t) => actions.setDayType(date, t)}
          training={trainingFor(data, date)}
          splits={data.splits}
          trainingPlan={data.trainingPlan}
          onTraining={(id) => actions.setTraining(date, id)}
          onOpenSettings={(e) => {
            settingsButton.current = e.currentTarget;
            settingsDialog.open(e);
          }}
        />

        {saveError && (
          <div className="mx-auto max-w-[1240px] px-4 pt-3 sm:px-6">
            <p role="alert" className="rounded-xl bg-rose-50 px-4 py-2.5 text-[13px] text-rose-700">
              {saveError}
            </p>
          </div>
        )}
        <main className="relative mx-auto max-w-[1240px] pt-5 pr-[max(1rem,env(safe-area-inset-right))] pb-10 pl-[max(1rem,env(safe-area-inset-left))] sm:pt-6 sm:pr-[max(1.5rem,env(safe-area-inset-right))] sm:pl-[max(1.5rem,env(safe-area-inset-left))]">
          <AnimatePresence mode="popLayout" initial={false} custom={dir}>
            <motion.div
              key={tab}
              id={`panel-${tab}`}
              role="tabpanel"
              aria-labelledby={`tab-${tab}`}
              custom={dir}
              variants={viewVariants}
              initial="enter"
              animate="center"
              exit="exit"
            >
              {/* One broken view can't take the rest of the app down; switching tabs resets it. */}
              <ErrorBoundary key={tab} label={TABS.find((t) => t.id === tab)?.label ?? 'This view'}>
                {views[tab]}
              </ErrorBoundary>
            </motion.div>
          </AnimatePresence>
        </main>

        <footer className="mx-auto max-w-[1240px] pr-[max(1rem,env(safe-area-inset-right))] pb-[max(2.5rem,calc(env(safe-area-inset-bottom)+1.5rem))] pl-[max(1rem,env(safe-area-inset-left))] text-xs text-on-canvas transition-colors duration-500 sm:px-6">
          Starts with sample data on first visit. Everything you change is saved in this browser; back it up to Google Drive or a JSON file
          from Settings.
        </footer>
      </DrawerScreen>
      <NavDrawer tab={tab} onTab={(t) => goTo(t)} today={today} />

      <ReminderBanners goTo={goTo} />

      <SettingsDialog dialog={settingsDialog} onLoadSample={openFromSettings(sampleDialog)} onClear={openFromSettings(clearDialog)} />

      <Dialog
        dialog={sampleDialog}
        title="Load sample data?"
        description="This replaces everything you've entered with a realistic sample week. It can't be undone."
      >
        <div className="flex justify-end gap-2">
          <Button data-autofocus onClick={sampleDialog.close}>
            Cancel
          </Button>
          <Button
            variant="primary"
            onClick={() => {
              actions.loadSampleData();
              setDate(today);
              sampleDialog.close();
            }}
          >
            Load sample data
          </Button>
        </div>
      </Dialog>

      <Dialog
        dialog={clearDialog}
        title="Clear all data?"
        description="Removes every list, routine, bill, log, workout and note so you can start fresh. The exercise library, split templates and your settings stay. It can't be undone."
      >
        <div className="flex justify-end gap-2">
          <Button data-autofocus onClick={clearDialog.close}>
            Cancel
          </Button>
          <Button
            variant="danger"
            onClick={() => {
              actions.clearAllData();
              setDate(today);
              clearDialog.close();
            }}
          >
            Clear everything
          </Button>
        </div>
      </Dialog>
    </DrawerProvider>
  );
}
