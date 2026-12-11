import 'reflect-metadata';
import { readFileSync } from 'fs';
import { join } from 'path';
import { UnauthorizedException } from '@nestjs/common';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { Reflector } from '@nestjs/core';
import { CronSecretGuard } from './guards/cron-secret.guard';
import {
  type CompiledRoute,
  compiledRoutesOf,
  loadAppModule,
  routeContext,
} from './testing/app-module-routes.spec-helper';

/**
 * AZ-053 census: every compiled route under `/internal/cron/` in the REAL
 * AppModule graph carries CronSecretGuard in its effective guard chain (read
 * through Nest's Reflector, the way the router resolves it, never by grep),
 * and that guard refuses a no-secret call, a tenant principal bearer and the
 * service-role bearer on that route. A cron route can therefore never answer
 * to a principal token or to no secret.
 *
 * The floors stop the census passing vacuously when discovery shrinks.
 */
const CRON_ROUTE_FLOOR = 15;
const CRON_CONTROLLER_FLOOR = 15;

const CRON = 'cron-secret-synthetic-0123456789';
const SERVICE = 'service-role-synthetic-012345678';
const PRINCIPAL_JWT = 'eyJhbG...dXJl';

const reflector = new Reflector();
const allRoutes: CompiledRoute[] = compiledRoutesOf(
  loadAppModule({ fullSurface: true }),
);
const cronRoutes = allRoutes.filter((route) =>
  route.binding.includes('/internal/cron/'),
);

/** Paths the scheduler (backend/cron-schedule.json `crons`) invokes. */
function scheduledPaths(): string[] {
  const config: unknown = JSON.parse(
    readFileSync(join(__dirname, '..', '..', 'cron-schedule.json'), 'utf8'),
  );
  const crons =
    typeof config === 'object' && config !== null && 'crons' in config
      ? config.crons
      : [];
  return (Array.isArray(crons) ? crons : []).flatMap((entry: unknown) =>
    typeof entry === 'object' &&
    entry !== null &&
    'path' in entry &&
    typeof entry.path === 'string'
      ? [entry.path]
      : [],
  );
}

function effectiveGuards(route: CompiledRoute): unknown[] {
  return reflector.getAllAndMerge<unknown[]>(GUARDS_METADATA, [
    route.handler,
    route.controller,
  ]);
}

describe('AZ-053: cron route census', () => {
  const saved = {
    cron: process.env.CRON_SECRET,
    service: process.env.SUPABASE_SERVICE_ROLE_KEY,
  };

  beforeAll(() => {
    process.env.CRON_SECRET = CRON;
    process.env.SUPABASE_SERVICE_ROLE_KEY = SERVICE;
  });

  afterAll(() => {
    if (saved.cron === undefined) delete process.env.CRON_SECRET;
    else process.env.CRON_SECRET = saved.cron;
    if (saved.service === undefined)
      delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    else process.env.SUPABASE_SERVICE_ROLE_KEY = saved.service;
  });

  it('AZ-053: discovers at least the floor of cron routes and controllers', () => {
    expect(cronRoutes.length).toBeGreaterThanOrEqual(CRON_ROUTE_FLOOR);
    expect(
      new Set(cronRoutes.map((route) => route.controller)).size,
    ).toBeGreaterThanOrEqual(CRON_CONTROLLER_FLOOR);
  });

  it('AZ-053: every cron route carries CronSecretGuard', () => {
    const unguarded = cronRoutes
      .filter((route) => !effectiveGuards(route).includes(CronSecretGuard))
      .map((route) => `${route.controller.name} ${route.binding}`);
    expect(unguarded).toEqual([]);
  });

  it('AZ-053: every scheduler-invoked path is a CronSecretGuard route', () => {
    const paths = scheduledPaths();
    expect(paths.length).toBeGreaterThan(0);
    const unguarded = paths.filter((path) => {
      const routes = allRoutes.filter(
        (route) => route.binding === `GET ${path}`,
      );
      return (
        routes.length === 0 ||
        routes.some(
          (route) => !effectiveGuards(route).includes(CronSecretGuard),
        )
      );
    });
    expect(unguarded).toEqual([]);
  });

  it('AZ-053: every cron route refuses no secret, a principal token and the service-role bearer', () => {
    const admitted: string[] = [];
    for (const route of cronRoutes) {
      for (const authorization of [
        undefined,
        `Bearer ${PRINCIPAL_JWT}`,
        `Bearer ${SERVICE}`,
      ]) {
        const headers = authorization === undefined ? {} : { authorization };
        const context = routeContext(route, { headers });
        try {
          new CronSecretGuard().canActivate(context);
          admitted.push(`${route.binding} <- ${authorization ?? '(none)'}`);
        } catch (error) {
          expect(error).toBeInstanceOf(UnauthorizedException);
        }
      }
    }
    expect(admitted).toEqual([]);
  });
});
