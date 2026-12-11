import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { TABS } from '../config';
import { toISO } from '../lib/date';
import { isStandalone } from '../lib/platform';
import { occurrencesOn, type Occurrence } from '../lib/reminders';
import { useStore } from './store';

/**
 * Reminders while the app is open (or in a background tab):
 * - checks every 15 s, and whenever the page becomes visible again;
 * - each occurrence fires once (keys kept for the day), up to 10 min late;
 * - always shows an in-app banner; plays the optional chime when visible;
 * - sends a system notification through the service worker when permission
 *   is granted and the app isn't in the foreground.
 * When the app is fully closed only the exported calendar (.ics) can alert:
 * browsers have no local scheduled notifications without a push server.
 */

export type PermissionState = 'unsupported' | 'preview' | 'default' | 'granted' | 'denied';

export interface Banner extends Occurrence {
  firedAt: number;
}

interface NotificationsValue {
  permission: PermissionState;
  ios: boolean;
  standalone: boolean;
  swReady: boolean;
  request: () => Promise<PermissionState>;
  sendTest: () => Promise<'system' | 'banner'>;
  banners: Banner[];
  dismiss: (key: string) => void;
  playChime: () => void;
}

const Ctx = createContext<NotificationsValue | null>(null);

const FIRED_KEY = 'daily-tracker:v1:__reminders-fired';
const GRACE_MS = 10 * 60_000;
const TAB_IDS = TABS.map((t) => t.id) as string[];

const inPreview = () => typeof window !== 'undefined' && 'claude' in window;
const isIOS = () =>
  /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

function readPermission(): PermissionState {
  if (inPreview()) return 'preview';
  if (typeof Notification === 'undefined') return 'unsupported';
  return Notification.permission === 'default' ? 'default' : Notification.permission;
}

function loadFired(day: string): Set<string> {
  try {
    const raw = JSON.parse(localStorage.getItem(FIRED_KEY) ?? 'null') as { day?: unknown; keys?: unknown } | null;
    if (raw && raw.day === day && Array.isArray(raw.keys)) return new Set(raw.keys.filter((k): k is string => typeof k === 'string').slice(0, 500));
  } catch {
    // unreadable: start fresh
  }
  return new Set();
}
function saveFired(day: string, keys: Set<string>) {
  try {
    localStorage.setItem(FIRED_KEY, JSON.stringify({ day, keys: [...keys] }));
  } catch {
    // storage full or blocked: worst case a reminder could repeat after a reload
  }
}

/* ---------- Chime (Web Audio, no files) ---------- */

let audio: AudioContext | null = null;
function unlockAudio() {
  try {
    audio ??= new AudioContext();
    if (audio.state === 'suspended') void audio.resume();
  } catch {
    audio = null;
  }
}
function chime() {
  if (!audio) return;
  const t = audio.currentTime + 0.02;
  for (const [freq, at] of [
    [659.25, 0],
    [987.77, 0.18],
  ] as const) {
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = 'sine';
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.0001, t + at);
    gain.gain.exponentialRampToValueAtTime(0.16, t + at + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + at + 0.9);
    osc.connect(gain).connect(audio.destination);
    osc.start(t + at);
    osc.stop(t + at + 1);
  }
}

async function showSystem(o: { title: string; body: string; tag: string; tab: string }): Promise<boolean> {
  if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return false;
  const options: NotificationOptions = { body: o.body, tag: o.tag, icon: './icon-192.png', badge: './icon-192.png', data: { tab: o.tab } };
  try {
    const reg = 'serviceWorker' in navigator ? await navigator.serviceWorker.getRegistration() : undefined;
    if (reg) {
      await reg.showNotification(o.title, options);
      return true;
    }
    new Notification(o.title, options); // desktop browsers without a service worker
    return true;
  } catch {
    return false;
  }
}

