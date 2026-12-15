import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type MouseEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import { CircleCheck, CircleAlert, X } from 'lucide-react';
import { cx } from '../../lib/format';
import { ease, spring } from '../../motion/tokens';

export interface ToastInput {
  message: string;
  detail?: string;
  tone?: 'default' | 'success' | 'error';
  action?: { label: string; onClick: (e: MouseEvent<HTMLButtonElement>) => void };
  /** ms; 0 keeps it until dismissed. */
  duration?: number;
}

interface Toast extends ToastInput {
  id: number;
}

const ToastContext = createContext<(t: ToastInput) => void>(() => {});

/**
 * Non-blocking feedback for cross-tab actions (ingredients sent, purchase logged,
 * backup done). Toasts spring in from the nearest edge (top on phones, bottom on
 * desktop), stack with layout animation, pause while hovered or focused, and are
 * announced politely to screen readers.
 */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const nextId = useRef(1);

  const dismiss = useCallback((id: number) => setToasts((t) => t.filter((x) => x.id !== id)), []);
  const push = useCallback((t: ToastInput) => {
    const id = nextId.current++;
    setToasts((list) => [...list.slice(-2), { ...t, id }]);
  }, []);

  return (
    <ToastContext.Provider value={push}>
      {children}
      {createPortal(
        <div
          aria-live="polite"
          className="pointer-events-none fixed inset-x-0 z-[120] flex flex-col items-center gap-2 px-3 max-md:top-[calc(env(safe-area-inset-top)+0.5rem)] md:bottom-[calc(env(safe-area-inset-bottom)+1.25rem)]"
        >
          <AnimatePresence initial={false}>
            {toasts.map((t) => (
              <ToastView key={t.id} toast={t} dismiss={dismiss} />
            ))}
          </AnimatePresence>
        </div>,
        document.body,
      )}
    </ToastContext.Provider>
  );
}

function ToastView({ toast, dismiss }: { toast: Toast; dismiss: (id: number) => void }) {
  const [paused, setPaused] = useState(false);
  const { id } = toast;
  const onDismiss = useCallback(() => dismiss(id), [dismiss, id]);
  const duration = toast.duration ?? (toast.action ? 6500 : 3500);
  useEffect(() => {
    if (!duration || paused) return;
    const t = window.setTimeout(onDismiss, duration);
    return () => window.clearTimeout(t);
  }, [duration, paused, onDismiss]);

  const isPhone = useMemo(() => window.matchMedia('(max-width: 767px)').matches, []);
  const from = isPhone ? -16 : 16;
  const Icon = toast.tone === 'error' ? CircleAlert : CircleCheck;

  return (
    <motion.div
      layout="position"
      role={toast.tone === 'error' ? 'alert' : 'status'}
      initial={{ opacity: 0, y: from, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1, transition: { ...spring.snappy, opacity: { duration: 0.15 } } }}
      exit={{ opacity: 0, scale: 0.97, transition: { duration: 0.14, ease: ease.accelerate } }}
      transition={spring.standard}
      onPointerEnter={() => setPaused(true)}
      onPointerLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      className="pointer-events-auto flex w-full max-w-[420px] items-start gap-3 rounded-2xl border border-line bg-ink px-4 py-3 text-on-ink shadow-pop"
    >
      <Icon className={cx('mt-0.5 size-4 shrink-0', toast.tone === 'error' ? 'text-rose-50' : 'text-sage-50')} aria-hidden />
      <div className="min-w-0 flex-1">
        <p className="text-[14px] leading-snug font-medium">{toast.message}</p>
        {toast.detail && <p className="mt-0.5 text-xs leading-snug text-on-ink/70">{toast.detail}</p>}
      </div>
      {toast.action && (
        <button
          type="button"
          onClick={(e) => {
            toast.action?.onClick(e);
            onDismiss();
          }}
          className="press -my-1 h-8 shrink-0 rounded-full bg-on-ink/15 px-3 text-[13px] font-semibold hover:bg-on-ink/25"
        >
          {toast.action.label}
        </button>
      )}
      <button
        type="button"
        aria-label="Dismiss"
        onClick={onDismiss}
        className="press -my-1 -mr-2 grid size-8 shrink-0 place-items-center rounded-full text-on-ink/70 hover:bg-on-ink/10 hover:text-on-ink"
      >
        <X className="size-3.5" aria-hidden />
      </button>
    </motion.div>
  );
}

export const useToast = () => useContext(ToastContext);
