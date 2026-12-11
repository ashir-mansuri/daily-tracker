/**
 * Small platform helpers for saving and copying files.
 *
 * When the app runs as a published Claude artifact, plain <a download> is
 * blocked by the sandbox, so saves go through the artifact runtime's
 * `downloads` capability if it is present. Everywhere else (your own hosting,
 * the iPhone Home Screen app) the normal browser download is used.
 */
interface DownloadsNS {
  save(req: { filename: string; data: string | Blob }): Promise<{ status: 'saved' | 'delivered' }>;
}
type ClaudeRuntime = { use: (name: string) => Promise<unknown> };

let downloads: Promise<DownloadsNS | null> | null = null;

/** Call once after mount (never during the first script run). */
export function warmPlatform() {
  if (downloads) return;
  const runtime = (window as unknown as { claude?: ClaudeRuntime }).claude;
  downloads = runtime?.use
    ? runtime
        .use('downloads')
        .then((ns) => (ns as DownloadsNS | null) ?? null)
        .catch(() => null)
    : Promise.resolve(null);
}

const within = <T,>(p: Promise<T>, ms: number, fallback: T) =>
  Promise.race([p, new Promise<T>((r) => window.setTimeout(() => r(fallback), ms))]);

export type SaveOutcome = 'saved' | 'declined' | 'failed';

export async function saveTextFile(filename: string, text: string, mime = 'application/json'): Promise<SaveOutcome> {
  const ns = downloads ? await within(downloads, 1200, null) : null;
  if (ns) {
    try {
      await ns.save({ filename, data: text });
      return 'saved';
    } catch (e) {
      const code = (e as { code?: string })?.code;
      if (code === 'declined') return 'declined';
      // fall through to a normal download for any other refusal
    }
  }
  try {
    const url = URL.createObjectURL(new Blob([text], { type: mime }));
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.rel = 'noopener';
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 2000);
    return 'saved';
  } catch {
    return 'failed';
  }
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

export const isStandalone = () =>
  window.matchMedia?.('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;
