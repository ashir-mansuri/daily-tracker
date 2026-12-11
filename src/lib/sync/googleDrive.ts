/**
 * Google Drive backup adapter (Google Identity Services token flow + Drive REST v3).
 *
 * - Scope `drive.file` (default): the app sees only files it created, and the
 *   backup is visible in the user's Drive as `daily-tracker-backup.json`.
 * - Scope `drive.appdata`: the backup lives in the hidden app-data folder.
 *
 * Needs an OAuth 2.0 Web client ID whose "Authorized JavaScript origins"
 * include the site serving this app. Set VITE_GOOGLE_CLIENT_ID at build time
 * or paste the ID in Settings → Backup.
 */
import { BACKUP_FILENAME, type BackupFile } from '../backup';
import { MAX_BACKUP_CHARS } from '../validate';

export type DriveMode = 'file' | 'appdata';

export const DRIVE_SCOPES: Record<DriveMode, string> = {
  file: 'https://www.googleapis.com/auth/drive.file',
  appdata: 'https://www.googleapis.com/auth/drive.appdata',
};

/** What any remote backup target implements (Drive today; Dropbox or your own API later). */
export interface RemoteBackupAdapter {
  readonly label: string;
  isConnected(): boolean;
  connect(): Promise<void>;
  disconnect(): Promise<void>;
  /**
   * Upload unless the remote copy changed since `knownRemote` (the modifiedTime this
   * device last wrote or restored). `force` skips that check after the user confirms.
   */
  upload(file: BackupFile, opts: { knownRemote?: string; force?: boolean }): Promise<{ modifiedTime: string }>;
  /** The latest backup as raw text (run it through parseBackup), or null if none exists. */
  download(): Promise<{ text: string; modifiedTime: string } | null>;
}

export type DriveErrorCode = 'config' | 'gis_unavailable' | 'popup' | 'auth' | 'forbidden' | 'network' | 'conflict' | 'too_large';

/** OAuth Web client IDs look like 1234567890-abc123.apps.googleusercontent.com */
export const isValidClientId = (id: string) => /^[0-9]+-[a-z0-9]+\.apps\.googleusercontent\.com$/.test(id.trim());

export class DriveError extends Error {
  constructor(
    public code: DriveErrorCode,
    message: string,
  ) {
    super(message);
  }
}

interface TokenResponse {
  access_token?: string;
  expires_in?: number | string;
  error?: string;
  error_description?: string;
}
interface GoogleOAuth2 {
  initTokenClient(cfg: {
    client_id: string;
    scope: string;
    callback: (r: TokenResponse) => void;
    error_callback?: (e: { type: string; message?: string }) => void;
  }): { requestAccessToken(opts?: { prompt?: string }): void };
  revoke(token: string, done?: () => void): void;
  hasGrantedAllScopes?(response: TokenResponse, ...scopes: string[]): boolean;
}
type GoogleNS = { accounts: { oauth2: GoogleOAuth2 } };
const getGoogle = () => (window as unknown as { google?: GoogleNS }).google;

const GIS_SRC = 'https://accounts.google.com/gsi/client';
const API = 'https://www.googleapis.com/drive/v3';
const UPLOAD = 'https://www.googleapis.com/upload/drive/v3';

let gisPromise: Promise<GoogleNS> | null = null;

/** Load the GIS script once. Rejects quickly where a sandbox or CSP blocks it. */
export function loadGis(timeoutMs = 10_000): Promise<GoogleNS> {
  const ready = getGoogle();
  if (ready?.accounts?.oauth2) return Promise.resolve(ready);
  if (gisPromise) return gisPromise;
  gisPromise = new Promise<GoogleNS>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = GIS_SRC;
    script.async = true;
    const fail = (msg: string) => {
      window.clearTimeout(timer);
      gisPromise = null;
      script.remove();
      reject(new DriveError('gis_unavailable', msg));
    };
    const timer = window.setTimeout(() => fail('Timed out loading Google sign-in.'), timeoutMs);
    script.onload = () => {
      window.clearTimeout(timer);
      const g = getGoogle();
      if (g?.accounts?.oauth2) resolve(g);
      else fail('Google sign-in did not start.');
    };
    script.onerror = () => fail('Couldn’t load Google sign-in here. This page may block it; JSON export still works.');
    document.head.appendChild(script);
  });
  return gisPromise;
}

export class GoogleDriveAdapter implements RemoteBackupAdapter {
  readonly label = 'Google Drive';
  private token: string | null = null;
  private expiresAt = 0;

  constructor(
    private clientId: string,
    private mode: DriveMode = 'file',
  ) {}

  isConnected(): boolean {
    return !!this.token && Date.now() < this.expiresAt - 60_000;
  }

