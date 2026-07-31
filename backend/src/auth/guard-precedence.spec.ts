import { Reflector } from '@nestjs/core';
import { ALLOW_WITHOUT_MFA_KEY } from './allow-without-mfa.decorator';
import { ALLOW_PASSWORD_CHANGE_KEY } from './allow-password-change.decorator';
import { MFA_PROOF_MODE_KEY, MfaProofMode } from './mfa-proof.decorator';
import { UsersController } from '../users/users.controller';
import { SecurityController } from '../security/security.controller';
import { SecurityMfaController } from '../security/security-mfa.controller';

/**
 * MustChangePasswordGuard and MfaPolicyGuard are BOTH global APP_GUARDs with
 * independent allowlists. A user who is simultaneously flagged for a forced
 * password change AND in a require_mfa tenant with no enrolled factor hits both
 * blocks at once, so the two allowlists must compose into an escape route.
 *
 * They did not: the MFA enrolment routes carried @AllowWithoutMfa but not
 * @AllowPasswordChange, and the password-clear route carried
 * @AllowPasswordChange but not @AllowWithoutMfa — so each guard blocked the
 * exact route needed to satisfy the other and the account was bricked.
 *
 * The resolution is an ORDER: password rotation first (the temp credential must
 * die before anything else), then MFA enrolment. These tests pin that order.
 */
describe('global guard allowlist precedence', () => {
  const reflector = new Reflector();

  const has = (key: string, target: object, method: string) =>
    reflector.getAllAndOverride<boolean>(key, [
      (target as Record<string, { prototype?: unknown }>)[
        method
      ] as unknown as () => void,
      target as never,
    ]) === true;

  const proto = (c: new (...a: never[]) => unknown) =>
    c.prototype as Record<string, () => void>;

  // Step 1 of the escape route: a user under BOTH blocks must be able to see
  // their state, clear the password flag, and sign out.
  // NO silent skip on a renamed method: asserting the handler exists is part of
  // the contract. An early `return` here made this suite pass with the fix
  // removed — a test that cannot fail is worse than no test.
  it.each([['getPasswordStatus'], ['markPasswordChanged'], ['getMyProfile']])(
    'UsersController.%s is exempt from BOTH guards',
    (method) => {
      const p = proto(UsersController);
      expect(typeof p[method]).toBe('function');
      expect(has(ALLOW_PASSWORD_CHANGE_KEY, p, method)).toBe(true);
      expect(has(ALLOW_WITHOUT_MFA_KEY, p, method)).toBe(true);
    },
  );

  it('self-service sign-out is exempt from BOTH guards', () => {
    const p = proto(SecurityController);
    const method = Object.getOwnPropertyNames(p).find((m) =>
      m.toLowerCase().includes('terminateall'),
    );
    expect(method).toBeDefined();
    expect(has(ALLOW_PASSWORD_CHANGE_KEY, p, method as string)).toBe(true);
    expect(has(ALLOW_WITHOUT_MFA_KEY, p, method as string)).toBe(true);
  });

  // Step 2: first MFA enrolment is conditionally reachable and verification is
  // MFA-exempt, but both remain behind the password guard. Rotating the temp
  // credential comes first; after that, the flag is clear.
  it('MFA bootstrap stays reachable but still behind the password guard', () => {
    const p = proto(SecurityMfaController);
    // enable/verify ONLY. The admin `mfa/:userId/status` route takes an
    // arbitrary userId and is ADMIN/PRINCIPAL/OWNER-only — inspecting another
    // user's status is not part of becoming compliant, and every exemption
    // widens the surface that bypasses the MFA gate. Self-service status lives
    // on /security/2fa/status.
    expect(
      reflector.getAllAndOverride<MfaProofMode>(MFA_PROOF_MODE_KEY, [
        p.enableMfa,
        p as never,
      ]),
    ).toBe('first-enrollment');
    expect(has(ALLOW_WITHOUT_MFA_KEY, p, 'verifyMfa')).toBe(true);
    expect(has(ALLOW_PASSWORD_CHANGE_KEY, p, 'enableMfa')).toBe(false);
    expect(has(ALLOW_PASSWORD_CHANGE_KEY, p, 'verifyMfa')).toBe(false);
  });
});
