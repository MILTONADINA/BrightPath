import 'reflect-metadata';
import { readFileSync } from 'fs';
import * as path from 'path';
import { RequestMethod } from '@nestjs/common';
import { METHOD_METADATA, PATH_METADATA } from '@nestjs/common/constants';
import { ErrorCode } from '../common/errors/error-codes';
import { DomainException } from '../common/errors/domain.exception';
import { ROLES_KEY, UserRole } from '../auth/roles.decorator';
import { OnboardingInvitationsController } from '../onboarding/onboarding-invitations.controller';
import { InvitationsController } from '../onboarding/invitations.controller';
import { UsersAdminController } from '../users/users-admin.controller';
import { GuardiansController } from '../guardians/guardians.controller';
import { OPERATION_DISABLED_MESSAGE } from './identity-requirement-gate';

/**
 * FR-005 / O-21-2 / DC-3 D5 inventory test. Every legacy route O-21-2 names
 * (contact lookup, role-string account create and the plaintext-token
 * invitation routes) must answer the registered disabled-operation refusal
 * (404 RELEASE.OPERATION.DISABLED) and must never reach its service, Prisma
 * or any other injected dependency. The test fails if any of them becomes
 * reachable again.
 */

type Ctor = new (...args: never[]) => object;

interface LegacyRoute {
  controller: Ctor;
  handler: string;
  method: RequestMethod;
  path: string;
  roles: UserRole[] | null;
  source: string;
}

const LEGACY_ROUTES: LegacyRoute[] = [
  {
    controller: OnboardingInvitationsController as unknown as Ctor,
    handler: 'createInvitation',
    method: RequestMethod.POST,
    path: 'invitations',
    roles: [UserRole.OWNER, UserRole.PLATFORM_ADMIN],
    source: '../onboarding/onboarding-invitations.controller.ts',
  },
  {
    controller: OnboardingInvitationsController as unknown as Ctor,
    handler: 'getInvitationByToken',
    method: RequestMethod.GET,
    path: 'invitation/:token',
    roles: null,
    source: '../onboarding/onboarding-invitations.controller.ts',
  },
  {
    controller: OnboardingInvitationsController as unknown as Ctor,
    handler: 'acceptInvitation',
    method: RequestMethod.POST,
    path: 'invitation/accept',
    roles: null,
    source: '../onboarding/onboarding-invitations.controller.ts',
  },
  {
    controller: InvitationsController as unknown as Ctor,
    handler: 'resend',
    method: RequestMethod.POST,
    path: ':id/resend',
    roles: [UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.OWNER],
    source: '../onboarding/invitations.controller.ts',
  },
  {
    controller: InvitationsController as unknown as Ctor,
    handler: 'cancel',
    method: RequestMethod.POST,
    path: ':id/cancel',
    roles: [UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.OWNER],
    source: '../onboarding/invitations.controller.ts',
  },
  {
    controller: UsersAdminController as unknown as Ctor,
    handler: 'create',
    method: RequestMethod.POST,
    path: '/',
    roles: [UserRole.ADMIN],
    source: '../users/users-admin.controller.ts',
  },
  {
    controller: GuardiansController as unknown as Ctor,
    handler: 'findByPhone',
    method: RequestMethod.GET,
    path: 'phone/:phone',
    roles: [UserRole.ADMIN, UserRole.PRINCIPAL],
    source: '../guardians/guardians.controller.ts',
  },
];

/** A dependency stand-in that records any property read or call at any depth. */
function trap(touched: string[], trail = 'dep'): unknown {
  const fn = function () {
    /* placeholder target so the proxy is callable */
  };
  return new Proxy(fn, {
    get(_target, prop) {
      if (prop === 'then') return undefined; // not a thenable
      if (typeof prop === 'symbol') return undefined;
      touched.push(`${trail}.${prop}`);
      return trap(touched, `${trail}.${prop}`);
    },
    apply() {
      touched.push(`${trail}()`);
      return trap(touched, `${trail}()`);
    },
  });
}

function build(route: LegacyRoute, touched: string[]) {
  const deps = Array.from({ length: route.controller.length }, () =>
    trap(touched),
  );
  return Reflect.construct(route.controller, deps) as Record<
    string,
    (...args: unknown[]) => unknown
  >;
}

/** Arguments a hostile or well-formed caller could send. */
const CALLER_ARGS: unknown[][] = [
  [],
  [
    { user: { tenant_id: 't-1', sub: 'u-1', userId: 'u-1' } },
    { email: 'x@example.org', role: 'admin' },
  ],
  ['a'.repeat(64), { token: 'a'.repeat(64) }],
  ['11111111-1111-4111-8111-111111111111', { user: { tenant_id: 't-1' } }],
];

