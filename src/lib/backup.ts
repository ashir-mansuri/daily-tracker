import type { AppData } from '../types';
import { migrateWithReport, SLICES, type SliceKey } from './migrate';
import { MAX_BACKUP_CHARS } from './validate';

export const BACKUP_FILENAME = 'daily-tracker-backup.json';
export const BACKUP_SCHEMA = 2;

/** The file written to Google Drive and offered as a JSON export. */
export interface BackupFile {
  app: 'daily-tracker';
  schema: number;
  exportedAt: string; // ISO timestamp (UTC)
  data: AppData;
}

export function createSnapshot(data: AppData): BackupFile {
  return { app: 'daily-tracker', schema: BACKUP_SCHEMA, exportedAt: new Date().toISOString(), data };
}

export const serializeSnapshot = (data: AppData) => JSON.stringify(createSnapshot(data), null, 2);

/**
 * Validate and migrate a backup (or a bare data object) before it may replace
 * the user's data. Throws a readable error instead of half-restoring.
 */
export function parseBackup(input: unknown): { data: AppData; exportedAt?: string; dropped: number } {
  if (typeof input === 'string' && input.length > MAX_BACKUP_CHARS) {
    throw new Error(`That backup is too large (over ${Math.round(MAX_BACKUP_CHARS / 1e6)} MB).`);
  }
  const value = typeof input === 'string' ? safeJson(input) : input;
  if (!value || typeof value !== 'object') throw new Error('That isn’t a valid backup file.');
  const obj = value as Record<string, unknown>;
  if (obj.app !== undefined && obj.app !== 'daily-tracker') throw new Error('This backup belongs to a different app.');
  const payload = (obj.data ?? obj) as Record<string, unknown>;
  if (!payload || typeof payload !== 'object' || !('byDate' in payload) || !('prefs' in payload)) {
    throw new Error('The file is missing the tracker’s data.');
  }
  const picked: Partial<Record<SliceKey, unknown>> = {};
  for (const key of SLICES) picked[key] = Object.hasOwn(payload, key) ? payload[key] : undefined;
  const { data, dropped } = migrateWithReport(picked);
  const exportedAt =
    typeof obj.exportedAt === 'string' && obj.exportedAt.length <= 40 && Number.isFinite(Date.parse(obj.exportedAt)) ? obj.exportedAt : undefined;
  return { data, exportedAt, dropped };
}

function safeJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    throw new Error('That text isn’t valid JSON.');
  }
}
