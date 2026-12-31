/** No request path of this feature is written by hand (feature 96 FR-013, FR-014). */
import { describe, expect, it } from 'vitest';
import { API_OPERATIONS } from '@brightpath/shared/api';
import { ENROLMENT_PATHS } from '@/lib/api/enrolment-memberships/operations';

const sources = import.meta.glob<string>(
  ['../../lib/api/enrolment-memberships/*.ts', '../../pages/academic/enrolment-memberships/*.{ts,tsx}'],
  { eager: true, query: '?raw', import: 'default' },
);

const PATH_LITERAL = /['"`]\/(?!\^)[a-z][^'"`\n]*['"`]/g;

describe('BP-ENROLMENT-CREATE-001 FR-013 FR-014 published operations only', () => {
  it('BP-ENROLMENT-CREATE-001 FR-013 FR-014 sends each request on its published method and path', () => {
    const published = Object.values(API_OPERATIONS).map((op) => `${op.method} ${op.path}`);
    expect(published).toEqual(
      expect.arrayContaining([
        `POST /api/v1${ENROLMENT_PATHS.authorizePrerequisite}`,
        `POST /api/v1${ENROLMENT_PATHS.createMembership}`,
        `GET /api/v1${ENROLMENT_PATHS.listLearners}`,
        `GET /api/v1${ENROLMENT_PATHS.listClasses}`,
      ]),
    );
  });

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
