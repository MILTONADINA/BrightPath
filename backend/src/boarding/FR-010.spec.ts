import 'reflect-metadata';
import {
  ExecutionContext,
  RequestMethod,
  ServiceUnavailableException,
  Type,
} from '@nestjs/common';
import {
  METHOD_METADATA,
  MODULE_METADATA,
  PATH_METADATA,
} from '@nestjs/common/constants';
import { Reflector } from '@nestjs/core';
import { BoardingModule } from './boarding.module';
import {
  BOARDING_RELEASE_INVENTORY,
  boardingReleaseOperationKey,
  type BoardingReleaseHttpMethod,
} from './boarding-release-inventory.helper';
import { ReleaseAdmissionGuard } from '../common/guards/release-admission.guard';
import { RELEASE_AUTHORITY_PROBE_KEY } from '../common/decorators/release-authority-probe.decorator';
import {
  PROFILE_ENABLED_OPERATIONS,
  RELEASE_OPERATION_CATALOGUE,
} from '../cohort-profiles/release-operation-admission.service';
import { catalogueOperationIdForRoute } from '../release-authority/release-authority-gate.helper';

/**
 * FR-010 (BP-RELEASE-AC-001, SC-006): while FIRST_SCHOOL_PORTAL_V1 enables no
 * boarding operation, no boarding route has a reachable success path in a
 * release-restricted runtime, and the inventory is closed over every compiled
 * boarding route (legacy `/boarding/**`, catering and mess included).
 */

const TENANT = '10000000-0000-4000-8000-000000000001';

interface DiscoveredRoute {
  controllerClass: Type<unknown>;
  controller: string;
  handler: string;
  method: BoardingReleaseHttpMethod;
  path: string;
  fn: (...args: unknown[]) => unknown;
}

function asArray(value: unknown): string[] {
  if (value === undefined) return [''];
  return Array.isArray(value) ? value.map(String) : [String(value)];
}

function joinPath(...parts: string[]): string {
  return parts
    .flatMap((part) => part.split('/'))
    .filter((segment) => segment.length > 0)
    .join('/');
}

function boardingControllers(): Type<unknown>[] {
  return (Reflect.getMetadata(MODULE_METADATA.CONTROLLERS, BoardingModule) ??
    []) as Type<unknown>[];
}

function discoverRoutes(): DiscoveredRoute[] {
  const routes: DiscoveredRoute[] = [];
  for (const controllerClass of boardingControllers()) {
    const prefixes = asArray(
      Reflect.getMetadata(PATH_METADATA, controllerClass),
    );
    const prototype = controllerClass.prototype as Record<string, unknown>;
    for (const handler of Object.getOwnPropertyNames(prototype)) {
      if (handler === 'constructor') continue;
      const fn = prototype[handler];
      if (typeof fn !== 'function') continue;
      const methodValue = Reflect.getMetadata(METHOD_METADATA, fn) as
        RequestMethod | undefined;
      if (methodValue === undefined) continue;
      const method = RequestMethod[methodValue] as BoardingReleaseHttpMethod;
      for (const prefix of prefixes) {
        for (const sub of asArray(Reflect.getMetadata(PATH_METADATA, fn))) {
          routes.push({
            controllerClass,
            controller: controllerClass.name,
            handler,
            method,
            path: joinPath(prefix, sub),
            fn: fn as (...args: unknown[]) => unknown,
          });
        }
      }
    }
  }
  return routes;
}

function contextFor(
  route: DiscoveredRoute,
  scope: { tenantWide: boolean; organizationIds: string[] } = {
    tenantWide: false,
    organizationIds: ['org-a'],
  },
): ExecutionContext {
  const request = {
    method: route.method,
    url: `/${route.path}`,
    user: { tenant_id: TENANT, sub: 'actor-1' },
    organizationScope: scope,
  };
  return {
    getHandler: () => route.fn,
    getClass: () => route.controllerClass,
    getType: () => 'http',
    switchToHttp: () => ({
      getRequest: () => request,
      getResponse: () => ({}),
      getNext: () => undefined,
    }),
  } as unknown as ExecutionContext;
}

