import type { ThemeMode } from '../types';

export interface ThemeDef {
  id: ThemeMode;
  label: string;
  /** CSS background for the picker swatch. */
  swatch: string;
  /** Colour of the check drawn on the swatch when it's chosen. */
  check: string;
  /** Glass themes: frosted cards and white text on a deep colour (see index.css). */
  glass: boolean;
  /** Browser / status-bar colour. */
  bar: string;
}

export const THEMES: ThemeDef[] = [
  { id: 'auto', label: 'Auto', swatch: 'linear-gradient(135deg, #faf8f5 50%, #fcb0ac 50%)', check: '#2b2723', glass: false, bar: '#FAF8F5' },
  { id: 'classic', label: 'Classic', swatch: '#faf8f5', check: '#2b2723', glass: false, bar: '#FAF8F5' },
  { id: 'floral', label: 'Floral', swatch: '#fcb0ac', check: '#5c3a37', glass: false, bar: '#FCB0AC' },
  { id: 'fuchsia', label: 'Fuchsia', swatch: 'radial-gradient(circle at 30% 25%, #d2308e, #8e0f52 70%)', check: '#ffffff', glass: true, bar: '#8E0F52' },
  { id: 'ocean', label: 'Ocean', swatch: 'radial-gradient(circle at 30% 25%, #2f7fd0, #0c3f78 70%)', check: '#ffffff', glass: true, bar: '#0C3F78' },
  { id: 'emerald', label: 'Emerald', swatch: 'radial-gradient(circle at 30% 25%, #1f9f76, #074837 70%)', check: '#ffffff', glass: true, bar: '#074837' },
  { id: 'violet', label: 'Violet', swatch: 'radial-gradient(circle at 30% 25%, #8b55e2, #4a1a91 70%)', check: '#ffffff', glass: true, bar: '#4A1A91' },
  { id: 'sunset', label: 'Sunset', swatch: 'radial-gradient(circle at 30% 25%, #e46a2c, #7d270c 70%)', check: '#ffffff', glass: true, bar: '#7D270C' },
];

export const THEME_IDS = THEMES.map((t) => t.id);
