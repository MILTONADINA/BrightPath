/**
 * OWNER-IDENTITY-001 Option A + OWNER-GRANT-001 Option A. A principal whose
 * only authority is a current platform-operator or school-administrator ROLE
 * GRANT (no legacy user_roles label) is still in the mandatory-TOTP population.
 */
import { decideMfaPolicy } from './mfa-policy.guard';

const base = {
  subjectId: '2b000000-0000-4000-8000-00000000002b',
  principalTenantId: '0a000000-0000-4000-8000-00000000000a',
  roleRows: [] as never[],
};
const mfa = (over: Record<string, unknown>) => ({
  requireMfa: false,
  factor: null,
  sessionProven: false,
  ...over,
});

describe('BP-IDENTITY-MFA-001 role-grant administrators must use TOTP', () => {
  it('a school-administrator grant without an elevated session is refused', () => {
    expect(
      decideMfaPolicy(
        { ...base, mfa: mfa({ grantRequiresMfa: true }) } as never,
        undefined,
        undefined,
      ),
    ).toBe('deny');
  });

  it('the same grant with a verified factor and an AAL2 session is allowed', () => {
    const snapshot = {
      ...base,
      mfa: mfa({
        grantRequiresMfa: true,
        sessionProven: true,
        factor: { verifiedAtMs: 1 },
      }),
    };
    expect(decideMfaPolicy(snapshot as never, undefined, undefined)).toBe(
      'allow',
    );
  });

  it('a principal with no admin grant and no tenant MFA rule is unaffected', () => {
    expect(
      decideMfaPolicy(
        { ...base, mfa: mfa({ grantRequiresMfa: false }) } as never,
        undefined,
        undefined,
      ),
    ).toBe('allow');
  });
});
