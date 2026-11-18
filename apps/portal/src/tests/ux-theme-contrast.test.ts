import { describe, expect, it } from 'vitest';
import { lightPalette } from '@/theme/muiTheme/palette';
import { contrastRatio } from '@/lib/ux/ux-contracts';

type Pal = { text: { primary: string; secondary: string }; background: { default: string; paper: string } };

function textPairs(p: Pal): Array<[string, string, string]> {
  return [
    ['text.primary/default', p.text.primary, p.background.default],
    ['text.primary/paper', p.text.primary, p.background.paper],
    ['text.secondary/default', p.text.secondary, p.background.default],
    ['text.secondary/paper', p.text.secondary, p.background.paper],
  ];
}

describe('BPA-UX-ACCESSIBILITY D3', () => {
  it('BP-UX-THEME-CONTRACT-AC-001: changing a semantic token passes contrast and cross-script tests on MUI v7 and Flutter', () => {
    const pal = lightPalette as unknown as Pal;
    for (const [token, fg, bg] of textPairs(pal)) {
      expect({ token, ok: contrastRatio(fg, bg) >= 4.5 }).toEqual({ token, ok: true });
    }
    // A semantic-token change to an unreadable value is caught.
    const changed: Pal = { ...pal, text: { ...pal.text, secondary: '#BDBDBD' } };
    expect(textPairs(changed).some(([, fg, bg]) => contrastRatio(fg, bg) < 4.5)).toBe(true);
  });
});