export function NotificationsProvider({ children }: { children: ReactNode }) {
  const { data } = useStore();
  const [permission, setPermission] = useState<PermissionState>(readPermission);
  const [swReady, setSwReady] = useState(false);
  const [banners, setBanners] = useState<Banner[]>([]);
  const latest = useRef(data);
  latest.current = data;

  // Service worker: only on a real origin (not inside the Claude preview sandbox).
  useEffect(() => {
    if (inPreview() || !('serviceWorker' in navigator) || !window.isSecureContext) return;
    navigator.serviceWorker
      .register('./sw.js', { scope: './' })
      .then(() => setSwReady(true))
      .catch(() => setSwReady(false));
    const onMessage = (e: MessageEvent) => {
      const tab = (e.data as { type?: unknown; tab?: unknown } | null)?.tab;
      if ((e.data as { type?: unknown })?.type === 'open-tab' && typeof tab === 'string' && TAB_IDS.includes(tab)) window.location.hash = tab;
    };
    navigator.serviceWorker.addEventListener('message', onMessage);
    return () => navigator.serviceWorker.removeEventListener('message', onMessage);
  }, []);

  // Browsers only let audio start after a user gesture: unlock it on the first one.
  useEffect(() => {
    if (!data.prefs.reminderChime) return;
    const unlock = () => unlockAudio();
    window.addEventListener('pointerdown', unlock, { once: true });
    window.addEventListener('keydown', unlock, { once: true });
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, [data.prefs.reminderChime]);

  const fire = useCallback((o: Occurrence) => {
    setBanners((list) => [{ ...o, firedAt: Date.now() }, ...list.filter((b) => b.key !== o.key)].slice(0, 3));
    const visible = document.visibilityState === 'visible';
    if (latest.current.prefs.reminderChime && visible) chime();
    if (!visible || !document.hasFocus()) void showSystem({ title: o.title, body: o.body, tag: o.key, tab: o.tab });
  }, []);

  // The scheduler.
  useEffect(() => {
    const check = () => {
      const now = new Date();
      const day = toISO(now);
      const due = occurrencesOn(latest.current, day).filter((o) => {
        const late = now.getTime() - o.at.getTime();
        return late >= 0 && late <= GRACE_MS;
      });
      if (!due.length) return;
      const fired = loadFired(day);
      for (const o of due) {
        if (fired.has(o.key)) continue;
        fired.add(o.key);
        fire(o);
      }
      saveFired(day, fired);
    };
    check();
    const id = window.setInterval(check, 15_000);
    const onVisible = () => {
      setPermission(readPermission());
      if (document.visibilityState === 'visible') check();
    };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('focus', onVisible);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('focus', onVisible);
    };
  }, [fire]);

  const request = useCallback(async (): Promise<PermissionState> => {
    // Must run inside the click handler (iOS and Safari require a user gesture).
    if (inPreview() || typeof Notification === 'undefined') return readPermission();
    try {
      await Notification.requestPermission();
    } catch {
      // older Safari: callback form only; permission is re-read below either way
    }
    const next = readPermission();
    setPermission(next);
    return next;
  }, []);

  const sendTest = useCallback(async () => {
    const o: Occurrence = {
      key: `test-${Date.now()}`,
      ruleId: 'test',
      at: new Date(),
      title: 'Test reminder',
      body: 'Reminders are working on this device.',
      tab: 'wellness',
    };
    setBanners((list) => [{ ...o, firedAt: Date.now() }, ...list].slice(0, 3));
    if (latest.current.prefs.reminderChime) {
      unlockAudio();
      chime();
    }
    return (await showSystem({ title: o.title, body: o.body, tag: 'test', tab: o.tab })) ? 'system' : 'banner';
  }, []);

  const dismiss = useCallback((key: string) => setBanners((list) => list.filter((b) => b.key !== key)), []);
  const playChime = useCallback(() => {
    unlockAudio();
    chime();
  }, []);

  const value = useMemo(
    () => ({ permission, ios: isIOS(), standalone: isStandalone(), swReady, request, sendTest, banners, dismiss, playChime }),
    [permission, swReady, request, sendTest, banners, dismiss, playChime],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useNotifications(): NotificationsValue {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useNotifications must be used inside <NotificationsProvider>');
  return ctx;
}
