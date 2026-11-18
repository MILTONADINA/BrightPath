import { Reflector } from '@nestjs/core';
import {
  RequestMethod,
  ServiceUnavailableException,
  type ExecutionContext,
} from '@nestjs/common';
import {
  GUARDS_METADATA,
  METHOD_METADATA,
  PATH_METADATA,
} from '@nestjs/common/constants';
import { IS_PUBLIC_KEY } from './public.decorator';
import { ReleaseAdmissionGuard } from '../common/guards/release-admission.guard';
import { RELEASE_AUTHORITY_PROBE_KEY } from '../common/decorators/release-authority-probe.decorator';
import { DomainException } from '../common/errors/domain.exception';
import { ReleaseOperationGuard } from '../subscriptions/release/release-operation.guard';
import { CATALOGUE_OPERATION_KEY } from '../subscriptions/release/release-operation.decorator';
import { EntitlementsSubscriptionController } from '../entitlements/entitlements-subscription.controller';
import { EntitlementsModule } from '../entitlements/entitlements.module';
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

/**
 * Feature 93 Test Coverage Map, task D3 (US-93.2): no allowlist, plan string
 * or feature flag lets a directly invoked prototype handler through. The
 * global ReleaseAdmissionGuard answers 503 in a production-like runtime, and
 * the handler-scoped ReleaseOperationGuard answers 404 in every runtime.
 */
describe('global guard allowlist precedence', () => {
  const reflector = new Reflector();
  const proto = EntitlementsSubscriptionController.prototype as unknown as Record<
    string,
    (...args: unknown[]) => unknown
  >;
  const handler = proto.subscribeToPlan;

  const contextFor = (request: Record<string, unknown>): ExecutionContext =>
    ({
      getHandler: () => handler,
      getClass: () => EntitlementsSubscriptionController,
      switchToHttp: () => ({ getRequest: () => request }),
    }) as unknown as ExecutionContext;

  /** Runs the guard chain, then the real handler only if every guard passed. */
  async function invoke(
    guards: Array<{ canActivate(c: ExecutionContext): unknown }>,
    request: Record<string, unknown>,
    service: { subscribeToPlan: jest.Mock },
  ) {
    const context = contextFor(request);
    for (const guard of guards) await guard.canActivate(context);
    const controller = new EntitlementsSubscriptionController(
      service as never,
    );
    return handler.call(controller, request, { planId: 'plan-1' });
  }

  /** Runs fn under an exact runtime; returns the thrown error or null. */
  async function withEnv(
    env: { NODE_ENV: string },
    fn: () => Promise<unknown>,
  ): Promise<unknown> {
    const keys = ['NODE_ENV', 'VERCEL', 'VERCEL_ENV'] as const;
    const saved = keys.map((k) => [k, process.env[k]] as const);
    delete process.env.VERCEL;
    delete process.env.VERCEL_ENV;
    process.env.NODE_ENV = env.NODE_ENV;
    try {
      await fn();
      return null;
    } catch (e) {
      return e;
    } finally {
      for (const [k, v] of saved) {
        if (v === undefined) delete process.env[k];
        else process.env[k] = v;
      }
    }
  }

  it('BP-BLUEPRINT-0488-AC-001 keeps a directly invoked prototype handler denied despite module presence', async () => {
    // The prototype module is compiled in and its route is real.
    expect(
      Reflect.getMetadata('controllers', EntitlementsModule) as unknown[],
    ).toContain(EntitlementsSubscriptionController);
    expect(typeof handler).toBe('function');
    expect(Reflect.getMetadata(PATH_METADATA, handler)).toBe('subscription');
    expect(Reflect.getMetadata(METHOD_METADATA, handler)).toBe(
      RequestMethod.POST,
    );
    expect(Reflect.getMetadata(CATALOGUE_OPERATION_KEY, handler)).toBe(
      'saas.subscription.create',
    );
    expect(Reflect.getMetadata(GUARDS_METADATA, handler)).toContain(
      ReleaseOperationGuard,
    );
    // No allowlist marker can carry it past either release guard.
    for (const key of [IS_PUBLIC_KEY, RELEASE_AUTHORITY_PROBE_KEY]) {
      expect(
        reflector.getAllAndOverride(key, [
          handler,
          EntitlementsSubscriptionController,
        ]),
      ).toBeUndefined();
    }

    // An authenticated admin with a plan string and a feature flag naming
    // the control.
    const request = {
      user: { sub: 'user-1', tenant_id: 'tenant-1', plan: 'premium' },
      headers: { 'x-feature-flag': 'saas.subscription.create' },
      body: { planId: 'plan-1' },
    };
    const service = { subscribeToPlan: jest.fn() };
    const admission = new ReleaseAdmissionGuard(reflector);
    const operation = new ReleaseOperationGuard(reflector);

    // Production-like runtime: the global guard refuses first with 503.
    const denied = await withEnv({ NODE_ENV: 'production' }, () =>
      invoke([admission, operation], request, service),
    );
    expect(denied).toBeInstanceOf(ServiceUnavailableException);
    expect((denied as ServiceUnavailableException).getResponse()).toMatchObject(
      { code: 'RELEASE_AUTHORITY_UNAVAILABLE' },
    );

    // Development/test runtime: the blanket guard steps aside, the
    // per-operation guard still refuses with the registered 404.
    const stillDenied = await withEnv({ NODE_ENV: 'test' }, () =>
      invoke([admission, operation], request, service),
    );
    expect(stillDenied).toBeInstanceOf(DomainException);
    expect((stillDenied as DomainException).code).toBe(
      'RELEASE.OPERATION.DISABLED',
    );
    expect((stillDenied as DomainException).getStatus()).toBe(404);

    // No effect occurred under either runtime.
    expect(service.subscribeToPlan).not.toHaveBeenCalled();
  });
});
