/**
 * FR-018 (BP-UX-THEME-CONTRACT-001) — semantic theme tokens stay readable in
 * light and dark. Every solid text or status pair in the MUI v7 palette must meet
 * WCAG 2.1 AA 4.5:1 through the existing contrast validator. Changing a token to
 * a value that fails this suite must fail the suite; a mockup hex never overrides it.
 */
import { describe, it, expect } from 'vitest';
import { lightPalette, darkPalette } from '@/theme/muiTheme/palette';
import { validateContrast } from '@/lib/accessibility/contrast-validator';

const STATUS_ROLES = ['primary', 'secondary', 'error', 'warning', 'info', 'success'] as const;

// Reads a solid hex token by path. Alpha-composited tokens are not solid and
// are excluded from this proof (WCAG exempts disabled text).
function solid(palette: object, path: readonly string[]): string {
  let node: unknown = palette;
  for (const key of path) {
    node = (node as Record<string, unknown> | undefined)?.[key];
  }
  if (typeof node !== 'string' || !node.startsWith('#')) {
    throw new Error(`${path.join('.')} is not a solid hex token`);
  }
  return node;
}

function pairsFor(palette: object) {
  const pairs: Array<{ name: string; fg: string; bg: string }> = [
    {
      name: 'text.primary on background.default',
      fg: solid(palette, ['text', 'primary']),
      bg: solid(palette, ['background', 'default']),
    },
    {
      name: 'text.primary on background.paper',
      fg: solid(palette, ['text', 'primary']),
      bg: solid(palette, ['background', 'paper']),
    },
    {
      name: 'text.secondary on background.default',
      fg: solid(palette, ['text', 'secondary']),
      bg: solid(palette, ['background', 'default']),
    },
    {
      name: 'text.secondary on background.paper',
      fg: solid(palette, ['text', 'secondary']),
      bg: solid(palette, ['background', 'paper']),
    },
  ];
  for (const role of STATUS_ROLES) {
    pairs.push({
      name: `${role}.main as text on background.default`,
      fg: solid(palette, [role, 'main']),
      bg: solid(palette, ['background', 'default']),
    });
    pairs.push({
      name: `${role}.contrastText on ${role}.main`,
      fg: solid(palette, [role, 'contrastText']),
      bg: solid(palette, [role, 'main']),
    });
  }
  return pairs;
}

const MODES: Array<[string, object]> = [
  ['light', lightPalette as object],
  ['dark', darkPalette as object],
];

describe('FR-018 BP-UX-THEME-CONTRACT-001 semantic palette tokens meet contrast', () => {
  for (const [mode, palette] of MODES) {
    describe(`${mode} mode`, () => {
      for (const pair of pairsFor(palette)) {
        it(`FR-018 ${mode}: ${pair.name} passes 4.5:1`, () => {
          const result = validateContrast(pair.fg, pair.bg, 'normal');
          expect(
            result.ratio,
            `${pair.name}: ${pair.fg} on ${pair.bg} = ${result.ratio.toFixed(2)}:1`
          ).toBeGreaterThanOrEqual(4.5);
          expect(result.passes).toBe(true);
        });
      }
    });
  }
});
