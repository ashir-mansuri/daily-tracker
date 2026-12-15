/**
 * Phone navigation: a menu button in the top-left corner opens a side drawer
 * with every section (N7 from the motion-navigation skill, adapted).
 *
 * - The drawer slides over the page while the page recedes (shifts, scales to
 *   95% and dims) so they read as one stack, not a panel pasted on a frozen page.
 *   The page keeps its own scrolling, so the drawer is a portal layer rather
 *   than the page being pushed aside.
 * - One MotionValue (`x`, how far the drawer is out) drives the drawer, the
 *   scrim and the page, so the button, a drag and a release share one state and
 *   interrupt each other at any moment.
 * - Gestures: a rightward swipe from the left edge or across the header opens
 *   it (not from anywhere: the views have their own sideways swipers); when
 *   open, a horizontal drag anywhere on the drawer or scrim moves it. Axis lock
 *   after 10 px keeps vertical scrolling native, release projects the fling,
 *   and past fully open it rubber-bands.
 * - Accessibility: the button has aria-expanded/aria-controls; opening makes
 *   the page inert and moves focus to the current section; Esc, the close
 *   button or the scrim close it, and focus returns to the menu button.
 * - Reduced motion: no page shift or scale; the button opens and closes at
 *   once; a finger drag still tracks the finger and settles without bounce.
 * - Phones only (< 640 px). Wider screens keep the tab row.
 */
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from 'react';
import { createPortal } from 'react-dom';
import { animate, motion, useMotionValue, useTransform, type AnimationPlaybackControls, type MotionValue } from 'motion/react';
import { Menu, X } from 'lucide-react';
import { TABS } from '../config';
import { formatLong } from '../lib/date';
import { cx } from '../lib/format';
import { lockAxis, shouldYieldHorizontal, haptic } from '../motion/gestures';
import { project, rubberband, VelocityTracker } from '../motion/physics';
import { useReduceMotion } from '../motion/reduced-motion';
import { spring } from '../motion/tokens';
import type { ISODate, TabId } from '../types';

const PHONE = '(max-width: 639px)';
const EDGE = 14; // px from the left edge where a swipe opens the drawer (the page's padding starts at 16)
const OVER = 48; // how far past fully open the drawer can stretch

interface DrawerState {
  phone: boolean;
  open: boolean;
  x: MotionValue<number>;
  width: number;
  drawerId: string;
  buttonRef: RefObject<HTMLButtonElement | null>;
  drawerRef: RefObject<HTMLDivElement | null>;
  screenRef: RefObject<HTMLDivElement | null>;
  settle: (open: boolean, velocity?: number, fromDrag?: boolean) => void;
}

const Ctx = createContext<DrawerState | null>(null);
const useDrawer = () => {
  const c = useContext(Ctx);
  if (!c) throw new Error('useDrawer outside DrawerProvider');
  return c;
};

function usePhone() {
  const [phone, setPhone] = useState(() => typeof window !== 'undefined' && window.matchMedia(PHONE).matches);
  useEffect(() => {
    const mq = window.matchMedia(PHONE);
    const on = () => setPhone(mq.matches);
    mq.addEventListener('change', on);
    on();
    return () => mq.removeEventListener('change', on);
  }, []);
  return phone;
}

/** Scale the page around the middle of what's on screen, not the middle of the whole document. */
function pinOrigin(screen: HTMLDivElement | null) {
  if (!screen) return;
  const top = screen.getBoundingClientRect().top + window.scrollY;
  screen.style.transformOrigin = `0px ${Math.round(window.scrollY - top + window.innerHeight / 2)}px`;
}