  /** Must run from a click: GIS opens Google's consent window. */
  async connect(): Promise<void> {
    if (!this.clientId.trim()) throw new DriveError('config', 'Add your Google OAuth client ID first.');
    if (!isValidClientId(this.clientId)) throw new DriveError('config', 'That doesn’t look like a Google OAuth Web client ID.');
    const google = await loadGis();
    await new Promise<void>((resolve, reject) => {
      const client = google.accounts.oauth2.initTokenClient({
        client_id: this.clientId.trim(),
        scope: DRIVE_SCOPES[this.mode],
        callback: (r) => {
          if (r.error || !r.access_token) {
            reject(new DriveError('auth', r.error_description || r.error || 'Google didn’t grant access.'));
            return;
          }
          // With granular consent the user can untick Drive and still get a token: fail closed.
          const oauth2 = google.accounts.oauth2;
          if (typeof oauth2.hasGrantedAllScopes === 'function' && !oauth2.hasGrantedAllScopes(r, DRIVE_SCOPES[this.mode])) {
            reject(new DriveError('auth', 'Google Drive access wasn’t granted. Connect again and allow Drive.'));
            return;
          }
          this.token = r.access_token;
          this.expiresAt = Date.now() + Number(r.expires_in ?? 3600) * 1000;
          resolve();
        },
        error_callback: (e) =>
          reject(
            new DriveError(
              'popup',
              e.type === 'popup_closed'
                ? 'The Google window was closed before access was granted.'
                : e.type === 'popup_failed_to_open'
                  ? 'The browser blocked Google’s sign-in window. Allow pop-ups and try again.'
                  : e.message || 'Google sign-in failed.',
            ),
          ),
      });
      client.requestAccessToken({ prompt: '' });
    });
  }

  async disconnect(): Promise<void> {
    const token = this.token;
    this.token = null;
    this.expiresAt = 0;
    const google = getGoogle();
    if (token && google?.accounts?.oauth2) {
      await new Promise<void>((r) => google.accounts.oauth2.revoke(token, () => r()));
    }
  }

  private async request(url: string, init: RequestInit = {}): Promise<Response> {
    if (!this.isConnected()) throw new DriveError('auth', 'Google sign-in expired. Reconnect to continue.');
    let res: Response;
    try {
      res = await fetch(url, {
        ...init,
        headers: { ...(init.headers as Record<string, string> | undefined), Authorization: `Bearer ${this.token}` },
      });
    } catch {
      throw new DriveError('network', 'Couldn’t reach Google Drive. Check your connection.');
    }
    if (res.status === 401) {
      this.token = null;
      throw new DriveError('auth', 'Google sign-in expired. Reconnect to continue.');
    }
    if (res.status === 403) throw new DriveError('forbidden', 'Google Drive refused the request (403). Reconnect and allow Drive access.');
    if (!res.ok) throw new DriveError('network', `Google Drive answered with an error (${res.status}).`);
    return res;
  }

  private async findFile(): Promise<{ id: string; modifiedTime: string; size?: string } | null> {
    const q = encodeURIComponent(`name='${BACKUP_FILENAME}' and trashed=false`);
    const spaces = this.mode === 'appdata' ? 'appDataFolder' : 'drive';
    const res = await this.request(
      `${API}/files?q=${q}&spaces=${spaces}&fields=files(id,modifiedTime,size)&orderBy=modifiedTime%20desc&pageSize=1`,
    );
    const json = (await res.json()) as { files?: { id: string; modifiedTime: string; size?: string }[] };
    const file = json.files?.[0] ?? null;
    return file;
  }

  async upload(file: BackupFile, opts: { knownRemote?: string; force?: boolean } = {}): Promise<{ modifiedTime: string }> {
    const body = JSON.stringify(file);
    const remote = await this.findFile(); // always re-check: another device may have written since
    if (remote && !opts.force && remote.modifiedTime !== opts.knownRemote) {
      throw new DriveError(
        'conflict',
        opts.knownRemote
          ? 'Google Drive has a newer backup from another device. Restore it, or overwrite it on purpose.'
          : 'Google Drive already has a backup this device hasn’t restored. Restore it first, or overwrite it on purpose.',
      );
    }
    const id = remote?.id;
    if (id) {
      const res = await this.request(`${UPLOAD}/files/${id}?uploadType=media&fields=id,modifiedTime`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body,
      });
      const json = (await res.json()) as { modifiedTime?: string };
      return { modifiedTime: json.modifiedTime ?? new Date().toISOString() };
    }
    const meta = {
      name: BACKUP_FILENAME,
      mimeType: 'application/json',
      ...(this.mode === 'appdata' ? { parents: ['appDataFolder'] } : {}),
    };
    const boundary = `dt-${Math.random().toString(36).slice(2)}`;
    const multipart =
      `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(meta)}\r\n` +
      `--${boundary}\r\nContent-Type: application/json\r\n\r\n${body}\r\n--${boundary}--`;
    const res = await this.request(`${UPLOAD}/files?uploadType=multipart&fields=id,modifiedTime`, {
      method: 'POST',
      headers: { 'Content-Type': `multipart/related; boundary=${boundary}` },
      body: multipart,
    });
    const json = (await res.json()) as { id?: string; modifiedTime?: string };
    return { modifiedTime: json.modifiedTime ?? new Date().toISOString() };
  }

  async download(): Promise<{ text: string; modifiedTime: string } | null> {
    const file = await this.findFile();
    if (!file) return null;
    if (Number(file.size ?? 0) > MAX_BACKUP_CHARS * 2) throw new DriveError('too_large', 'The Drive backup is too large to restore.');
    const res = await this.request(`${API}/files/${file.id}?alt=media`);
    const text = await res.text();
    if (text.length > MAX_BACKUP_CHARS) throw new DriveError('too_large', 'The Drive backup is too large to restore.');
    return { text, modifiedTime: file.modifiedTime };
  }
}
