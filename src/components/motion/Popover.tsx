import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode, type Ref } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { cx } from '../../lib/format';
import { duration, ease, spring } from '../../motion/tokens';

export interface PopoverTriggerProps {
  ref: Ref<HTMLButtonElement>;
  onClick: () => void;
  'aria-expanded': boolean;
  'aria-haspopup': 'menu' | 'dialog';
  'aria-controls': string;
}

/**
 * Small anchored panel (menu or mini dialog).
 * Origin awareness: it grows from the corner nearest its trigger
 * (top-right when right-aligned), scale 0.96 → 1 on a snappy spring,
 * and leaves faster than it arrives. Escape and outside clicks close it,
 * and focus returns to the trigger.
 */
export function Popover({
  trigger,
  children,
  align = 'end',
  kind = 'menu',
  label,
  width = 280,
}: {
  trigger: (props: PopoverTriggerProps) => ReactNode;
  children: (close: (restoreFocus?: boolean) => void) => ReactNode;
  align?: 'start' | 'end';
  kind?: 'menu' | 'dialog';
  label: string;
  width?: number;
}) {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const id = useId();

  const close = (restoreFocus = true) => {
    setOpen(false);
    if (restoreFocus) triggerRef.current?.focus();
  };

  useEffect(() => {
    if (!open) return;
    const panel = panelRef.current;
    const first =
      panel?.querySelector<HTMLElement>('[role^="menuitem"][aria-checked="true"]') ??
      panel?.querySelector<HTMLElement>('[role^="menuitem"], button:not([disabled]), input');
    first?.focus();
    const onPointer = (e: PointerEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', onPointer);
    return () => document.removeEventListener('pointerdown', onPointer);
  }, [open]);

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.stopPropagation();
      close();
      return;
    }
    if (kind !== 'menu' || (e.key !== 'ArrowDown' && e.key !== 'ArrowUp')) return;
    e.preventDefault();
    const items = Array.from(panelRef.current?.querySelectorAll<HTMLElement>('[role^="menuitem"]') ?? []);
    const i = items.indexOf(document.activeElement as HTMLElement);
    const next = e.key === 'ArrowDown' ? (i + 1) % items.length : (i - 1 + items.length) % items.length;
    items[next]?.focus();
  };

  return (
    <div ref={wrapRef} className="relative">
      {trigger({
        ref: triggerRef,
        onClick: () => setOpen((o) => !o),
        'aria-expanded': open,
        'aria-haspopup': kind,
        'aria-controls': id,
      })}
      <AnimatePresence>
        {open && (
          <motion.div
            ref={panelRef}
            id={id}
            role={kind}
            aria-label={label}
            onKeyDown={onKeyDown}
            className={cx(
              'absolute top-full z-50 mt-2 rounded-2xl border border-line bg-card p-1.5 shadow-pop',
              align === 'end' ? 'right-0 origin-top-right' : 'left-0 origin-top-left',
            )}
            style={{ width, maxWidth: 'calc(100vw - 24px)' }}
            initial={{ opacity: 0, scale: 0.96, y: -4 }}
            animate={{ opacity: 1, scale: 1, y: 0, transition: { ...spring.snappy, opacity: { duration: duration.micro } } }}
            exit={{ opacity: 0, scale: 0.97, y: -2, transition: { duration: duration.micro, ease: ease.accelerate } }}
          >
            {children(close)}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
