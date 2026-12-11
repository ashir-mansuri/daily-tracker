import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { createSnapshot, parseBackup } from '../lib/backup';
import { createLocalStorageAdapter } from '../lib/storage';
import { DriveError, GoogleDriveAdapter, isValidClientId, type DriveMode } from '../lib/sync/googleDrive';
import type { AppData } from '../types';
import { useStore } from './store';

/** Sync settings live beside the data, never inside backups. */
interface SyncMeta {
  clientId: string;
  mode: DriveMode;
  autoBackup: boolean;
  lastSyncedAt?: string; // ISO timestamp
  lastAction?: 'backup' | 'restore';
  /** Drive's modifiedTime for the copy this device last wrote or restored (conflict check). */
  remoteModifiedAt?: string;
}

/** Stored sync settings are untrusted too: keep only well-formed values. Auto backup defaults off. */
function loadMeta(raw: unknown): SyncMeta {
  const m = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const text = (v: unknown, max: number) => (typeof v === 'string' && v.length <= max ? v : undefined);
  const date = (v: unknown) => (typeof v === 'string' && v.length <= 40 && Number.isFinite(Date.parse(v)) ? v : undefined);
  return {
    clientId: text(m.clientId, 200) ?? '',
    mode: m.mode === 'appdata' ? 'appdata' : 'file',
    autoBackup: m.autoBackup === true,
    lastSyncedAt: date(m.lastSyncedAt),
    lastAction: m.lastAction === 'backup' || m.lastAction === 'restore' ? m.lastAction : undefined,
    remoteModifiedAt: date(m.remoteModifiedAt),
  };
}

const META_KEY = '__sync';
const storage = createLocalStorageAdapter();
const ENV_CLIENT_ID = (import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined) ?? '';
const AUTO_BACKUP_DELAY = 20_000;

type Status = 'idle' | 'connecting' | 'backing-up' | 'fetching';

interface SyncValue {
  meta: SyncMeta;
  envClientId: string;
  status: Status;
  connected: boolean;
  error: string | null;
  /** The last backup attempt was refused because Drive holds a newer copy. */
  conflict: boolean;
  setClientId: (id: string) => void;
  setMode: (mode: DriveMode) => void;
  setAutoBackup: (on: boolean) => void;
  connect: () => Promise<boolean>;
  disconnect: () => Promise<void>;
  /** force: overwrite even if Drive changed since this device last synced (user confirmed). */
  backupNow: (force?: boolean) => Promise<boolean>;
  /** Fetch and validate the Drive backup without applying it. */
  fetchRemote: () => Promise<{ data: AppData; exportedAt?: string; dropped: number; modifiedTime: string } | null>;
  /** Replace local data with a validated Drive backup. */
  applyRestore: (data: AppData, modifiedTime: string) => void;
  clearError: () => void;
}

const SyncContext = createContext<SyncValue | null>(null);

