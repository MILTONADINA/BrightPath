/** No request path of this feature is written by hand (feature 96 FR-013, FR-014). */
import { describe, expect, it } from 'vitest';

const sources = import.meta.glob<string>(
  ['../../lib/api/enrolment-memberships/*.ts', '../../pages/academic/enrolment-memberships/*.{ts,tsx}'],
  { eager: true, query: '?raw', import: 'default' },
);

const PATH_LITERAL = /['"`]\/(?!\^)[a-z][^'"`\n]*['"`]/g;

describe('BP-ENROLMENT-CREATE-001 FR-013 FR-014 published operations only', () => {
  it('BP-ENROLMENT-CREATE-001 FR-013 writes no path string by hand and no provider client in the screen sources', () => {
    const files = Object.entries(sources);
    expect(files.length).toBeGreaterThan(5);
    const offending = files.flatMap(([file, text]) => [
      ...(text.match(PATH_LITERAL) ?? []).map((literal) => `${file}: ${literal}`),
      ...(/supabase/i.test(text) ? [`${file}: supabase`] : []),
    ]);
    expect(offending).toEqual([]);
  });
});
