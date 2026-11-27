/**
 * BrightPath semantic colour tokens (feature 41 FR-011, US-41.6;
 * requirement BP-UX-NATIVE-TOKENS-001).
 *
 * One semantic vocabulary (surface, on-surface, success, warning, error,
 * info, focus and their "on" partners) with light, dark and high-contrast
 * variants. The portal MUI v7 theme reads these values; the Flutter Material 3
 * theme carries the same values as Dart constants in
 * apps/flutter/lib/core/theme/brightpath_semantic_tokens.dart (Flutter never
 * imports this package).
 *
 * Every declared contrast pair meets WCAG 2.2 AA in every variant: text pairs
 * at 4.5:1 and the focus indicator at 3:1 against each surface.
 *
 * Supply-chain rule: this module is pure data plus pure functions. It imports
 * nothing (no storage, auth, session or credential module) and its token names
 * and values never touch credentials, so a seeded credential canary cannot
 * reach a token or theme artifact through it.
 */

export type SemanticThemeVariant = 'light' | 'dark' | 'high_contrast';

export const SEMANTIC_THEME_VARIANTS: readonly SemanticThemeVariant[] = [
  'light',
  'dark',
  'high_contrast',
];

export type SemanticColorRole =
  | 'surface'
  | 'surfaceContainer'
  | 'onSurface'
  | 'onSurfaceVariant'
  | 'primary'
  | 'onPrimary'
  | 'success'
  | 'onSuccess'
  | 'warning'
  | 'onWarning'
  | 'error'
  | 'onError'
  | 'info'
  | 'onInfo'
  | 'focus';

export const SEMANTIC_COLOR_ROLES: readonly SemanticColorRole[] = [
  'surface',
  'surfaceContainer',
  'onSurface',
  'onSurfaceVariant',
  'primary',
  'onPrimary',
  'success',
  'onSuccess',
  'warning',
  'onWarning',
  'error',
  'onError',
  'info',
  'onInfo',
  'focus',
];

export type SemanticColorSet = Readonly<Record<SemanticColorRole, string>>;

/** Uppercase #RRGGBB values; the Flutter constants mirror them exactly. */
export const semanticColors: Readonly<Record<SemanticThemeVariant, SemanticColorSet>> = {
  light: {
    surface: '#FFFFFF',
    surfaceContainer: '#F7F7F8',
    onSurface: '#0A0A0A',
    onSurfaceVariant: '#4B5260',
    primary: '#0A0A0A',
    onPrimary: '#FFFFFF',
    success: '#146C2E',
    onSuccess: '#FFFFFF',
    warning: '#8A4B00',
    onWarning: '#FFFFFF',
    error: '#B3261E',
    onError: '#FFFFFF',
    info: '#0B57D0',
    onInfo: '#FFFFFF',
    focus: '#0B57D0',
  },
  dark: {
    surface: '#111111',
    surfaceContainer: '#1A1A1A',
    onSurface: '#E8EAED',
    onSurfaceVariant: '#B4B9C0',
    primary: '#E8EAED',
    onPrimary: '#0A0A0A',
    success: '#6DD58C',
    onSuccess: '#00391A',
    warning: '#FFB95C',
    onWarning: '#3F2500',
    error: '#F2B8B5',
    onError: '#601410',
    info: '#A8C7FA',
    onInfo: '#062E6F',
    focus: '#A8C7FA',
  },
  high_contrast: {
    surface: '#FFFFFF',
    surfaceContainer: '#FFFFFF',
    onSurface: '#000000',
    onSurfaceVariant: '#1F1F1F',
    primary: '#000000',
    onPrimary: '#FFFFFF',
    success: '#004D1A',
    onSuccess: '#FFFFFF',
    warning: '#5C3200',
    onWarning: '#FFFFFF',
    error: '#8C0009',
    onError: '#FFFFFF',
    info: '#00327D',
    onInfo: '#FFFFFF',
    focus: '#0000C8',
  },
};

export type SemanticContrastKind = 'text' | 'focus';

export interface SemanticContrastPair {
  id: string;
  kind: SemanticContrastKind;
  foreground: SemanticColorRole;
  background: SemanticColorRole;
}

