/**
 * FR-011 / US-41.6 (BP-UX-NATIVE-TOKENS-001, AC BP-UX-NATIVE-TOKENS-AC-001).
 *
 * Shared semantic tokens expose accessible light/dark/high-contrast variants,
 * the MUI theme takes its semantic palette from them, and neither the tokens
 * nor the theme couple to storage, auth or credentials: a seeded credential
 * canary never appears in token or theme output.
 *
 * The contrast maths below is an independent WCAG 2.2 implementation, so the
 * test does not grade the shipped tokens with the module's own helper.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  SEMANTIC_COLOR_ROLES,
  SEMANTIC_CONTRAST_PAIRS,
  SEMANTIC_THEME_VARIANTS,
  findSemanticContrastFailures,
  semanticColors,
  semanticContrastRatio,
  semanticTokenManifest,
  type SemanticColorRole,
  type SemanticThemeVariant,
} from '@brightpath/shared/tokens';
import { createAppTheme, muiModeFor, semanticPalette } from '@/theme/muiTheme';

// Vitest serves this module through a dev-server URL (or a file: URL),
// never a plain file: path, so anchor the source scan on a real path.
const MODULE_PATH = (() => {
  const url = new URL(import.meta.url);
  if (url.protocol === 'file:') return fileURLToPath(url);
  return decodeURIComponent(url.pathname.replace(/^\/@fs/, ''));
})();
const REPO_ROOT = join(MODULE_PATH, '../../../../../');
const TOKENS_DIR = join(REPO_ROOT, 'packages', 'shared', 'src', 'tokens');
const THEME_DIR = join(REPO_ROOT, 'apps', 'portal', 'src', 'theme', 'muiTheme');

function linear(channel: number): number {
  const c = channel / 255;
  return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

function luminance(hex: string): number {
  expect(hex).toMatch(/^#[0-9A-F]{6}$/);
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
}

function ratio(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

const TEXT_ROLES: SemanticColorRole[] = ['onSurface', 'onSurfaceVariant', 'success', 'warning', 'error', 'info'];
const SURFACES: SemanticColorRole[] = ['surface', 'surfaceContainer'];
const FILLED: [SemanticColorRole, SemanticColorRole][] = [
  ['onPrimary', 'primary'],
  ['onSuccess', 'success'],
  ['onWarning', 'warning'],
  ['onError', 'error'],
  ['onInfo', 'info'],
];

describe('FR-011 semantic tokens: accessible variants', () => {
  it('defines light, dark and high-contrast with every semantic role', () => {
    expect([...SEMANTIC_THEME_VARIANTS]).toEqual(['light', 'dark', 'high_contrast']);
    for (const role of ['surface', 'onSurface', 'success', 'warning', 'error', 'info', 'focus'] as const) {
      expect(SEMANTIC_COLOR_ROLES).toContain(role);
    }
    for (const variant of SEMANTIC_THEME_VARIANTS) {
      expect(Object.keys(semanticColors[variant]).sort()).toEqual([...SEMANTIC_COLOR_ROLES].sort());
    }
  });

  describe.each(SEMANTIC_THEME_VARIANTS)('%s variant', (variant: SemanticThemeVariant) => {
    const t = semanticColors[variant];

    it.each(SURFACES.flatMap((bg) => TEXT_ROLES.map((fg) => [fg, bg] as const)))(
      'text %s on %s meets 4.5:1',
      (fg, bg) => {
        expect(ratio(t[fg], t[bg])).toBeGreaterThanOrEqual(4.5);
      },
    );

    it.each(FILLED)('filled text %s on %s meets 4.5:1', (fg, bg) => {
      expect(ratio(t[fg], t[bg])).toBeGreaterThanOrEqual(4.5);
    });

    it.each(SURFACES)('focus indicator on %s meets 3:1', (bg) => {
      expect(ratio(t.focus, t[bg])).toBeGreaterThanOrEqual(3);
    });
  });

  it('the shared contrast check agrees with the independent maths and passes', () => {
    expect(findSemanticContrastFailures()).toEqual([]);
    for (const variant of SEMANTIC_THEME_VARIANTS) {
      for (const pair of SEMANTIC_CONTRAST_PAIRS) {
        const fg = semanticColors[variant][pair.foreground];
        const bg = semanticColors[variant][pair.background];
        expect(semanticContrastRatio(fg, bg)).toBeCloseTo(ratio(fg, bg), 6);
      }
    }
  });

  it('fails an inaccessible dark variant and passes again once reverted', () => {
    const broken = { ...semanticColors, dark: { ...semanticColors.dark, error: '#3A1010' } };
    const failures = findSemanticContrastFailures(broken);
    expect(failures.map((f) => f.ref)).toContain('error/surface.dark');
    expect(findSemanticContrastFailures({ ...broken, dark: semanticColors.dark })).toEqual([]);
  });

  it('fails closed on a missing or non-hex value', () => {
    const missing = { ...semanticColors, high_contrast: { ...semanticColors.high_contrast, focus: undefined } };
    expect(findSemanticContrastFailures(missing).map((f) => f.ref)).toContain('focus/surface.high_contrast');
    const nonHex = { ...semanticColors, light: { ...semanticColors.light, info: 'var(--x)' } };
    expect(findSemanticContrastFailures(nonHex).map((f) => f.ref)).toContain('info/surface.light');
  });
});

describe('FR-011 portal MUI theme takes its palette from the tokens', () => {
  it.each(SEMANTIC_THEME_VARIANTS)('%s palette mirrors the semantic tokens', (variant) => {
    const t = semanticColors[variant];
    const theme = createAppTheme(variant, undefined, 'ltr');
    const p = theme.palette;
    expect(p.mode).toBe(muiModeFor(variant));
    expect(p.background.default).toBe(t.surface);
    expect(p.text.primary).toBe(t.onSurface);
    expect(p.text.secondary).toBe(t.onSurfaceVariant);
    expect(p.primary.main).toBe(t.primary);
    expect(p.primary.contrastText).toBe(t.onPrimary);
    expect(p.success.main).toBe(t.success);
    expect(p.success.contrastText).toBe(t.onSuccess);
    expect(p.warning.main).toBe(t.warning);
    expect(p.warning.contrastText).toBe(t.onWarning);
    expect(p.error.main).toBe(t.error);
    expect(p.error.contrastText).toBe(t.onError);
    expect(p.info.main).toBe(t.info);
    expect(p.info.contrastText).toBe(t.onInfo);
    expect(p.focus.main).toBe(t.focus);
  });

  it('keeps MUI v7 semantics: dark is a dark scheme, high contrast a light one', () => {
    expect(createAppTheme('dark', undefined, 'ltr').palette.mode).toBe('dark');
    expect(createAppTheme('high_contrast', undefined, 'ltr').palette.mode).toBe('light');
    expect(createAppTheme('light', undefined, 'ltr').palette.mode).toBe('light');
  });

  it('pins high-contrast tints so no derived shade weakens contrast', () => {
    const p = createAppTheme('high_contrast', undefined, 'ltr').palette;
    for (const role of ['success', 'warning', 'error', 'info'] as const) {
      expect(p[role].light).toBe(semanticColors.high_contrast[role]);
      expect(p[role].dark).toBe(semanticColors.high_contrast[role]);
    }
    expect(p.divider).toBe(semanticColors.high_contrast.onSurface);
  });

  it('tenant branding never overrides the high-contrast palette', () => {
    const branded = createAppTheme('high_contrast', { primaryColor: '#FFEE00' }, 'ltr');
    expect(branded.palette.primary.main).toBe(semanticColors.high_contrast.primary);
    expect(createAppTheme('light', { primaryColor: '#123456' }, 'ltr').palette.primary.main).toBe('#123456');
  });

  it('dark paper keeps the container tone; light paper stays the surface', () => {
    expect(createAppTheme('dark', undefined, 'ltr').palette.background.paper).toBe(semanticColors.dark.surfaceContainer);
    expect(createAppTheme('light', undefined, 'ltr').palette.background.paper).toBe(semanticColors.light.surface);
  });
});

describe('US-41.6 tokens and theme never share credentials or storage', () => {
  const CANARY = 'bp-canary-7f3c1e9a-design-token-leak';

  beforeEach(() => {
    localStorage.setItem('access_token', CANARY);
    sessionStorage.setItem('refresh_token', CANARY);
    document.cookie = `bp_session=${CANARY}; path=/`;
  });

  afterEach(() => {
    localStorage.removeItem('access_token');
    sessionStorage.removeItem('refresh_token');
    document.cookie = 'bp_session=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/';
  });

  it('a seeded credential canary never appears in token output', () => {
    const outputs = [
      JSON.stringify(semanticColors),
      JSON.stringify(semanticTokenManifest()),
      JSON.stringify(SEMANTIC_CONTRAST_PAIRS),
      ...SEMANTIC_THEME_VARIANTS.map((v) => JSON.stringify(semanticPalette(v))),
    ];
    for (const out of outputs) expect(out).not.toContain(CANARY);
  });

  it('a seeded credential canary never appears in theme output', () => {
    for (const variant of SEMANTIC_THEME_VARIANTS) {
      const theme = createAppTheme(variant, undefined, 'ltr');
      const seen = new WeakSet<object>();
      const serialized = JSON.stringify(theme, (_key, value: unknown) => {
        if (typeof value === 'function') return String(value);
        if (value && typeof value === 'object') {
          if (seen.has(value)) return undefined;
          seen.add(value);
        }
        return value;
      });
      expect(serialized.length).toBeGreaterThan(1000);
      expect(serialized).not.toContain(CANARY);
    }
  });

  it('token names and values carry no credential vocabulary', () => {
    const credential = /token|session|cookie|secret|password|credential|bearer|refresh|jwt/i;
    const manifest = semanticTokenManifest();
    // The loop below proves nothing over an empty manifest: pin one entry per role.
    expect(manifest.map((entry) => entry.name)).toEqual(SEMANTIC_COLOR_ROLES.map((role) => `color.${role}`));
    for (const entry of manifest) {
      expect(entry.category).toBe('color');
      expect(`${entry.name} ${Object.values(entry.values).join(' ')}`).not.toMatch(credential);
    }
  });

  function sources(dir: string): [string, string][] {
    return readdirSync(dir)
      .filter((f) => f.endsWith('.ts') && !f.endsWith('.test.ts'))
      .map((f) => [f, readFileSync(join(dir, f), 'utf8')]);
  }

  function importSpecifiers(source: string): string[] {
    const specs: string[] = [];
    const re = /(?:import|export)[^'"`;]*?from\s*['"]([^'"]+)['"]|import\(\s*['"]([^'"]+)['"]\s*\)|require\(\s*['"]([^'"]+)['"]\s*\)/g;
    for (const m of source.matchAll(re)) specs.push(m[1] ?? m[2] ?? m[3]);
    return specs;
  }

  it('token modules import only sibling token modules', () => {
    const files = sources(TOKENS_DIR);
    expect(files.map(([f]) => f)).toContain('semantic.ts');
    // Without this the loop passes over a parser that sees no imports.
    const index = files.find(([f]) => f === 'index.ts')![1];
    expect(importSpecifiers(index)).toEqual(expect.arrayContaining(['./colors', './typography', './spacing', './semantic']));
    for (const [file, source] of files) {
      for (const spec of importSpecifiers(source)) {
        expect(spec, `${file} imports ${spec}`).toMatch(/^\.\/[a-z-]+$/);
      }
      expect(source, file).not.toMatch(/\b(localStorage|sessionStorage|indexedDB|document\.cookie)\b/);
    }
  });

  it('theme modules import no storage, auth, session or credential module', () => {
    const forbidden = /(auth|session|storage|credential|token-store|supabase|cookie|secure)/i;
    const files = sources(THEME_DIR);
    // Without these the loop passes over an empty directory or a parser that sees no imports.
    expect(files.map(([f]) => f).sort()).toEqual(['components.ts', 'index.ts', 'palette.ts', 'typography.ts']);
    const index = files.find(([f]) => f === 'index.ts')![1];
    expect(importSpecifiers(index)).toEqual(
      expect.arrayContaining(['@mui/material/styles', '@brightpath/shared/tokens', './palette', './typography', './components']),
    );
    for (const [file, source] of files) {
      for (const spec of importSpecifiers(source)) {
        if (spec === '@brightpath/shared/tokens') continue;
        expect(spec, `${file} imports ${spec}`).not.toMatch(forbidden);
      }
      expect(source, file).not.toMatch(/\b(localStorage|sessionStorage|indexedDB|document\.cookie)\b/);
    }
  });
});
