import { ErrorCode } from '../common/errors/error-codes';
import { RELEASE_OPERATION_DISABLED_BODY } from './locale-policy-admission.guard';
import { toJurisdictionDto } from '../settings/locale-policy.helper';

/**
 * Feature 24 FR-007 (BP-GLOBAL-AC-008, BP-GLOBAL-AC-009). The screens are
 * portal-owned, so this backend lane can prove only the locale-neutral
 * contract behind them: the disabled state is one registered code with plain
 * wording, and an unconfigured jurisdiction is stated as such rather than
 * defaulted to any country.
 */
describe('feature 24 FR-007 locale-policy screen contract (unproven row, see the test title)', () => {
  it('feature 24 BP-GLOBAL-AC-008 FR-007 NOT_PROVEN (WCAG 2.2 AA, loading/empty/error/offline/denied states, keyboard operation, screen-reader names and MUI v7 are properties of portal screens; no screen of this feature is tested in this backend lane): the disabled state is a registered code and an unconfigured jurisdiction is never defaulted to a country', () => {
    expect(RELEASE_OPERATION_DISABLED_BODY.code).toBe(
      ErrorCode.RELEASE_OPERATION_DISABLED,
    );
    expect(RELEASE_OPERATION_DISABLED_BODY.message).toBe(
      'This operation is not available.',
    );
    expect(toJurisdictionDto(null)).toMatchObject({
      status: 'not_configured',
      country_code: null,
    });
  });
});