/** WCAG 2.2 AA: 1.4.3 text 4.5:1; 1.4.11 / 2.4.13 focus indicator 3:1. */
export const SEMANTIC_CONTRAST_MINIMUM: Readonly<Record<SemanticContrastKind, number>> = {
  text: 4.5,
  focus: 3,
};

const SURFACES: readonly SemanticColorRole[] = ['surface', 'surfaceContainer'];
const TEXT_ON_SURFACE: readonly SemanticColorRole[] = [
  'onSurface',
  'onSurfaceVariant',
  'primary',
  'success',
  'warning',
  'error',
  'info',
];
const FILLED: readonly [SemanticColorRole, SemanticColorRole][] = [
  ['onPrimary', 'primary'],
  ['onSuccess', 'success'],
  ['onWarning', 'warning'],
  ['onError', 'error'],
  ['onInfo', 'info'],
];

function buildPairs(): SemanticContrastPair[] {
  const pairs: SemanticContrastPair[] = [];
  for (const background of SURFACES) {
    for (const foreground of TEXT_ON_SURFACE) {
      pairs.push({ id: `${foreground}/${background}`, kind: 'text', foreground, background });
    }
    pairs.push({ id: `focus/${background}`, kind: 'focus', foreground: 'focus', background });
  }
  for (const [foreground, background] of FILLED) {
    pairs.push({ id: `${foreground}/${background}`, kind: 'text', foreground, background });
  }
  return pairs;
}

/** Every pairing the surfaces render; each must pass in every variant. */
export const SEMANTIC_CONTRAST_PAIRS: readonly SemanticContrastPair[] = buildPairs();

function channel(value: number): number {
  const c = value / 255;
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

function relativeLuminance(hex: string): number | null {
  const match = /^#([0-9a-f]{6})$/i.exec(hex.trim());
  if (!match) return null;
  const n = parseInt(match[1], 16);
  return 0.2126 * channel((n >> 16) & 255) + 0.7152 * channel((n >> 8) & 255) + 0.0722 * channel(n & 255);
}

/** WCAG contrast ratio of two #RRGGBB colours, or null for any other value. */
export function semanticContrastRatio(a: string, b: string): number | null {
  const la = relativeLuminance(a);
  const lb = relativeLuminance(b);
  if (la === null || lb === null) return null;
  const [hi, lo] = la > lb ? [la, lb] : [lb, la];
  return (hi + 0.05) / (lo + 0.05);
}

export interface SemanticContrastFailure {
  ref: string;
  ratio: number | null;
  minimum: number;
}

/**
 * Accessibility check for a colour set (defaults to the shipped tokens).
 * A missing or non-hex value fails closed.
 */
export function findSemanticContrastFailures(
  colors: Readonly<Record<SemanticThemeVariant, Partial<Record<SemanticColorRole, string>>>> = semanticColors,
  pairs: readonly SemanticContrastPair[] = SEMANTIC_CONTRAST_PAIRS,
): SemanticContrastFailure[] {
  const failures: SemanticContrastFailure[] = [];
  for (const variant of SEMANTIC_THEME_VARIANTS) {
    for (const pair of pairs) {
      const fg = colors[variant]?.[pair.foreground];
      const bg = colors[variant]?.[pair.background];
      const minimum = SEMANTIC_CONTRAST_MINIMUM[pair.kind];
      const ratio = fg === undefined || bg === undefined ? null : semanticContrastRatio(fg, bg);
      if (ratio === null || ratio < minimum) {
        failures.push({ ref: `${pair.id}.${variant}`, ratio, minimum });
      }
    }
  }
  return failures;
}

export function semanticColorsFor(variant: SemanticThemeVariant): SemanticColorSet {
  return semanticColors[variant];
}

/** Token manifest in the shape the backend token-change gate evaluates. */
export interface SemanticTokenManifestEntry {
  name: string;
  category: 'color';
  values: Record<SemanticThemeVariant, string>;
}

export function semanticTokenManifest(): SemanticTokenManifestEntry[] {
  return SEMANTIC_COLOR_ROLES.map((role) => ({
    name: `color.${role}`,
    category: 'color',
    values: {
      light: semanticColors.light[role],
      dark: semanticColors.dark[role],
      high_contrast: semanticColors.high_contrast[role],
    },
  }));
}
