/**
 * BP-UX-NATIVE-TOKENS-001 (feature 41 FR-011).
 *
 * The token-change check. Shared design tokens express semantic colour,
 * spacing, typography and motion only. A change fails when it:
 *  - adds a WebView shell dependency (any surface),
 *  - adds a storage key shared between browser and native credential stores,
 *    or a token whose name or value touches credentials,
 *  - leaves a light/dark/high-contrast variant below WCAG 2.2 AA contrast
 *    (text 4.5:1, focus indicator 3:1),
 *  - or carries a seeded credential canary.
 * Reverting the offending part restores a passing check.
 */

export type TokenCategory = 'color' | 'spacing' | 'typography' | 'motion';
export const TOKEN_CATEGORIES: readonly TokenCategory[] = [
  'color',
  'spacing',
  'typography',
  'motion',
];

export type ThemeVariant = 'light' | 'dark' | 'high_contrast';
export const THEME_VARIANTS: readonly ThemeVariant[] = [
  'light',
  'dark',
  'high_contrast',
];

/** DesignToken: semantic token with per-variant values. */
export interface DesignToken {
  name: string;
  category: string;
  values: Partial<Record<ThemeVariant, string>>;
}

/** A foreground/background pairing that must stay accessible per variant. */
export interface ContrastPair {
  id: string;
  kind: 'text' | 'focus';
  foreground: string;
  background: string;
}

export interface TokenChange {
  tokens: DesignToken[];
  contrastPairs: ContrastPair[];
  addedDependencies: { surface: 'web' | 'native'; name: string }[];
  webStorageKeys: string[];
  nativeStorageKeys: string[];
  /** Serialized token/theme artifacts that will ship. */
  artifacts: string[];
}

export type TokenFailureKind =
  | 'non_semantic_category'
  | 'webview_dependency'
  | 'shared_storage_key'
  | 'credential_coupling'
  | 'inaccessible_variant'
  | 'missing_variant'
  | 'credential_canary';

export interface TokenFailure {
  kind: TokenFailureKind;
  ref: string;
}

const WEBVIEW_PATTERNS = [
  /webview/i,
  /inappwebview/i,
  /capacitor/i,
  /cordova/i,
  /electron/i,
];

const CREDENTIAL_PATTERNS = [
  /token/i,
  /session/i,
  /cookie/i,
  /secret/i,
  /password/i,
  /credential/i,
  /bearer/i,
  /refresh/i,
  /jwt/i,
];

export const CONTRAST_MINIMUM: Readonly<Record<ContrastPair['kind'], number>> =
  { text: 4.5, focus: 3 };

function channel(value: number): number {
  const c = value / 255;
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

function luminance(hex: string): number | null {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return null;
  const n = parseInt(m[1], 16);
  return (
    0.2126 * channel((n >> 16) & 255) +
    0.7152 * channel((n >> 8) & 255) +
    0.0722 * channel(n & 255)
  );
}

/** WCAG relative contrast ratio, or null for a non-hex value. */
export function contrastRatio(a: string, b: string): number | null {
  const la = luminance(a);
  const lb = luminance(b);
  if (la === null || lb === null) return null;
  const [hi, lo] = la > lb ? [la, lb] : [lb, la];
  return (hi + 0.05) / (lo + 0.05);
}

function tokenValue(
  tokens: readonly DesignToken[],
  name: string,
  variant: ThemeVariant,
): string | undefined {
  return tokens.find((t) => t.name === name)?.values[variant];
}

function contrastFailures(change: TokenChange): TokenFailure[] {
  const failures: TokenFailure[] = [];
  for (const pair of change.contrastPairs) {
    for (const variant of THEME_VARIANTS) {
      const fg = tokenValue(change.tokens, pair.foreground, variant);
      const bg = tokenValue(change.tokens, pair.background, variant);
      const ref = `${pair.id}.${variant}`;
      if (fg === undefined || bg === undefined) {
        failures.push({ kind: 'missing_variant', ref });
        continue;
      }
      const ratio = contrastRatio(fg, bg);
      if (ratio === null || ratio < CONTRAST_MINIMUM[pair.kind]) {
        failures.push({ kind: 'inaccessible_variant', ref });
      }
    }
  }
  return failures;
}

function tokenFailures(change: TokenChange): TokenFailure[] {
  const failures: TokenFailure[] = [];
  for (const token of change.tokens) {
    if (!TOKEN_CATEGORIES.includes(token.category as TokenCategory)) {
      failures.push({ kind: 'non_semantic_category', ref: token.name });
    }
    const values = Object.values(token.values).join(' ');
    if (CREDENTIAL_PATTERNS.some((p) => p.test(`${token.name} ${values}`))) {
      failures.push({ kind: 'credential_coupling', ref: token.name });
    }
  }
  return failures;
}

/** FR-011 token-change gate. */
export function evaluateTokenChange(
  change: TokenChange,
  credentialCanary: string,
): { passes: boolean; failures: TokenFailure[] } {
  const failures: TokenFailure[] = [
    ...tokenFailures(change),
    ...contrastFailures(change),
  ];
  for (const dep of change.addedDependencies) {
    if (WEBVIEW_PATTERNS.some((p) => p.test(dep.name))) {
      failures.push({ kind: 'webview_dependency', ref: dep.name });
    }
  }
  const native = new Set(change.nativeStorageKeys);
  for (const key of change.webStorageKeys) {
    if (native.has(key))
      failures.push({ kind: 'shared_storage_key', ref: key });
  }
  if (
    credentialCanary.length > 0 &&
    change.artifacts.some((a) => a.includes(credentialCanary))
  ) {
    failures.push({ kind: 'credential_canary', ref: 'artifacts' });
  }
  return { passes: failures.length === 0, failures };
}
