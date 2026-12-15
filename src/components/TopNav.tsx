import { useEffect, useRef, type KeyboardEvent, type MouseEvent, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Check, ChevronDown, Dumbbell, Moon, RotateCcw, Settings2 } from 'lucide-react';
import { DAY_TYPE_BY_ID, DAY_TYPES, TABS, TONE } from '../config';
import { cycleDayType } from '../lib/cycle';
import { formatMedium, weekdayIndex } from '../lib/date';
import { cx } from '../lib/format';
import { spring } from '../motion/tokens';
import { useReduceMotion } from '../motion/reduced-motion';
import type { DayTypeId, ISODate, SplitTemplate, TabId } from '../types';
import { MenuButton } from './NavDrawer';
import { Popover } from './motion/Popover';

/* ---------- Tabs ---------- */

/**
 * Primary navigation. One shared `layoutId` pill glides to the active tab on a
 * snappy spring and retargets mid-flight on rapid taps. On phones the strip
 * runs edge to edge and its tabs start at the left (after the safe-area
 * inset); it scrolls sideways with soft edge fades, short labels and 40 px
 * targets. A change scrolls only as far as needed to show the active tab with
 * a peek of its neighbour, so the row stays anchored left (no centring jump).
 * The pill lives inside the scroller, so it stays on its tab while scrolling.
 */
