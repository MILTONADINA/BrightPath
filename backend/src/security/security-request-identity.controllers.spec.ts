import 'reflect-metadata';
import {
  ForbiddenException,
  RequestMethod,
  UnauthorizedException,
} from '@nestjs/common';
import {
  METHOD_METADATA,
  PATH_METADATA,
  ROUTE_ARGS_METADATA,
} from '@nestjs/common/constants';
import { Security2faController } from './security-2fa.controller';
import { SecurityApiKeysController } from './security-api-keys.controller';
import { SecurityController } from './security.controller';
import { SecurityEventsController } from './security-events.controller';
import { SecurityIncidentsController } from './security-incidents.controller';
import { SecurityLoginAttemptsController } from './security-login-attempts.controller';
import { SecurityMfaMethodsController } from './security-mfa-methods.controller';
import { SecurityOnpremController } from './security-onprem.controller';
import { SecurityPreferencesController } from './security-preferences.controller';
import { SecurityVisitorsController } from './security-visitors.controller';
import { SecurityWriteController } from './security-write.controller';
import { PrincipalSessionRevokeController } from './principal-session-revoke.controller';

/**
 * Fail-closed request identity: every handler below must refuse a request that
 * carries no tenant (403) or no actor (401) BEFORE touching its service.
 * Backend Prisma runs as service_role, so a '' tenant/actor must never reach it.
 */
type Ctor = new (...args: never[]) => object;
type Need = 'tenant' | 'actor' | 'both';
type ArgMeta = {
  index: number;
  data?: unknown;
  factory?: (data: unknown, ctx: unknown) => unknown;
};

const CASES: Array<[Ctor, Array<[string, Need]>]> = [
  [
    Security2faController,
    [
      ['disable', 'actor'],
      ['enable', 'actor'],
      ['regenerateBackupCodes', 'actor'],
      ['status', 'actor'],
      ['verify', 'actor'],
    ],
  ],
  [
    SecurityApiKeysController,
    [
      ['list', 'actor'],
      ['revoke', 'actor'],
    ],
  ],
  [
    SecurityController,
    [
      ['getMySessionDetails', 'both'],
      ['getUserSessions', 'tenant'],
      ['terminateAllMySessions', 'actor'],
      ['terminateMyOtherSessions', 'actor'],
      ['terminateOthers', 'tenant'],
      ['terminateSession', 'actor'],
    ],
  ],
  [
    SecurityEventsController,
    [
      ['getAuditLogs', 'tenant'],
      ['getSecurityEvents', 'tenant'],
      ['logEvent', 'both'],
    ],
  ],
  [SecurityIncidentsController, [['update', 'actor']]],
  [
    SecurityLoginAttemptsController,
    [
      ['failedCount', 'actor'],
      ['listForUser', 'actor'],
    ],
  ],
  [
    SecurityMfaMethodsController,
    [
      ['removeMethod', 'actor'],
      ['verifyMethod', 'actor'],
    ],
  ],
  [
    SecurityOnpremController,
    [
      ['getCurrentSession', 'actor'],
      ['getGatePasses', 'actor'],
      ['getIncidents', 'actor'],
      ['getSessionDetails', 'tenant'],
      ['getSessionSettings', 'actor'],
      ['getSettings', 'actor'],
      ['getStats', 'actor'],
    ],
  ],
  [
    SecurityPreferencesController,
    [
      ['getPreferences', 'actor'],
      ['updatePreferences', 'actor'],
    ],
  ],
  [
    SecurityVisitorsController,
    [
      ['checkIn', 'actor'],
      ['checkOut', 'actor'],
      ['getCurrentVisitors', 'actor'],
      ['getVisitors', 'actor'],
    ],
  ],
  [
    SecurityWriteController,
    [
      ['clearLoginAttempts', 'actor'],
      ['deleteSessions', 'actor'],
      ['logSensitiveAction', 'actor'],
      ['processGatePass', 'actor'],
      ['removeTrustedDevice', 'actor'],
      ['resolveAuditEvent', 'actor'],
      ['signOutAll', 'actor'],
      ['touchSession', 'actor'],
      ['updateSettings', 'actor'],
    ],
  ],
  // #684 moved revoke-all to its own grant-guarded controller; the request
  // identity rule (fail closed without a principal) still applies to it.
  [PrincipalSessionRevokeController, [['revokeAll', 'actor']]],
];