export function DrawerProvider({ children }: { children: ReactNode }) {
  const phone = usePhone();
  const reduce = useReduceMotion();
  const drawerId = useId();
  const buttonRef = useRef<HTMLButtonElement>(null);
  const drawerRef = useRef<HTMLDivElement>(null);
  const screenRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [width, setWidth] = useState(300);
  const x = useMotionValue(0);
  const running = useRef<AnimationPlaybackControls | null>(null);

  const settle = useCallback(
    (toOpen: boolean, velocity = 0, fromDrag = false) => {
      running.current?.stop();
      running.current = null;
      if (toOpen) pinOrigin(screenRef.current);
      setOpen(toOpen);
      const target = toOpen ? width : 0;
      if (reduce && !fromDrag) {
        x.set(target);
        return;
      }
      running.current = animate(x, target, {
        ...spring.gesture,
        bounce: reduce ? 0 : 0.05,
        velocity,
      });
    },
    [reduce, width, x],
  );

  // Drawer width: 82% of the screen, at most 300 px.
  useLayoutEffect(() => {
    const measure = () => setWidth(Math.min(300, Math.round(window.innerWidth * 0.82)));
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, []);
  useLayoutEffect(() => {
    if (!running.current) x.set(open ? width : 0);
  }, [width]); // eslint-disable-line react-hooks/exhaustive-deps

  // Leaving phone width closes it at once.
  useEffect(() => {
    if (!phone && (open || x.get() !== 0)) {
      running.current?.stop();
      setOpen(false);
      x.set(0);
    }
  }, [phone]); // eslint-disable-line react-hooks/exhaustive-deps

  // Focus follows state: into the drawer on open, back to the menu button on close.
  const wasOpen = useRef(false);
  useEffect(() => {
    if (open) {
      // Motion applies style on its next frame; make the drawer focusable now.
      if (drawerRef.current) drawerRef.current.style.visibility = 'visible';
      const current = drawerRef.current?.querySelector<HTMLElement>('[aria-current="page"]');
      (current ?? drawerRef.current?.querySelector<HTMLElement>('button'))?.focus({ preventScroll: true });
    } else if (wasOpen.current) {
      buttonRef.current?.focus({ preventScroll: true });
    }
    wasOpen.current = open;
  }, [open]);

  // While open: Esc closes, and the page behind doesn't scroll.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') settle(false);
    };
    window.addEventListener('keydown', onKey);
    const root = document.documentElement;
    const prev = root.style.overflow;
    root.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      root.style.overflow = prev;
    };
  }, [open, settle]);

  /* ---------- Gesture ---------- */
  const drag = useRef<{
    id: number;
    startX: number;
    startY: number;
    baseX: number;
    base: number;
    axis: 'x' | 'y' | null;
    target: EventTarget | null;
    fromOpen: boolean;
    tracker: VelocityTracker;
  } | null>(null);
  const suppressClick = useRef(false);

  useEffect(() => {
    if (!phone) return;
    const inDrawer = (t: EventTarget | null) => t instanceof Node && Boolean(drawerRef.current?.contains(t));
    const onDown = (e: PointerEvent) => {
      suppressClick.current = false;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      const t = e.target;
      const isOpen = x.get() > 1;
      const onScrim = t instanceof Element && Boolean(t.closest('[data-drawer-scrim]'));
      const onEdge = e.clientX <= EDGE;
      const onHeader = t instanceof Element && Boolean(t.closest('[data-drawer-swipe]'));
      if (isOpen ? !(inDrawer(t) || onScrim) : !(onEdge || onHeader)) return;
      drag.current = {
        id: e.pointerId,
        startX: e.clientX,
        startY: e.clientY,
        baseX: e.clientX,
        base: x.get(),
        axis: null,
        target: t,
        fromOpen: isOpen,
        tracker: new VelocityTracker(),
      };
    };
    const onMove = (e: PointerEvent) => {
      const d = drag.current;
      if (!d || d.id !== e.pointerId) return;
      if (d.axis === null) {
        const dx = e.clientX - d.startX;
        d.axis = lockAxis(dx, e.clientY - d.startY);
        if (d.axis === null) return;
        const closed = !d.fromOpen;
        // Not ours: vertical, nothing to close, or a scroller/text field under a header swipe.
        const yields = closed && e.clientX - dx > EDGE && shouldYieldHorizontal(d.target, document.body, 1);
        if (d.axis === 'y' || (closed && dx < 0) || yields) {
          drag.current = null;
          return;
        }
        running.current?.stop();
        running.current = null;
        if (closed) pinOrigin(screenRef.current);
        d.base = x.get();
        d.baseX = e.clientX;
        document.documentElement.classList.add('is-dragging');
      }
      const raw = d.base + (e.clientX - d.baseX);
      x.set(raw > width ? width + rubberband(raw - width, OVER) : Math.max(0, raw));
      d.tracker.add(x.get(), e.timeStamp);
    };
    const onUp = (e: PointerEvent, cancelled: boolean) => {
      const d = drag.current;
      if (!d || d.id !== e.pointerId) return;
      drag.current = null;
      if (d.axis !== 'x') return;
      document.documentElement.classList.remove('is-dragging');
      suppressClick.current = true; // the release must not also tap what's under it
      const velocity = cancelled ? 0 : d.tracker.velocity(e.timeStamp);
      const toOpen = x.get() + project(velocity) > width / 2;
      if (toOpen && !d.fromOpen) haptic('impact');
      settle(toOpen, velocity, true);
    };
    const up = (e: PointerEvent) => onUp(e, false);
    const cancel = (e: PointerEvent) => onUp(e, true);
    const onClick = (e: MouseEvent) => {
      if (!suppressClick.current) return;
      suppressClick.current = false;
      e.stopPropagation();
      e.preventDefault();
    };
    window.addEventListener('pointerdown', onDown, true);
    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', cancel);
    window.addEventListener('click', onClick, true);
    return () => {
      window.removeEventListener('pointerdown', onDown, true);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', cancel);
      window.removeEventListener('click', onClick, true);
      document.documentElement.classList.remove('is-dragging');
    };
  }, [phone, width, x, settle]);

  return (
    <Ctx.Provider
      value={{
        phone,
        open,
        x,
        width,
        drawerId,
        buttonRef,
        drawerRef,
        screenRef,
        settle,
      }}
    >
      {children}
    </Ctx.Provider>
  );
}

