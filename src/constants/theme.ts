/**
 * HealthLog design tokens.
 *
 * The surfaces, labels and fills follow Apple's system palette (grouped
 * background, secondary grouped background, label / secondary label), so the
 * app sits naturally next to Health and Fitness. Two things sit on top:
 *
 * - A small set of vibrant *category* swatches. Every measure, list row and
 *   feature gets one, the way Health colours Heart in red and Medications in
 *   teal. They carry identity, never meaning.
 * - *Status* colours for reference ranges. These clear WCAG AA against the
 *   card surface and are always paired with a word and a glyph (see
 *   `components/ui/range-badge.tsx`), so they never rely on hue alone.
 */

import '@/global.css';

import { Platform } from 'react-native';

export const Colors = {
  light: {
    text: '#000000',
    textSecondary: '#6C6C70',
    textTertiary: '#8A8A8E',
    background: '#F2F2F7',
    card: '#FFFFFF',
    /** Fills that sit on a card: stepper buttons, segmented tracks, input wells. */
    fill: '#EFEFF4',
    fillStrong: '#E3E3E8',
    /** Raised thumb on a fill, e.g. the selected segment. */
    thumb: '#FFFFFF',
    separator: '#C6C6C8',
    tint: '#0A7F8C',
    tintSoft: '#E1F3F4',
    onTint: '#FFFFFF',
    switchOn: '#34C759',
    normal: '#1E7B34',
    normalSoft: '#E3F5E7',
    borderline: '#A35400',
    borderlineSoft: '#FFF0DB',
    high: '#D70015',
    highSoft: '#FFE6E8',
    low: '#0052CC',
    lowSoft: '#E4EEFF',
    critical: '#9E0019',
    criticalSoft: '#FAD8DC',
    /** Vivid status fills for graphics (bars, chart points), never for text. */
    normalVivid: '#34C759',
    borderlineVivid: '#FF9F0A',
    highVivid: '#FF3B30',
    lowVivid: '#007AFF',
    criticalVivid: '#C7002B',
  },
  dark: {
    text: '#FFFFFF',
    textSecondary: '#98989F',
    textTertiary: '#7C7C82',
    background: '#000000',
    card: '#1C1C1E',
    fill: '#2C2C2E',
    fillStrong: '#3A3A3C',
    thumb: '#636366',
    separator: '#38383A',
    tint: '#4FD3DF',
    tintSoft: '#0D3034',
    onTint: '#00262A',
    switchOn: '#30D158',
    normal: '#30D158',
    normalSoft: '#0E2E17',
    borderline: '#FFB340',
    borderlineSoft: '#33240C',
    high: '#FF6961',
    highSoft: '#3A1416',
    low: '#64A8FF',
    lowSoft: '#0E2342',
    critical: '#FF8A93',
    criticalSoft: '#45131A',
    normalVivid: '#30D158',
    borderlineVivid: '#FF9F0A',
    highVivid: '#FF453A',
    lowVivid: '#0A84FF',
    criticalVivid: '#FF6482',
  },
} as const;

/** Maps a range level to its vivid graphic colour key. */
export const VIVID = {
  normal: 'normalVivid',
  borderline: 'borderlineVivid',
  high: 'highVivid',
  low: 'lowVivid',
  critical: 'criticalVivid',
} as const;

export type ThemeColor = keyof typeof Colors.light & keyof typeof Colors.dark;
export type Theme = typeof Colors.light | typeof Colors.dark;

/**
 * Category swatches. `solid` is the single colour (icons on cards, chart lines,
 * labels); `from`/`to` are the top and bottom of the glossy gradient used on
 * icon tiles and quick-log cards.
 */
export const Swatches = {
  pink: { light: '#FF2D55', dark: '#FF375F', from: '#FF6482', to: '#FF2D55' },
  red: { light: '#FF3B30', dark: '#FF453A', from: '#FF6E64', to: '#F2301F' },
  orange: { light: '#FF8A00', dark: '#FF9F0A', from: '#FFB443', to: '#FF8000' },
  yellow: { light: '#E5A000', dark: '#FFD60A', from: '#FFD84D', to: '#FFB800' },
  green: { light: '#28A745', dark: '#30D158', from: '#5EDB7C', to: '#24B347' },
  mint: { light: '#00A89E', dark: '#63E6E2', from: '#3FE0CF', to: '#00B8A9' },
  teal: { light: '#0A97AD', dark: '#40CBE0', from: '#3FD0E0', to: '#0F9FB5' },
  cyan: { light: '#1A9FE0', dark: '#64D2FF', from: '#5ACBFA', to: '#1E96E0' },
  blue: { light: '#007AFF', dark: '#0A84FF', from: '#4DA2FF', to: '#0A6CF5' },
  indigo: { light: '#5856D6', dark: '#5E5CE6', from: '#827FFF', to: '#5450D8' },
  purple: { light: '#AF52DE', dark: '#BF5AF2', from: '#CF7DFF', to: '#A143D6' },
  gray: { light: '#8E8E93', dark: '#8E8E93', from: '#AEAEB4', to: '#7F7F86' },
} as const;

export type Tone = keyof typeof Swatches;

export function toneColor(tone: Tone, scheme: 'light' | 'dark'): string {
  return Swatches[tone][scheme];
}

/** `#RRGGBB` → `rgba(r, g, b, alpha)`, for washes and glows. */
export function withAlpha(hex: string, alpha: number): string {
  const value = hex.replace('#', '');
  const r = Number.parseInt(value.slice(0, 2), 16);
  const g = Number.parseInt(value.slice(2, 4), 16);
  const b = Number.parseInt(value.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

/** A top-to-bottom gloss for tiles. */
export function toneGradient(tone: Tone, angle = 160): string {
  return `linear-gradient(${angle}deg, ${Swatches[tone].from} 0%, ${Swatches[tone].to} 100%)`;
}

export const Fonts = Platform.select({
  ios: {
    /** iOS `UIFontDescriptorSystemDesignDefault` */
    sans: 'system-ui',
    /** iOS `UIFontDescriptorSystemDesignSerif` */
    serif: 'ui-serif',
    /** iOS `UIFontDescriptorSystemDesignRounded` — used for every number. */
    rounded: 'ui-rounded',
    /** iOS `UIFontDescriptorSystemDesignMonospaced` */
    mono: 'ui-monospace',
  },
  default: {
    sans: 'normal',
    serif: 'serif',
    rounded: 'normal',
    mono: 'monospace',
  },
  web: {
    sans: 'var(--font-display)',
    serif: 'var(--font-serif)',
    rounded: 'var(--font-rounded)',
    mono: 'var(--font-mono)',
  },
});

export const Spacing = {
  half: 2,
  one: 4,
  oneHalf: 6,
  two: 8,
  twoHalf: 12,
  three: 16,
  threeHalf: 20,
  four: 24,
  five: 32,
  six: 64,
} as const;

export const Radius = {
  xs: 6,
  sm: 8,
  md: 12,
  lg: 16,
  /** Cards and grouped lists. */
  xl: 22,
  xxl: 28,
  pill: 999,
} as const;

/** Minimum tap target. Kept at 48dp for users with reduced dexterity. */
export const HitSize = 48;

export const MaxContentWidth = 720;