function Tabs({ tab, onChange }: { tab: TabId; onChange: (t: TabId) => void }) {
  const refs = useRef<Record<string, HTMLButtonElement | null>>({});
  const scroller = useRef<HTMLDivElement>(null);
  const reduce = useReduceMotion();

  const first = useRef(true);
  useEffect(() => {
    const el = refs.current[tab];
    const box = scroller.current;
    const instant = first.current || reduce;
    first.current = false;
    if (!el || !box || box.scrollWidth <= box.clientWidth) return;
    // Scroll only the strip (scrollIntoView would also scroll the page), and only as far as needed.
    const style = getComputedStyle(box);
    const padL = parseFloat(style.paddingLeft) || 0;
    const padR = parseFloat(style.paddingRight) || 0;
    const peek = 28; // keep part of the neighbouring tab visible as a scroll cue
    const b = box.getBoundingClientRect();
    const r = el.getBoundingClientRect();
    const start = r.left - b.left + box.scrollLeft; // tab's position in scroll coordinates
    const end = start + r.width;
    let left: number | null = null;
    if (start - peek < box.scrollLeft + padL) left = Math.max(0, start - padL - peek);
    else if (end + peek > box.scrollLeft + box.clientWidth - padR) left = end + peek + padR - box.clientWidth;
    if (left !== null) box.scrollTo({ left, behavior: instant ? 'auto' : 'smooth' });
  }, [tab, reduce]);

  const onKeyDown = (e: KeyboardEvent) => {
    const i = TABS.findIndex((t) => t.id === tab);
    const delta = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    let next = -1;
    if (delta) next = (i + delta + TABS.length) % TABS.length;
    if (e.key === 'Home') next = 0;
    if (e.key === 'End') next = TABS.length - 1;
    if (next < 0) return;
    e.preventDefault();
    onChange(TABS[next].id);
    refs.current[TABS[next].id]?.focus();
  };

  return (
    <div
      ref={scroller}
      className={cx(
        'no-scrollbar flex justify-start overflow-x-auto overscroll-x-contain py-0.5',
        'max-xl:[mask-image:linear-gradient(to_right,transparent,#000_14px,#000_calc(100%-14px),transparent)]',
        // Phones: bleed to the screen edges, tabs start after the left safe-area inset.
        'max-sm:-mr-[max(1rem,env(safe-area-inset-right))] max-sm:-ml-[max(1rem,env(safe-area-inset-left))] max-sm:pr-[max(1rem,env(safe-area-inset-right))] max-sm:pl-[max(1rem,env(safe-area-inset-left))]',
        'sm:-mx-6 sm:px-6 lg:mx-0 lg:px-0',
      )}
    >
      <div role="tablist" aria-label="Sections" onKeyDown={onKeyDown} className="flex w-max shrink-0 rounded-full bg-strip p-1 transition-colors duration-500">
        {TABS.map((t) => {
          const active = t.id === tab;
          return (
            <button
              key={t.id}
              ref={(el) => {
                refs.current[t.id] = el;
              }}
              id={`tab-${t.id}`}
              type="button"
              role="tab"
              aria-selected={active}
              aria-controls={`panel-${t.id}`}
              aria-label={t.label}
              tabIndex={active ? 0 : -1}
              onClick={() => onChange(t.id)}
              className={cx(
                'press group relative z-0 flex h-10 items-center gap-1.5 rounded-full px-3.5 text-[13.5px] font-medium whitespace-nowrap lg:h-9',
                active ? 'text-on-pill' : 'text-strip-ink hover:text-ink',
              )}
            >
              {active ? (
                <motion.span
                  layoutId="nav-active-indicator"
                  className="absolute inset-0 -z-10 rounded-full bg-white shadow-card"
                  transition={spring.snappy}
                />
              ) : (
                <span className="absolute inset-0 -z-20 rounded-full bg-white/0 transition-colors duration-150 group-hover:bg-hover" />
              )}
              <span className="sm:hidden">{t.short}</span>
              <span className="max-sm:hidden min-[1440px]:hidden">{t.mid ?? t.label}</span>
              <span className="hidden min-[1440px]:inline">{t.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/* ---------- Day type + training selector ---------- */

function DayMenu({
  date,
  value,
  isOverride,
  onChange,
  training,
  splits,
  plannedSplitId,
  onTraining,
}: {
  date: ISODate;
  value: DayTypeId;
  isOverride: boolean;
  onChange: (t: DayTypeId | undefined) => void;
  training: { split: SplitTemplate | null; isOverride: boolean };
  splits: SplitTemplate[];
  plannedSplitId: string | null;
  onTraining: (id: string | null | undefined) => void;
}) {
  const def = DAY_TYPE_BY_ID[value];
  const cycle = DAY_TYPE_BY_ID[cycleDayType(date)];
  const trainingLabel = training.split ? training.split.name : 'Rest';
  const plannedName = splits.find((s) => s.id === plannedSplitId)?.name ?? 'Rest';

  return (
    <Popover
      label="Day type and training"
      align="end"
      width={320}
      trigger={(p) => (
        <button
          {...p}
          type="button"
          aria-label={`${formatMedium(date)}: ${def.label}, ${training.split ? `${trainingLabel} training day` : 'rest day'}. Change`}
          className={cx(
            'press flex h-10 items-center gap-2 rounded-full pr-2.5 pl-3 text-[13px] font-medium lg:h-9',
            TONE[def.tone].pill,
          )}
        >
          <motion.span
            className={cx('size-2 shrink-0 rounded-full', TONE[def.tone].dot)}
            key={value}
            initial={{ scale: 0.4 }}
            animate={{ scale: 1 }}
            transition={spring.playful}
          />
          {/* Each label rolls vertically when its mode changes. */}
          <RollingLabel id={value}>{def.label}</RollingLabel>
          <span className="h-3.5 w-px bg-current opacity-25" aria-hidden />
          <span className="flex items-center gap-1 opacity-85">
            {training.split ? <Dumbbell className="size-3.5" aria-hidden /> : <Moon className="size-3.5" aria-hidden />}
            <RollingLabel id={trainingLabel}>
              <span className="max-[400px]:hidden">{trainingLabel}</span>
            </RollingLabel>
          </span>
          <ChevronDown className="size-3.5 opacity-70" aria-hidden />
        </button>
      )}
    >
      {(close) => (
        <div className="max-h-[min(70dvh,560px)] overflow-y-auto overscroll-contain">
          <p className="px-3 pt-2 pb-1.5 text-xs text-muted">Skin & hair routine · {formatMedium(date)}</p>
          {DAY_TYPES.map((d) => {
            const active = d.id === value;
            return (
              <button
                key={d.id}
                type="button"
                role="menuitemradio"
                aria-checked={active}
                onClick={() => {
                  onChange(d.id);
                  close();
                }}
                className="press flex w-full items-start gap-3 rounded-xl px-3 py-2 text-left hover:bg-subtle focus-visible:bg-subtle"
              >
                <span className={cx('mt-1.5 size-2 shrink-0 rounded-full', TONE[d.tone].dot)} aria-hidden />
                <span className="flex-1">
                  <span className="block text-sm font-medium">{d.label}</span>
                  <span className="block text-xs text-muted">{d.description}</span>
                </span>
                {active && <Check className="mt-1 size-4 text-ink" aria-hidden />}
              </button>
            );
          })}
          <button
            type="button"
            role="menuitem"
            disabled={!isOverride}
            onClick={() => {
              onChange(undefined);
              close();
            }}
            className="press flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-[13px] hover:bg-subtle disabled:opacity-50 disabled:hover:bg-transparent"
          >
            <RotateCcw className="size-3.5 text-muted" aria-hidden />
            <span>
              Follow 4-day cycle <span className="text-muted">· {cycle.label}</span>
            </span>
          </button>

          <div className="my-1.5 h-px bg-line" />
          <p className="px-3 pt-1 pb-1.5 text-xs text-muted">Training</p>
          <div className="grid grid-cols-2 gap-1 px-1.5 pb-1">
            {[...splits.map((s) => ({ id: s.id as string | null, name: s.name, tone: s.tone })), { id: null, name: 'Rest day', tone: 'stone' as const }].map(
              (s) => {
                const active = (training.split?.id ?? null) === s.id;
                return (
                  <button
                    key={s.id ?? 'rest'}
                    type="button"
                    role="menuitemradio"
                    aria-checked={active}
                    onClick={() => {
                      onTraining(s.id);
                      close();
                    }}
                    className={cx(
                      'press flex items-center gap-2 rounded-xl px-2.5 py-2 text-left text-[13px] hover:bg-subtle focus-visible:bg-subtle',
                      active && 'bg-subtle font-medium',
                    )}
                  >
                    <span className={cx('size-1.5 shrink-0 rounded-full', TONE[s.tone].dot)} aria-hidden />
                    <span className="flex-1 truncate">{s.name}</span>
                    {active && <Check className="size-3.5 shrink-0" aria-hidden />}
                  </button>
                );
              },
            )}
          </div>
          <button
            type="button"
            role="menuitem"
            disabled={!training.isOverride}
            onClick={() => {
              onTraining(undefined);
              close();
            }}
            className="press flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-[13px] hover:bg-subtle disabled:opacity-50 disabled:hover:bg-transparent"
          >
            <RotateCcw className="size-3.5 text-muted" aria-hidden />
            <span>
              Follow weekly plan <span className="text-muted">· {plannedName}</span>
            </span>
          </button>
        </div>
      )}
    </Popover>
  );
}

function RollingLabel({ id, children }: { id: string; children: ReactNode }) {
  return (
    <span className="relative grid overflow-hidden">
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={id}
          initial={{ y: 12, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: -12, opacity: 0 }}
          transition={spring.snappy}
          className="whitespace-nowrap"
        >
          {children}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}

/* ---------- Bar ---------- */

export function TopNav({
  tab,
  onTab,
  date,
  dayType,
  dayTypeIsOverride,
  onDayType,
  training,
  splits,
  trainingPlan,
  onTraining,
  onOpenSettings,
}: {
  tab: TabId;
  onTab: (t: TabId) => void;
  date: ISODate;
  dayType: DayTypeId;
  dayTypeIsOverride: boolean;
  onDayType: (t: DayTypeId | undefined) => void;
  training: { split: SplitTemplate | null; isOverride: boolean };
  splits: SplitTemplate[];
  trainingPlan: (string | null)[];
  onTraining: (id: string | null | undefined) => void;
  onOpenSettings: (e: MouseEvent<HTMLButtonElement>) => void;
}) {
  const current = TABS.find((t) => t.id === tab) ?? TABS[0];
  return (
    <header
      data-drawer-swipe
      className="sticky top-0 z-40 border-b border-line bg-canvas/85 pt-[env(safe-area-inset-top)] backdrop-blur-md transition-colors duration-500 max-sm:touch-pan-y supports-[backdrop-filter]:bg-canvas/75"
    >
      <div className="mx-auto flex max-w-[1240px] flex-wrap items-center gap-x-4 gap-y-2 py-2.5 pr-[max(1rem,env(safe-area-inset-right))] pl-[max(1rem,env(safe-area-inset-left))] sm:pr-[max(1.5rem,env(safe-area-inset-right))] sm:pl-[max(1.5rem,env(safe-area-inset-left))]">
        {/* Phones: menu in the top-left corner and the current section's name; the sections live in the drawer. */}
        <div className="flex min-w-0 flex-1 items-center gap-1 sm:hidden">
          <MenuButton label={current.label} />
          <span className="truncate text-[17px] font-semibold tracking-[-0.01em]">{current.mid ?? current.label}</span>
        </div>
        <a href="#today" onClick={(e) => (e.preventDefault(), onTab('today'))} className="flex h-10 items-center gap-2.5 rounded-xl max-sm:hidden">
          <span className="grid size-8 place-items-center rounded-xl bg-ink text-on-ink" aria-hidden>
            <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
              <circle cx="12" cy="12" r="8" opacity=".35" />
              <path d="M12 4a8 8 0 0 1 8 8" />
              <path d="m8.5 12.5 2.3 2.3 4.7-5" />
            </svg>
          </span>
          <span className="text-[15px] font-semibold tracking-[-0.01em] max-[360px]:hidden">Daily</span>
        </a>
        <div className="order-last w-full max-sm:hidden lg:order-none lg:w-auto lg:flex-1">
          <Tabs tab={tab} onChange={onTab} />
        </div>
        <div className="ml-auto flex items-center gap-2">
          <DayMenu
            date={date}
            value={dayType}
            isOverride={dayTypeIsOverride}
            onChange={onDayType}
            training={training}
            splits={splits}
            plannedSplitId={trainingPlan[weekdayIndex(date)] ?? null}
            onTraining={onTraining}
          />
          <button
            type="button"
            aria-label="Settings"
            aria-haspopup="dialog"
            title="Settings"
            onClick={onOpenSettings}
            className="press grid size-10 place-items-center rounded-full border border-line bg-field text-ink-soft hover:bg-subtle hover:text-ink lg:size-9"
          >
            <Settings2 className="size-4" aria-hidden />
          </button>
        </div>
      </div>
    </header>
  );
}
