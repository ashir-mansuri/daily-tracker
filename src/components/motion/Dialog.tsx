import { useCallback, useEffect, useId, useRef, useState, type KeyboardEvent, type MouseEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useIsPresent } from 'motion/react';
import { X } from 'lucide-react';
import { ease, spring } from '../../motion/tokens';
import { IconButton } from '../ui/primitives';

type Point = { x: number; y: number };

/**
 * Origin-aware dialog controller (motion-recipes OriginModal).
 * open(e) records where the click happened (or the trigger's centre for
 * keyboard activation) so the panel grows out of it; close() returns focus
 * to the trigger immediately, without waiting for the exit animation.
 */
export function useDialog() {
  const [origin, setOrigin] = useState<Point | null>(null);
  const returnTo = useRef<HTMLElement | null>(null);

  const open = useCallback((e?: MouseEvent<HTMLElement>, focusOnClose?: HTMLElement | null) => {
    const el = e?.currentTarget ?? null;
    returnTo.current = focusOnClose ?? el;
    if (e && e.detail !== 0) {
      setOrigin({ x: e.clientX, y: e.clientY });
    } else if (el) {
      const r = el.getBoundingClientRect();
      setOrigin({ x: r.left + r.width / 2, y: r.top + r.height / 2 });
    } else {
      setOrigin({ x: window.innerWidth / 2, y: window.innerHeight / 2 });
    }
  }, []);

  const close = useCallback(() => {
    setOrigin(null);
    const target = returnTo.current;
    if (target?.isConnected) target.focus();
  }, []);

  return { origin, isOpen: origin !== null, open, close };
}

export type DialogController = ReturnType<typeof useDialog>;

export function Dialog({
  dialog,
  title,
  description,
  children,
  width = 440,
}: {
  dialog: DialogController;
  title: string;
  description?: ReactNode;
  children: ReactNode;
  width?: number;
}) {
  return createPortal(
    // During exit AnimatePresence keeps the last props, so the panel shrinks
    // back toward the same point it grew from.
    <AnimatePresence>
      {dialog.origin && (
        <Panel key="dialog" origin={dialog.origin} title={title} description={description} width={width} onClose={dialog.close}>
          {children}
        </Panel>
      )}
    </AnimatePresence>,
    document.body,
  );
}

function Panel({
  origin,
  title,
  description,
  width,
  onClose,
  children,
}: {
  origin: Point;
  title: string;
  description?: ReactNode;
  width: number;
  onClose: () => void;
  children: ReactNode;
}) {
  const panelRef = useRef<HTMLDivElement | null>(null);
  const layerRef = useRef<HTMLDivElement | null>(null);
  const titleId = useId();
  const descId = useId();
  const isPresent = useIsPresent();
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  // Escape closes the topmost open dialog even when focus has left it (e.g. an input blurred).
  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented) return;
      const layers = document.querySelectorAll('[data-dialog-layer="open"]');
      if (layers[layers.length - 1] !== layerRef.current) return;
      e.preventDefault();
      closeRef.current();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  // offsetLeft/Top ignore transforms, so this is the panel's final box even while scaled.
  const setPanel = (el: HTMLDivElement | null) => {
    panelRef.current = el;
    if (el) el.style.setProperty('--origin', `${origin.x - el.offsetLeft}px ${origin.y - el.offsetTop}px`);
  };

  useEffect(() => {
    const panel = panelRef.current;
    const first = panel?.querySelector<HTMLElement>('[data-autofocus]');
    (first ?? panel)?.focus();
    // Scroll lock without layout shift.
    const { body, documentElement } = document;
    const scrollbar = window.innerWidth - documentElement.clientWidth;
    const prev = { overflow: body.style.overflow, paddingRight: body.style.paddingRight };
    body.style.overflow = 'hidden';
    if (scrollbar > 0) body.style.paddingRight = `${scrollbar}px`;
    return () => {
      body.style.overflow = prev.overflow;
      body.style.paddingRight = prev.paddingRight;
    };
  }, []);

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key !== 'Tab' || !panelRef.current) return;
    const focusable = panelRef.current.querySelectorAll<HTMLElement>(
      'button:not([disabled]), [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
    );
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (!first || !last) return;
    if (e.shiftKey && (document.activeElement === first || document.activeElement === panelRef.current)) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  };

  return (
    <div
      ref={layerRef}
      data-dialog-layer={isPresent ? 'open' : 'closing'}
      className="fixed inset-0 z-[100] grid place-items-center p-[max(1rem,env(safe-area-inset-top))_max(1rem,env(safe-area-inset-right))_max(1rem,env(safe-area-inset-bottom))_max(1rem,env(safe-area-inset-left))]"
      onKeyDown={onKeyDown}
    >
      <motion.div
        className="absolute inset-0 bg-ink/25 backdrop-blur-[2px]"
        onClick={onClose}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1, transition: { duration: 0.2 } }}
        exit={{ opacity: 0, transition: { duration: 0.15 } }}
      />
      <motion.div
        ref={setPanel}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descId : undefined}
        tabIndex={-1}
        className="origin-panel relative max-h-[calc(100dvh-2rem)] w-full overflow-y-auto rounded-3xl border border-line bg-card p-6 shadow-pop outline-none"
        style={{ maxWidth: width }}
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1, transition: { scale: spring.standard, opacity: { duration: 0.15 } } }}
        exit={{ opacity: 0, scale: 0.92, transition: { duration: 0.16, ease: ease.accelerate } }}
      >
        <div className="mb-5 flex items-start justify-between gap-4">
          <div>
            <h2 id={titleId} className="text-lg font-semibold tracking-[-0.01em]">
              {title}
            </h2>
            {description && (
              <p id={descId} className="mt-1 text-sm text-muted">
                {description}
              </p>
            )}
          </div>
          <IconButton icon={X} label="Close" size="sm" subtle onClick={onClose} className="-mt-1 -mr-2" />
        </div>
        {children}
      </motion.div>
    </div>
  );
}
