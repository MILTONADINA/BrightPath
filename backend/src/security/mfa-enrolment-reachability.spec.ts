import { Reflector } from '@nestjs/core';
import { ROLES_KEY } from '../auth/roles.decorator';
import { SKIP_ROLES_KEY } from '../auth/skip-roles.decorator';
import { ALLOW_WITHOUT_MFA_KEY } from '../auth/allow-without-mfa.decorator';
import { MFA_PROOF_MODE_KEY, MfaProofMode } from '../auth/mfa-proof.decorator';
import { SecurityMfaController } from './security-mfa.controller';
import { Security2faController } from './security-2fa.controller';
import { SecurityMfaMethodsController } from './security-mfa-methods.controller';
import { AuthController } from '../auth/auth.controller';
import { BffWebSessionController } from '../auth/bff-web-session.controller';
import { BffMfaChallengeController } from '../auth/web-ceremonies/bff-mfa-challenge.controller';
import { WebSessionMfaCeremonyController as BffMfaCeremonyController } from '../auth/web-ceremonies/mfa-ceremony.controller';

/**
 * MfaPolicyGuard is a global APP_GUARD that 403s MFA_REQUIRED on every route
 * except @Public()/@AllowWithoutMfa(). So under require_mfa, enrolment must be
 * reachable by EVERY authenticated role — otherwise the toggle bricks accounts.
 *
 * It did exactly that: POST /security/mfa/:userId/enable was @Roles(ADMIN,
 * PRINCIPAL, OWNER, TEACHER, PARENT, STUDENT) and RolesGuard matches EXACTLY
 * with no tier fallback, so a caller whose only role is nurse / librarian /
 * bursar / warden / registrar / hod / lecturer got MFA_REQUIRED on every route
 * AND "Insufficient permissions" on the one route that could fix it. The
 * role-agnostic /security/2fa/* path did not rescue them either — it carried no
 * @AllowWithoutMfa, so the global guard rejected it first. And the portal calls
 * POST /auth/permissions/check before rendering the enrolment screen, which was
 * likewise blocked.
 *
 * Object-level authz is unchanged: assertMfaSelfOrAdmin pins a non-admin caller
 * to their own userId and SameTenantUserGuard enforces tenancy.
 */
