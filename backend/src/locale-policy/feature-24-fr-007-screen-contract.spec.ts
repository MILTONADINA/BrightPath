import { ErrorCode } from '../common/errors/error-codes';
import { RELEASE_OPERATION_DISABLED_BODY } from './locale-policy-admission.guard';
import { toJurisdictionDto } from '../settings/locale-policy.helper';

/**
 * Feature 24 FR-007 (BP-GLOBAL-AC-008, BP-GLOBAL-AC-009). The screens are
 * portal-owned and their states, keyboard operation and names are proved by
 * LocalePolicy.FR-007*.test.tsx; this backend half proves the locale-neutral
 * contract behind them: the disabled state is one registered code with plain
 * wording, and an unconfigured jurisdiction is stated as such rather than
 * defaulted to any country.
 */
describe('feature 24 FR-007 locale-policy screen contract (portal screens proved in the portal lane)', () => {
  it('feature 24 BP-GLOBAL-AC-008 FR-007 the screens are portal-owned and proved in apps/portal/src/pages/settings/locale-policy/LocalePolicy.FR-007.every-screen.test.tsx; the backend contract behind them: the disabled state is a registered code and an unconfigured jurisdiction is never defaulted to a country', () => {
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
