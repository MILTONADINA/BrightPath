/**
 * US-49.3 / BP-BLUEPRINT-0728-AC-001: a precise-person map from country-only
 * consent is refused; minimum cohort applies; a suppressed or unavailable
 * projection creates no chapter membership and no implementation claim.
 */
import {
  assertPrecisionAllowed,
  chapterImplementationClaim,
  projectGeography,
} from './alumni-geography.helper';

describe('US-49.3 coarse, consented, cohort-protected geography', () => {
  it('country-only consent: precise map refused', () => {
    expect(() => assertPrecisionAllowed('PRECISE', 'COUNTRY')).toThrow();
    expect(() => assertPrecisionAllowed('REGION', 'COUNTRY')).toThrow();
  });

  it('a suppressed projection discloses nothing and makes no chapter claim', () => {
    const p = projectGeography('COUNTRY', null, [
      { region_code: 'KE', count: 6 },
    ]);
    expect(p).toMatchObject({ total: null, regions: [], person_markers: [] });
    expect(
      chapterImplementationClaim({
        state: 'PENDING_APPROVAL',
        approval_ref: null,
      }),
    ).toBe('NOT_ACTIVE');
  });
});