describe('FR-010 boarding release inventory and denial proof', () => {
  const originalEnvironment = { ...process.env };
  const routes = discoverRoutes();

  afterEach(() => {
    process.env = { ...originalEnvironment };
  });

  it('discovers routes from every BoardingModule controller', () => {
    const controllersWithRoutes = new Set(routes.map((r) => r.controller));
    for (const controller of boardingControllers()) {
      expect(controllersWithRoutes.has(controller.name)).toBe(true);
    }
    expect(routes.length).toBeGreaterThan(0);
  });

  it('the compiled boarding route set equals the frozen inventory exactly', () => {
    const discovered = routes.map(boardingReleaseOperationKey).sort();
    const inventoried = BOARDING_RELEASE_INVENTORY.map(
      boardingReleaseOperationKey,
    ).sort();

    expect(new Set(discovered).size).toBe(discovered.length);
    expect(new Set(inventoried).size).toBe(inventoried.length);
    expect(discovered).toEqual(inventoried);
  });

  it('includes the legacy /boarding/** dormitory, catering and mess routes', () => {
    const paths = new Set(BOARDING_RELEASE_INVENTORY.map((op) => op.path));
    for (const legacy of [
      'boarding/dormitories',
      'boarding/rooms',
      'boarding/allocations',
      'boarding/hostels',
      'boarding/mess-bills',
      'boarding/catering/meal-plans',
      'boarding/warden/allocations',
    ]) {
      expect(paths.has(legacy)).toBe(true);
    }
  });

  it('marks every inventoried operation disabled and is frozen', () => {
    expect(Object.isFrozen(BOARDING_RELEASE_INVENTORY)).toBe(true);
    for (const operation of BOARDING_RELEASE_INVENTORY) {
      expect(operation.admission).toBe('disabled');
      expect(Object.isFrozen(operation)).toBe(true);
    }
    expect(() =>
      (BOARDING_RELEASE_INVENTORY as unknown as unknown[]).push({}),
    ).toThrow(TypeError);
  });

  it('no boarding controller or handler carries the release-authority probe marker', () => {
    expect(Array.from(routes).length).toBeGreaterThan(0);
    for (const route of routes) {
      expect(
        Reflect.getMetadata(RELEASE_AUTHORITY_PROBE_KEY, route.fn),
      ).toBeUndefined();
      expect(
        Reflect.getMetadata(RELEASE_AUTHORITY_PROBE_KEY, route.controllerClass),
      ).toBeUndefined();
    }
  });

  it.each([
    [{ NODE_ENV: 'production', VERCEL: '1' }],
    [{ NODE_ENV: 'production' }],
    [{ NODE_ENV: 'test', VERCEL: '1' }],
  ])(
    'ReleaseAdmissionGuard denies every inventoried handler with a typed tenant-free 503 in %o',
    (environment) => {
      process.env = { ...originalEnvironment, ...environment };
      delete process.env.VERCEL_ENV;
      if (!('VERCEL' in environment)) delete process.env.VERCEL;
      const guard = new ReleaseAdmissionGuard(new Reflector());

      expect(Array.from(routes).length).toBeGreaterThan(0);
      for (const route of routes) {
        let thrown: unknown;
        try {
          guard.canActivate(contextFor(route));
        } catch (error) {
          thrown = error;
        }
        expect(thrown).toBeInstanceOf(ServiceUnavailableException);
        const exception = thrown as ServiceUnavailableException;
        expect(exception.getStatus()).toBe(503);
        const body = exception.getResponse() as Record<string, unknown>;
        expect(body.code).toBe('RELEASE_AUTHORITY_UNAVAILABLE');
        expect(Object.keys(body).sort()).toEqual(
          ['code', 'error', 'message', 'statusCode'].sort(),
        );
        const serialized = JSON.stringify(body);
        expect(serialized).not.toContain(TENANT);
        expect(serialized).not.toContain('org-a');
        expect(serialized).not.toContain('actor-1');
        expect(serialized).not.toMatch(/tenant_id|organization_id/);
      }
    },
  );

  it('BP-RELEASE-AC-001 leaves every boarding operation, legacy /boarding/** included, with no reachable success path: no operation id is in the release catalogue or the enabled profile, and the server answers the registered denial', () => {
    // ADR-007 gate inputs: an operation the catalogue does not name is
    // NOT_CATALOGUED, and one the profile does not enable is never enabled.
    expect(RELEASE_OPERATION_CATALOGUE.size).toBe(0);
    expect(PROFILE_ENABLED_OPERATIONS.size).toBe(0);

    process.env = { ...originalEnvironment, NODE_ENV: 'production' };
    delete process.env.VERCEL_ENV;
    delete process.env.VERCEL;
    const guard = new ReleaseAdmissionGuard(new Reflector());
    const legacy =
      /^boarding\/(dormitories|rooms|allocations|hostels|mess-bills|catering|warden|houses|attendance)/;
    let legacyDenials = 0;

    for (const route of routes) {
      const operationId = catalogueOperationIdForRoute(
        route.method,
        `/${route.path}`,
      );
      expect(operationId).toBe(`backend:${route.method} /${route.path}`);
      expect(RELEASE_OPERATION_CATALOGUE.has(operationId as string)).toBe(
        false,
      );
      expect(PROFILE_ENABLED_OPERATIONS.has(operationId as string)).toBe(false);

      const thrown = (() => {
        try {
          guard.canActivate(contextFor(route));
        } catch (error) {
          return error;
        }
        return undefined;
      })();
      expect(thrown).toBeInstanceOf(ServiceUnavailableException);
      expect(
        (thrown as ServiceUnavailableException).getResponse(),
      ).toMatchObject({ code: 'RELEASE_AUTHORITY_UNAVAILABLE' });
      if (legacy.test(route.path)) legacyDenials += 1;
    }

    // The legacy /boarding/** surface is part of the denied set, not exempt.
    expect(legacyDenials).toBeGreaterThan(0);
  });

  it('FR-010 BP-RELEASE-AC-001: on a Vercel production runtime every boarding route answers the typed 503 denial, even for a tenant-wide actor, and none is on the probe allowlist', () => {
    process.env = {
      ...originalEnvironment,
      VERCEL: '1',
      VERCEL_ENV: 'production',
    };
    const guard = new ReleaseAdmissionGuard(new Reflector());
    expect(routes.length).toBeGreaterThan(0);
    for (const route of routes) {
      expect(
        Reflect.getMetadata(RELEASE_AUTHORITY_PROBE_KEY, route.fn),
      ).toBeUndefined();
      expect(
        Reflect.getMetadata(RELEASE_AUTHORITY_PROBE_KEY, route.controllerClass),
      ).toBeUndefined();
      const ctx = contextFor(route, { tenantWide: true, organizationIds: [] });
      expect(
        (ctx.switchToHttp().getRequest() as { organizationScope: unknown })
          .organizationScope,
      ).toEqual({ tenantWide: true, organizationIds: [] });
      let thrown: unknown;
      try {
        expect(guard.canActivate(ctx)).toBe(true);
      } catch (error) {
        thrown = error;
      }
      expect(thrown).toBeInstanceOf(ServiceUnavailableException);
      expect((thrown as ServiceUnavailableException).getStatus()).toBe(503);
      expect(
        (thrown as ServiceUnavailableException).getResponse(),
      ).toMatchObject({ code: 'RELEASE_AUTHORITY_UNAVAILABLE' });
    }
  });

  it('exposes no field or function that could admit an operation', () => {
    expect(Array.from(BOARDING_RELEASE_INVENTORY).length).toBeGreaterThan(0);
    for (const operation of BOARDING_RELEASE_INVENTORY) {
      expect(Object.keys(operation).sort()).toEqual(
        ['admission', 'controller', 'handler', 'method', 'path'].sort(),
      );
    }
  });
});
