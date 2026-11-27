import 'reflect-metadata';
import { ForbiddenException, RequestMethod } from '@nestjs/common';
import {
  METHOD_METADATA,
  PATH_METADATA,
  ROUTE_ARGS_METADATA,
} from '@nestjs/common/constants';
import { AuditController } from './audit.controller';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';

/**
 * Fail-closed request identity: every handler below must refuse a request that
 * carries no tenant (403) or no actor (401) BEFORE touching its service.
 * Backend Prisma runs as service_role, so a '' tenant/actor must never reach it.
 */
type Ctor = new (...args: never[]) => object;
/**
 * 'disabled': the handler is removed from every enabled profile and refuses
 * every caller with RELEASE.OPERATION.DISABLED before reading identity or
 * touching a service (feature 15 FR-002, O-15-2: POST /audit-logs).
 */
type Need = 'tenant' | 'actor' | 'both' | 'disabled';
type ArgMeta = {
  index: number;
  data?: unknown;
  factory?: (data: unknown, ctx: unknown) => unknown;
};

const CASES: Array<[Ctor, Array<[string, Need]>]> = [
  [AuditController, [['create', 'disabled']]],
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

describe('audit request identity (fail closed)', () => {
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

  const tenantRows = rows.filter(
    ([, , , need]) => need === 'tenant' || need === 'both',
  );
  if (tenantRows.length > 0) {
    it.each(tenantRows)(
      '%s refuses a request with no tenant (403)',
      async (_label, ctor, handler) => {
        await expect(
          invoke(ctor, handler, withoutTenant),
        ).rejects.toBeInstanceOf(ForbiddenException);
        expect(serviceCalls).toEqual([]);
      },
    );
  }

  it.each(rows.filter(([, , , need]) => need === 'disabled'))(
    '%s is disabled for every caller and touches no service (feature 15 FR-002)',
    async (_label, ctor, handler) => {
      for (const req of [
        withoutTenant,
        { ...scope, user: { sub: 'actor-1', tenant_id: 'tenant-1' } },
      ]) {
        const error = await invoke(ctor, handler, req).catch((e: unknown) => e);
        expect(error).toBeInstanceOf(DomainException);
        expect(error).toMatchObject({
          code: ErrorCode.RELEASE_OPERATION_DISABLED,
        });
      }
      expect(serviceCalls).toEqual([]);
    },
  );
});
