/**
 * Persistence adapter. The app only talks to `StorageAdapter`, so swapping
 * localStorage for a backend (REST, Supabase, Firebase…) means writing one
 * object with the same three methods and passing it to <StoreProvider>.
 *
 * Each AppData key is stored as its own slice: `daily-tracker:v1:<slice>`.
 */
export interface StorageAdapter {
  /** False when only an in-memory fallback is available (nothing survives a reload). */
  readonly persistent: boolean;
  load<T>(slice: string): T | undefined;
  /** Returns false when the write did not reach durable storage (e.g. quota exceeded). */
  save<T>(slice: string, value: T): boolean;
  clear(slices: readonly string[]): void;
  /** True if any of these slices has a stored value (used to tell "first visit" from "lost metadata"). */
  hasAny(slices: readonly string[]): boolean;
}

const NAMESPACE = 'daily-tracker:v1:';

function getLocalStorage(): Storage | null {
  try {
    const ls = window.localStorage;
    const probe = `${NAMESPACE}__probe`;
    ls.setItem(probe, '1');
    ls.removeItem(probe);
    return ls;
  } catch {
    return null; // private mode, sandboxed frame, quota, etc.
  }
}

/** localStorage when available; otherwise an in-memory map so the app still works. */
export function createLocalStorageAdapter(): StorageAdapter {
  const ls = getLocalStorage();
  const memory = new Map<string, string>();

  const read = (key: string) => (ls ? ls.getItem(key) : (memory.get(key) ?? null));
  const write = (key: string, value: string): boolean => {
    if (!ls) {
      memory.set(key, value);
      return false;
    }
    try {
      ls.setItem(key, value);
      return true;
    } catch {
      return false; // QuotaExceededError etc.: report it, never pretend it saved
    }
  };
  const remove = (key: string) => {
    try {
      if (ls) ls.removeItem(key);
    } catch {
      /* ignore */
    }
    memory.delete(key);
  };

  return {
    persistent: ls !== null,
    load<T>(slice: string) {
      const raw = read(NAMESPACE + slice);
      if (raw == null) return undefined;
      try {
        return JSON.parse(raw) as T;
      } catch {
        // Keep the unreadable original instead of letting a later save overwrite it.
        const q = `${NAMESPACE}__quarantine:${slice}`;
        if (ls && ls.getItem(q) == null) write(q, raw);
        return undefined;
      }
    },
    save<T>(slice: string, value: T) {
      return write(NAMESPACE + slice, JSON.stringify(value));
    },
    clear(slices) {
      for (const s of slices) remove(NAMESPACE + s);
    },
    hasAny(slices) {
      return slices.some((s) => read(NAMESPACE + s) != null);
    },
  };
}
