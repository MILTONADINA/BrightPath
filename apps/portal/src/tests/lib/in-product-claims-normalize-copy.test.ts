import { describe, it, expect } from 'vitest';
import { normalizeCopy } from '@/lib/in-product-claims/claim-matcher';

// Gate [15b]: the invisible-character class is written with \u escapes rather
// than the raw characters (no-irregular-whitespace). This pins that every one
// of those characters is still stripped, so the rewrite cannot narrow it.
describe('normalizeCopy invisible characters', () => {
  it.each([
    ['soft hyphen', '\u00ad'],
    ['zero-width space', '\u200b'],
    ['zero-width non-joiner', '\u200c'],
    ['zero-width joiner', '\u200d'],
    ['word joiner', '\u2060'],
    ['byte-order mark', '\ufeff'],
  ])('strips a %s hidden inside a claim term', (_name, hidden) => {
    expect(normalizeCopy(`Ken${hidden}ya`)).toBe('Kenya');
  });

  it('keeps visible text and ordinary spaces', () => {
    expect(normalizeCopy('South Africa')).toBe('South Africa');
  });
});
