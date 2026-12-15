import { Component, useState, type ErrorInfo, type ReactNode } from 'react';
import { copyText } from '../lib/platform';

const NAMESPACE = 'daily-tracker:v1:';

/** Everything the app stored, as one JSON string, so a user can rescue data from a broken state. */
function rawStoredData(): string {
  const out: Record<string, unknown> = {};
  try {
    for (const key of Object.keys(localStorage)) {
      if (!key.startsWith(NAMESPACE)) continue;
      const raw = localStorage.getItem(key);
      try {
        out[key.slice(NAMESPACE.length)] = raw == null ? null : JSON.parse(raw);
      } catch {
        out[key.slice(NAMESPACE.length)] = raw;
      }
    }
  } catch {
    /* storage unavailable */
  }
  return JSON.stringify({ app: 'daily-tracker', schema: 2, exportedAt: new Date().toISOString(), data: out }, null, 2);
}

function Fallback({ label, error, onRetry, allowReset }: { label: string; error: Error; onRetry: () => void; allowReset: boolean }) {
  const [copied, setCopied] = useState(false);
  const [armed, setArmed] = useState(false);
  return (
    <div role="alert" className="mx-auto my-8 max-w-lg rounded-2xl border border-line bg-card p-6 text-sm shadow-card">
      <p className="text-base font-semibold">{label} couldn’t be shown.</p>
      <p className="mt-1 text-muted">Some saved data looks damaged. Your data hasn’t been deleted. Copy it before trying anything else.</p>
      <pre className="mt-3 max-h-24 overflow-auto rounded-lg bg-subtle p-2 text-xs text-ink-soft">{error.message.slice(0, 300)}</pre>
      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" className="press h-9 rounded-full border border-line px-4" onClick={onRetry}>
          Try again
        </button>
        <button
          type="button"
          className="press h-9 rounded-full border border-line px-4"
          onClick={async () => setCopied(await copyText(rawStoredData()))}
        >
          {copied ? 'Copied' : 'Copy saved data'}
        </button>
        {allowReset && (
          <button
            type="button"
            className="press h-9 rounded-full bg-rose-700 px-4 text-on-accent"
            onClick={() => {
              if (!armed) return setArmed(true);
              try {
                for (const k of Object.keys(localStorage)) if (k.startsWith(NAMESPACE) && !k.includes('__quarantine')) localStorage.removeItem(k);
              } catch {
                /* ignore */
              }
              window.location.reload();
            }}
          >
            {armed ? 'Tap again to clear and reload' : 'Clear saved data'}
          </button>
        )}
      </div>
    </div>
  );
}

/**
 * Contains a rendering crash to one view (or, at the root, offers a recovery
 * screen) instead of unmounting the whole app to a blank page.
 */
export class ErrorBoundary extends Component<
  { children: ReactNode; label: string; allowReset?: boolean },
  { error: Error | null }
> {
  state: { error: Error | null } = { error: null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.warn(`[${this.props.label}]`, error, info.componentStack);
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <Fallback
        label={this.props.label}
        error={this.state.error}
        allowReset={Boolean(this.props.allowReset)}
        onRetry={() => this.setState({ error: null })}
      />
    );
  }
}