export function SyncProvider({ children }: { children: ReactNode }) {
  const { data, actions, revision } = useStore();
  const [meta, setMeta] = useState<SyncMeta>(() => loadMeta(storage.load<unknown>(META_KEY)));
  const [conflict, setConflict] = useState(false);
  const [status, setStatus] = useState<Status>('idle');
  const [connected, setConnected] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const clientId = ENV_CLIENT_ID || meta.clientId;
  const adapter = useMemo(() => new GoogleDriveAdapter(clientId, meta.mode), [clientId, meta.mode]);

  const updateMeta = useCallback((patch: Partial<SyncMeta>) => {
    setMeta((m) => {
      const next = { ...m, ...patch };
      storage.save(META_KEY, next);
      return next;
    });
  }, []);

  const latest = useRef(data);
  latest.current = data;

  const fail = (e: unknown) => {
    setError(e instanceof Error ? e.message : 'Something went wrong with Google Drive.');
    if (e instanceof DriveError && (e.code === 'auth' || e.code === 'forbidden')) setConnected(false);
    if (e instanceof DriveError && e.code === 'conflict') setConflict(true);
    return false;
  };

  const connect = useCallback(async () => {
    setError(null);
    setStatus('connecting');
    try {
      await adapter.connect();
      setConnected(true);
      return true;
    } catch (e) {
      return fail(e);
    } finally {
      setStatus('idle');
    }
  }, [adapter]);

  const disconnect = useCallback(async () => {
    await adapter.disconnect();
    setConnected(false);
  }, [adapter]);

  const knownRemote = useRef(meta.remoteModifiedAt);
  knownRemote.current = meta.remoteModifiedAt;

  const backupNow = useCallback(async (force = false) => {
    setError(null);
    setConflict(false);
    setStatus('backing-up');
    try {
      if (!adapter.isConnected()) await adapter.connect();
      setConnected(true);
      const { modifiedTime } = await adapter.upload(createSnapshot(latest.current), { knownRemote: knownRemote.current, force });
      updateMeta({ lastSyncedAt: new Date().toISOString(), lastAction: 'backup', remoteModifiedAt: modifiedTime });
      return true;
    } catch (e) {
      return fail(e);
    } finally {
      setStatus('idle');
    }
  }, [adapter, updateMeta]);

  const fetchRemote = useCallback(async () => {
    setError(null);
    setStatus('fetching');
    try {
      if (!adapter.isConnected()) await adapter.connect();
      setConnected(true);
      const remote = await adapter.download();
      if (remote == null) {
        setError('No backup found in Google Drive yet. Back up first.');
        return null;
      }
      return { ...parseBackup(remote.text), modifiedTime: remote.modifiedTime };
    } catch (e) {
      fail(e);
      return null;
    } finally {
      setStatus('idle');
    }
  }, [adapter]);

  const applyRestore = useCallback(
    (next: AppData, modifiedTime: string) => {
      actions.replaceAll(next);
      updateMeta({ lastSyncedAt: new Date().toISOString(), lastAction: 'restore', remoteModifiedAt: modifiedTime });
    },
    [actions, updateMeta],
  );

  // Auto backup: 20 s after the last change, while a Drive session is live, and only
  // once this device has backed up or restored (so a fresh device never overwrites Drive).
  const firstRevision = useRef(revision);
  useEffect(() => {
    if (!meta.autoBackup || !connected || !meta.remoteModifiedAt || revision === firstRevision.current) return;
    const t = window.setTimeout(() => {
      if (adapter.isConnected()) void backupNow();
      else setConnected(false);
    }, AUTO_BACKUP_DELAY);
    return () => window.clearTimeout(t);
  }, [revision, meta.autoBackup, meta.remoteModifiedAt, connected, adapter, backupNow]);

  // Tokens last about an hour; reflect expiry in the UI.
  useEffect(() => {
    if (!connected) return;
    const id = window.setInterval(() => {
      if (!adapter.isConnected()) setConnected(false);
    }, 30_000);
    return () => window.clearInterval(id);
  }, [connected, adapter]);

  const value: SyncValue = {
    meta,
    envClientId: ENV_CLIENT_ID,
    status,
    connected,
    error,
    conflict,
    setClientId: (id) => {
      const trimmed = id.trim();
      if (trimmed && !isValidClientId(trimmed)) {
        setError('That doesn’t look like a Google OAuth Web client ID (…apps.googleusercontent.com).');
        return;
      }
      setError(null);
      updateMeta({ clientId: trimmed });
    },
    setMode: (mode) => updateMeta({ mode }),
    setAutoBackup: (on) => updateMeta({ autoBackup: on }),
    connect,
    disconnect,
    backupNow,
    fetchRemote,
    applyRestore,
    clearError: () => setError(null),
  };
  return <SyncContext.Provider value={value}>{children}</SyncContext.Provider>;
}

export function useSync(): SyncValue {
  const ctx = useContext(SyncContext);
  if (!ctx) throw new Error('useSync must be used inside <SyncProvider>');
  return ctx;
}