const serviceCalls: string[] = [];
/** Every property of the stub is a function that records and fails when called. */
const failingService = (): object =>
  new Proxy(
    {},
    {
      get: (_target, prop) => {
        if (prop === 'then') return undefined;
        return () => {
          serviceCalls.push(String(prop));
          throw new Error(`service called: ${String(prop)}`);
        };
      },
    },
  );

const scope = {
  headers: {},
  organizationScope: { tenantWide: true, organizationIds: [] },
  authorizedRoleRows: [{ role: 'admin', organization_id: null }],
  authorizedRoles: ['admin'],
  userRoles: ['admin'],
};
const withoutTenant = { ...scope, user: { sub: 'actor-1' } };
const withoutActor = { ...scope, user: { tenant_id: 'tenant-1' } };

/** Place the request ONLY in the slot its @Req()/@Request() decorator occupies. */
function argsFor(ctor: Ctor, handler: string, req: object): unknown[] {
  const meta: Record<string, ArgMeta> =
    Reflect.getMetadata(ROUTE_ARGS_METADATA, ctor, handler) ?? {};
  const args: unknown[] = [];
  for (const [key, m] of Object.entries(meta)) {
    if (key.includes('customRouteArgs')) {
      // @CurrentUser() and friends: run the decorator factory against req.
      args[m.index] = m.factory?.(m.data, {
        switchToHttp: () => ({ getRequest: () => req }),
      });
    } else if (key.startsWith('0:')) {
      args[m.index] = req; // @Req() / @Request()
    } else {
      args[m.index] = key.startsWith('5:') ? 'actor-1' : {};
    }
  }
  return args;
}

function routeHandlers(ctor: Ctor): string[] {
  return Object.getOwnPropertyNames(ctor.prototype).filter((name) => {
    const fn: unknown = Reflect.get(ctor.prototype, name);
    return (
      name !== 'constructor' &&
      typeof fn === 'function' &&
      Reflect.getMetadata(METHOD_METADATA, fn) !== undefined
    );
  });
}

function invoke(ctor: Ctor, handler: string, req: object): Promise<unknown> {
  const arity: number =
    Reflect.getMetadata('design:paramtypes', ctor)?.length ?? 0;
  const instance = new ctor(
    ...(Array.from({ length: arity }, failingService) as never[]),
  );
  const fn = Reflect.get(instance, handler) as (...a: unknown[]) => unknown;
  return Promise.resolve().then(() =>
    fn.apply(instance, argsFor(ctor, handler, req)),
  );
}

function label(ctor: Ctor, handler: string): string {
  const fn: unknown = Reflect.get(ctor.prototype, handler);
  const verb =
    RequestMethod[Reflect.getMetadata(METHOD_METADATA, fn as object)];
  const path = Reflect.getMetadata(PATH_METADATA, fn as object);
  return `${ctor.name}.${handler} (${verb} /${path})`;
}

describe('security request identity (fail closed)', () => {
  beforeEach(() => {
    serviceCalls.length = 0;
  });

  it.each(CASES.map(([ctor, hs]) => [ctor.name, ctor, hs] as const))(
    '%s lists only real route handlers',
    (_name, ctor, handlers) => {
      const real = routeHandlers(ctor);
      expect(handlers.length).toBeGreaterThan(0);
      for (const [handler] of handlers) expect(real).toContain(handler);
    },
  );

  const rows = CASES.flatMap(([ctor, hs]) =>
    hs.map(
      ([handler, need]) => [label(ctor, handler), ctor, handler, need] as const,
    ),
  );

  it.each(rows.filter(([, , , need]) => need !== 'actor'))(
    '%s refuses a request with no tenant (403)',
    async (_label, ctor, handler) => {
      await expect(invoke(ctor, handler, withoutTenant)).rejects.toBeInstanceOf(
        ForbiddenException,
      );
      expect(serviceCalls).toEqual([]);
    },
  );

  it.each(rows.filter(([, , , need]) => need !== 'tenant'))(
    '%s refuses a request with no actor (401)',
    async (_label, ctor, handler) => {
      await expect(invoke(ctor, handler, withoutActor)).rejects.toBeInstanceOf(
        UnauthorizedException,
      );
      expect(serviceCalls).toEqual([]);
    },
  );
});