describe('MFA enrolment reachability under require_mfa', () => {
  const reflector = new Reflector();
  const proto = (c: new (...a: never[]) => unknown) =>
    c.prototype as Record<string, () => void>;

  const meta = <T>(key: string, target: object, method: string) =>
    reflector.getAllAndOverride<T>(key, [
      (target as Record<string, unknown>)[method] as () => void,
      target as never,
    ]);

  const assertReachable = (target: object, method: string, label: string) => {
    expect(typeof (target as Record<string, unknown>)[method]).toBe('function');
    // Must be exempt from the MFA block...
    expect(meta<boolean>(ALLOW_WITHOUT_MFA_KEY, target, method)).toBe(true);
    // ...and must not be narrowed to a role subset, or the roles outside that
    // subset are locked out of becoming compliant.
    const roles = meta<string[]>(ROLES_KEY, target, method);
    const skips = meta<boolean>(SKIP_ROLES_KEY, target, method);
    expect(skips === true || roles === undefined).toBe(true);
    expect(label).toBeTruthy();
  };

  it('allows only first enrollment, while verification stays fully exempt', () => {
    const p = proto(SecurityMfaController);
    expect(meta<MfaProofMode>(MFA_PROOF_MODE_KEY, p, 'enableMfa')).toBe(
      'first-enrollment',
    );
    assertReachable(p, 'verifyMfa', 'verifyMfa');
  });

  it('the role-agnostic /security/2fa bootstrap path stays reachable', () => {
    const p = proto(Security2faController);
    expect(meta<boolean>(ALLOW_WITHOUT_MFA_KEY, p, 'status')).toBe(true);
    expect(meta<boolean>(ALLOW_WITHOUT_MFA_KEY, p, 'verify')).toBe(true);
    expect(meta<MfaProofMode>(MFA_PROOF_MODE_KEY, p, 'enable')).toBe(
      'first-enrollment',
    );
  });

  it('requires current proof for recovery-code regeneration and disable', () => {
    const twoFactor = proto(Security2faController);
    const perUser = proto(SecurityMfaController);
    expect(
      meta<MfaProofMode>(
        MFA_PROOF_MODE_KEY,
        twoFactor,
        'regenerateBackupCodes',
      ),
    ).toBe('required');
    expect(meta<MfaProofMode>(MFA_PROOF_MODE_KEY, twoFactor, 'disable')).toBe(
      'required',
    );
    expect(
      meta<MfaProofMode>(MFA_PROOF_MODE_KEY, perUser, 'regenerateBackupCodes'),
    ).toBe('required');
    expect(meta<MfaProofMode>(MFA_PROOF_MODE_KEY, perUser, 'disableMfa')).toBe(
      'required',
    );
    expect(
      meta<MfaProofMode>(
        MFA_PROOF_MODE_KEY,
        proto(SecurityMfaMethodsController),
        'removeMethod',
      ),
    ).toBe('required');
  });

  it('permissions/check is MFA-exempt so the enrol button is not dead', () => {
    const p = proto(AuthController);
    const name = Object.getOwnPropertyNames(p).find((n) =>
      /permission/i.test(n),
    );
    expect(name).toBeDefined();
    expect(meta<boolean>(ALLOW_WITHOUT_MFA_KEY, p, name as string)).toBe(true);
  });

  it('disable stays MFA-gated (it is not part of becoming compliant)', () => {
    const p = proto(SecurityMfaController);
    const name = Object.getOwnPropertyNames(p).find((n) => /disable/i.test(n));
    if (!name) throw new Error('disableMfa handler not found');
    expect(meta<boolean>(ALLOW_WITHOUT_MFA_KEY, p, name)).not.toBe(true);
  });

  /**
   * The mirror-image invariant. An audit pass flagged the ADMIN-only
   * `GET /security/mfa/:userId/status` as "missing @AllowWithoutMfa", reasoning
   * that a status endpoint should be reachable pre-enrolment. It should not:
   * that route takes an ARBITRARY :userId and exists to inspect OTHER users, so
   * exempting it widens the set of routes reachable without MFA for no benefit.
   * The pre-enrolment need is already met by GET /security/2fa/status, which is
   * @SkipRoles + @AllowWithoutMfa and covered above.
   *
   * Locked in both directions: the self-service route must stay exempt (or
   * enrolment is unreachable), and the admin route must stay gated (or the
   * bypass surface grows).
   */
  it('the ADMIN :userId status route is NOT MFA-exempt (self-service covers enrolment)', () => {
    const p = proto(SecurityMfaController);
    const name = Object.getOwnPropertyNames(p).find(
      (n) => n.toLowerCase() === 'getmfastatus',
    );
    expect(name).toBeDefined();
    expect(meta<boolean>(ALLOW_WITHOUT_MFA_KEY, p, name as string)).not.toBe(
      true,
    );
  });

  it('the self-service 2fa status route IS MFA-exempt', () => {
    const p = proto(Security2faController);
    expect(meta<boolean>(ALLOW_WITHOUT_MFA_KEY, p, 'status')).toBe(true);
  });

  /**
   * INV-SEC-075. The portal keeps the BFF CSRF proof only in memory, so after
   * the MFA_REQUIRED redirect reloads the page it must read the proof again
   * from GET /auth/web-session/status. That route was MFA-gated: the reload
   * got 403, the proof stayed empty, and the enrol and challenge ceremonies
   * (themselves MFA-exempt, but CSRF-bound) failed locally with "Your session
   * has ended". Every route of the browser's two-step sign-in must be exempt.
   */
  it.each([
    [BffWebSessionController, 'status'],
    [BffMfaCeremonyController, 'enroll'],
    [BffMfaCeremonyController, 'verify'],
    [BffMfaChallengeController, 'factors'],
    [BffMfaChallengeController, 'challenge'],
  ])('BFF two-step sign-in route %p.%s is MFA-exempt', (controller, method) => {
    const handler = proto(controller as never)[method];
    expect(handler).toBeDefined();
    // Handler first, then the class: the same order MfaPolicyGuard reads.
    expect(
      reflector.getAllAndOverride<boolean>(ALLOW_WITHOUT_MFA_KEY, [
        handler,
        controller,
      ]),
    ).toBe(true);
  });
});