describe('FR-005 / O-21-2 legacy route inventory (D5)', () => {
  it.each(LEGACY_ROUTES.map((r) => [`${r.handler} ${r.path}`, r]))(
    '%s keeps its route and roles',
    (_name, route) => {
      const fn = (route.controller.prototype as Record<string, unknown>)[
        route.handler
      ] as object;
      expect(Reflect.getMetadata(PATH_METADATA, fn)).toBe(route.path);
      expect(Reflect.getMetadata(METHOD_METADATA, fn)).toBe(route.method);
      const roles = Reflect.getMetadata(ROLES_KEY, fn) ?? null;
      expect(roles).toEqual(route.roles);
    },
  );

  it.each(LEGACY_ROUTES.map((r) => [`${r.handler} ${r.path}`, r]))(
    '%s answers 404 RELEASE.OPERATION.DISABLED and reaches no dependency',
    async (_name, route) => {
      const responses = new Set<string>();
      for (const args of CALLER_ARGS) {
        const touched: string[] = [];
        const controller = build(route, touched);
        let caught: unknown = null;
        try {
          await controller[route.handler](...args);
        } catch (error) {
          caught = error;
        }
        expect(caught).toBeInstanceOf(DomainException);
        const e = caught as DomainException;
        expect(e.code).toBe(ErrorCode.RELEASE_OPERATION_DISABLED);
        expect(e.getStatus()).toBe(404);
        responses.add(JSON.stringify(e.getResponse()));
        expect({ handler: route.handler, touched }).toEqual({
          handler: route.handler,
          touched: [],
        });
      }
      expect(responses.size).toBe(1);
      expect([...responses][0]).toContain(OPERATION_DISABLED_MESSAGE);
    },
  );

  it.each(LEGACY_ROUTES.map((r) => [`${r.handler} ${r.path}`, r]))(
    '%s handler body never names an injected dependency',
    (_name, route) => {
      const fn = (route.controller.prototype as Record<string, unknown>)[
        route.handler
      ] as (...args: unknown[]) => unknown;
      const body = fn.toString();
      expect(body).not.toMatch(/\bthis\./);
      // CommonJS output calls it as (0, gate_1.operationDisabled)().
      expect(body).toMatch(/operationDisabled\)?\(\)/);
    },
  );

  it('the legacy controllers carry the O-21-2 marker next to each denial', () => {
    const onboarding = readFileSync(
      path.resolve(
        __dirname,
        '../onboarding/onboarding-invitations.controller.ts',
      ),
      'utf8',
    );
    const invitations = readFileSync(
      path.resolve(__dirname, '../onboarding/invitations.controller.ts'),
      'utf8',
    );
    const usersAdmin = readFileSync(
      path.resolve(__dirname, '../users/users-admin.controller.ts'),
      'utf8',
    );
    const guardians = readFileSync(
      path.resolve(__dirname, '../guardians/guardians.controller.ts'),
      'utf8',
    );
    expect(new Set(LEGACY_ROUTES.map((r) => r.source)).size).toBe(4);
    for (const text of [onboarding, invitations, usersAdmin, guardians]) {
      expect(text).toContain('O-21-2');
    }
  });

  it('no source path in the legacy invitation controllers writes user_invitations_v2', () => {
    for (const text of [
      readFileSync(
        path.resolve(
          __dirname,
          '../onboarding/onboarding-invitations.controller.ts',
        ),
        'utf8',
      ),
      readFileSync(
        path.resolve(__dirname, '../onboarding/invitations.controller.ts'),
        'utf8',
      ),
    ]) {
      expect(text).not.toMatch(
        /\.(createInvitation|acceptInvitation|getInvitationByToken|resend|cancelInvitation)\(/,
      );
    }
  });

  it('behaviour: each directly constructed legacy controller refuses its O-21-2 handler and touches no dependency', async () => {
    const touched: string[] = [];
    const disabled = async (run: () => unknown) => {
      let caught: unknown = null;
      try {
        await run();
      } catch (error) {
        caught = error;
      }
      expect(caught).toBeInstanceOf(DomainException);
      expect((caught as DomainException).code).toBe(
        ErrorCode.RELEASE_OPERATION_DISABLED,
      );
    };
    const onboarding = new OnboardingInvitationsController();
    const invitations = new InvitationsController(trap(touched) as never);
    const usersAdmin = new UsersAdminController(
      trap(touched) as never,
      trap(touched) as never,
    );
    const guardians = new GuardiansController(trap(touched) as never);
    await disabled(() => onboarding.createInvitation());
    await disabled(() => onboarding.getInvitationByToken('a'.repeat(64)));
    await disabled(() => onboarding.acceptInvitation());
    await disabled(() =>
      invitations.resend('11111111-1111-4111-8111-111111111111'),
    );
    await disabled(() =>
      invitations.cancel('11111111-1111-4111-8111-111111111111'),
    );
    await disabled(() => usersAdmin.create());
    await disabled(() =>
      guardians.findByPhone('+254700000000', {
        user: { tenant_id: 't-1' },
      } as never),
    );
    expect(touched).toEqual([]);
  });
});
