/**
 * US-49.4 / BP-BLUEPRINT-0729-AC-001 and -0730-AC-001: a responsive portal
 * is not mobile-ready; with international chapters allowed, a wire for an
 * unknown country, account or currency is denied and a prior effect stays
 * reconcilable; chapter consent is no wire authority.
 */
import { evaluateReleaseClaim } from './alumni-journey-claims.helper';
import {
  evaluateWirePrerequisites,
  reconciliationOpen,
} from './alumni-wire-prerequisite.helper';

describe('US-49.4 mobile and provider claims; wire denial', () => {
  it('mobile-ready because the portal is responsive: refused', () => {
    expect(
      evaluateReleaseClaim('MOBILE_READY', [], ['RESPONSIVE_PORTAL']).supported,
    ).toBe(false);
  });

  it('international chapter allowed, unknown country/account/currency: denied', () => {
    const reasons = evaluateWirePrerequisites(
      {
        country_code: 'ZZ',
        currency: 'ABC',
        account_ref: 'x',
        authority_basis: ['chapter:intl'],
      },
      null,
    );
    expect(reasons).toEqual(
      expect.arrayContaining([
        'WIRE_SETTLEMENT_DISABLED',
        'UNKNOWN_COUNTRY',
        'UNKNOWN_CURRENCY',
        'UNKNOWN_ACCOUNT',
        'CHAPTER_OR_LOCATION_CONSENT_IS_NOT_WIRE_AUTHORITY',
      ]),
    );
    expect(reconciliationOpen('INDETERMINATE')).toBe(true);
  });
});