/** The page: recedes and dims behind the open drawer, and is inert while it's open. */
export function DrawerScreen({ children }: { children: ReactNode }) {
  const { x, width, open, screenRef, phone } = useDrawer();
  const reduce = useReduceMotion();
  const p = useTransform(x, (v) => Math.min(1, Math.max(0, v / width)));
  const depth = reduce ? 0 : 1;
  const shift = useTransform(p, (v) => 20 * v * depth);
  const scale = useTransform(p, (v) => 1 - 0.05 * v * depth);
  return (
    <motion.div ref={screenRef} style={phone ? { x: shift, scale } : undefined} inert={phone && open}>
      {children}
    </motion.div>
  );
}

/** Top-left menu button (phones only). */
export function MenuButton({ label }: { label: string }) {
  const { open, settle, drawerId, buttonRef } = useDrawer();
  return (
    <button
      ref={buttonRef}
      type="button"
      aria-label={`Menu, ${label}`}
      aria-expanded={open}
      aria-controls={drawerId}
      onClick={() => settle(!open)}
      className="press -ml-1.5 grid size-10 shrink-0 place-items-center rounded-full text-ink hover:bg-subtle sm:hidden"
    >
      <Menu className="size-[22px]" strokeWidth={2} aria-hidden />
    </button>
  );
}

/** The drawer itself, its scrim and the left-edge grip. Rendered into <body>. */
export function NavDrawer({ tab, onTab, today }: { tab: TabId; onTab: (t: TabId) => void; today: ISODate }) {
  const { phone, open, x, width, drawerId, drawerRef, settle } = useDrawer();
  const drawerX = useTransform(x, (v) => v - width);
  const scrim = useTransform(x, (v) => 0.36 * Math.min(1, Math.max(0, v / width)));
  // Fully closed: hidden (and inert). Once set open it's visible at once, so focus can move in before the slide ends.
  const hidden = useTransform(x, (v) => (v <= 0.5 ? 'hidden' : 'visible'));
  if (!phone) return null;
  return createPortal(
    <>
      {/* Edge grip: horizontal drags from the very edge come to the drawer, vertical ones still scroll. */}
      {!open && <div aria-hidden className="fixed inset-y-0 left-0 z-[45] touch-pan-y" style={{ width: EDGE }} />}
      <motion.div
        data-drawer-scrim
        aria-hidden
        className="fixed inset-0 z-[89] touch-none bg-black"
        style={{
          opacity: scrim,
          visibility: open ? 'visible' : hidden,
          pointerEvents: open ? 'auto' : 'none',
        }}
        onClick={() => settle(false)}
      />
      <motion.div
        ref={drawerRef}
        id={drawerId}
        inert={!open}
        className="fixed inset-y-0 z-[90] flex touch-pan-y flex-col border-r border-line bg-pop shadow-pop"
        style={{
          left: -OVER,
          width: width + OVER,
          paddingLeft: OVER,
          x: drawerX,
          visibility: open ? 'visible' : hidden,
        }}
      >
        <div className="flex items-center gap-2.5 pt-[max(0.75rem,env(safe-area-inset-top))] pr-2 pb-3 pl-4">
          <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-ink text-on-ink" aria-hidden>
            <svg viewBox="0 0 24 24" className="size-[18px]" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
              <circle cx="12" cy="12" r="8" opacity=".35" />
              <path d="M12 4a8 8 0 0 1 8 8" />
              <path d="m8.5 12.5 2.3 2.3 4.7-5" />
            </svg>
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[16px] leading-tight font-semibold tracking-[-0.01em]">Daily</p>
            <p className="truncate text-xs text-muted">{formatLong(today)}</p>
          </div>
          <button
            type="button"
            aria-label="Close menu"
            onClick={() => settle(false)}
            className="press grid size-10 shrink-0 place-items-center rounded-full text-ink-soft hover:bg-subtle hover:text-ink"
          >
            <X className="size-5" aria-hidden />
          </button>
        </div>
        <nav aria-label="Sections" className="min-h-0 flex-1 touch-pan-y overflow-y-auto overscroll-contain px-3 pb-3">
          <ul className="space-y-1">
            {TABS.map((t) => {
              const active = t.id === tab;
              const Icon = t.icon;
              return (
                <li key={t.id}>
                  <button
                    type="button"
                    aria-current={active ? 'page' : undefined}
                    onClick={() => {
                      if (!active) onTab(t.id);
                      settle(false);
                    }}
                    className={cx(
                      'press flex h-12 w-full items-center gap-3 rounded-full px-4 text-left text-[15px] font-medium',
                      active ? 'bg-ink text-on-ink' : 'text-ink-soft hover:bg-subtle hover:text-ink',
                    )}
                  >
                    <Icon className="size-[18px] shrink-0" strokeWidth={2} aria-hidden />
                    <span className="truncate">{t.label}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </nav>
        <p className="border-t border-line px-5 pt-3 pb-[max(0.875rem,env(safe-area-inset-bottom))] text-xs text-muted">
          Tip: swipe in from the left edge to open this menu.
        </p>
      </motion.div>
    </>,
    document.body,
  );
}
