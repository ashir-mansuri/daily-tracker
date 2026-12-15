import { defineConfig, type PluginOption } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

// `npm run build`         → dist/ (code-split, relative paths so it works on any static host)
// `npm run build:single`  → dist/index.html, one self-contained file.
// motion/react fetches its layout code lazily; a single file can't fetch,
// so the single build aliases it to motion/react-sync, which bundles it.
/**
 * Content-Security-Policy for the normal production build. Scripts may come only
 * from this site and Google's sign-in client; network calls only to Drive.
 * (Not added in dev, where Vite injects inline scripts, or to the single-file
 * build, whose script is inline by design.)
 */
const CSP = [
  "default-src 'self'",
  "script-src 'self' https://accounts.google.com/gsi/client",
  "connect-src 'self' https://www.googleapis.com https://accounts.google.com/gsi/",
  "frame-src https://accounts.google.com/gsi/",
  // Motion's popLayout injects a <style> element at runtime. Inline styles are a far
  // smaller risk than inline scripts, which stay blocked.
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://accounts.google.com/gsi/style",
  // 'self' and data: for the bundled dot-matrix numerals (fonts can't run script).
  "font-src 'self' data: https://fonts.gstatic.com",
  "img-src 'self' data: blob:",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'none'",
].join('; ');

const csp = (): PluginOption => ({
  name: 'inject-csp',
  apply: 'build',
  transformIndexHtml: (html) =>
    html.replace('<meta charset="UTF-8" />', `<meta charset="UTF-8" />\n    <meta http-equiv="Content-Security-Policy" content="${CSP}" />`),
});

export default defineConfig(({ mode }) => {
  const single = mode === 'single';
  const plugins: PluginOption[] = [react(), tailwindcss()];
  if (single) plugins.push(viteSingleFile());
  else plugins.push(csp());
  return {
    base: './',
    plugins,
    build: { chunkSizeWarningLimit: 900 },
    resolve: single ? { alias: [{ find: /^motion\/react$/, replacement: 'motion/react-sync' }] } : undefined,
  };
});
