/**
 * C06 / IFE-64: SupabaseGuard is NOT a global APP_GUARD, so a controller that
 * forgets `@UseGuards(SupabaseGuard)` (directly, through a composite decorator
 * or through a module-level guard constant) serves its routes anonymously.
 * The operation catalogue's source scan reports ~142 operations as
 * `none-declared` because it cannot see guards applied through such
 * indirection; a text grep is therefore not evidence either way.
 *
 * This census reads the COMPILED `__guards__` metadata (class + handler) of
 * every route of the real AppModule graph (widest, offline-export surface)
 * and asserts that every non-`@Public()` route resolves to an authenticating
 * guard. The only exceptions are the reviewed anonymous-by-design routes
 * below, each authenticated (or deliberately open) inside the handler; any
 * new route without an authenticating guard, or a removed guard on an existing
 * one, fails here.
 */
import { readdirSync } from 'fs';
import { join } from 'path';
import { Reflector } from '@nestjs/core';
import { IS_PUBLIC_KEY } from '../auth/public.decorator';
import { SupabaseGuard } from '../auth/supabase.guard';
import { AuthHookSecretGuard } from '../auth/auth-hook-secret.guard';
import { CronSecretGuard } from './guards/cron-secret.guard';
import { ServiceRoleBearerGuard } from './guards/service-role-bearer.guard';
import {
  compiledRoutesOf,
  loadAppModule,
  routeGuards,
  type CompiledRoute,
} from './testing/app-module-routes.spec-helper';

/** Guards that establish WHO the caller is (session, cron secret, service bearer, hook secret). */
const AUTHENTICATING_GUARDS: readonly unknown[] = [
  SupabaseGuard,
  CronSecretGuard,
  ServiceRoleBearerGuard,
  AuthHookSecretGuard,
];

/**
 * Non-public routes with no authenticating guard, reviewed 2026-12-04 (C06).
 * Each is anonymous by design; the reason names where it is authenticated.
 * Adding to this list is a security review, not a census update.
 */
const ANONYMOUS_BY_DESIGN: Readonly<Record<string, string>> = {
  'AppController GET /api/v1':
    'src/app.controller.ts:75 static welcome message, reads nothing',
  'HealthController GET /api/v1/health':
    'src/common/health.controller.ts:40 liveness probe, no tenant data',
  'HealthController GET /api/v1/health/detailed':
    'src/common/health.controller.ts:50 readiness probe, up/down only',
  'TertiaryFeaturePhoneController POST /api/v1/integrations/:provider/attendance':
    'src/attendance/tertiary-feature-phone.controller.ts:34 provider adapter authenticates; no adapter registered => disabled',
  'ProviderCallbackController POST /api/v1/integrations/callbacks/:providerOperation':
    'src/integrations/provider-callback.controller.ts:44 provider signature over raw bytes; catalogue-disabled in R1',
  'CommProviderCallbackController POST /api/v1/internal/communication/provider-callback/:provider':
    'src/communication/provider-callback/comm-provider-callback.controller.ts:47 provider signature + replay protection',
};

/** Floors: a moved/renamed tree or a broken module walk scans fewer and fails. */
const MIN_CONTROLLERS = 1000;
const MIN_ROUTES = 3000;
const MIN_FIX_SCOPE_ROUTES: Readonly<Record<string, number>> = {
  alumni: 110,
  timetable: 40,
  'locale-policy': 15,
};

const reflector = new Reflector();

function key(route: CompiledRoute): string {
  return `${route.controller.name} ${route.binding}`;
}

function isPublic(route: CompiledRoute): boolean {
  return (
    reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      route.handler,
      route.controller,
    ]) === true
  );
}

function isAuthenticating(guard: unknown): boolean {
  if (typeof guard !== 'function') return false;
  return AUTHENTICATING_GUARDS.some(
    (auth) =>
      guard === auth ||
      (typeof auth === 'function' && guard.prototype instanceof auth),
  );
}

function unguarded(routes: readonly CompiledRoute[]): string[] {
  return routes
    .filter((r) => !isPublic(r) && !routeGuards(r).some(isAuthenticating))
    .map(key)
    .sort();
}

/** Controller classes exported by `src/<mod>/*.controller.ts`, loaded from the same registry as AppModule. */
function controllersOf(mod: string): Set<unknown> {
  const dir = join(__dirname, '..', mod);
  const out = new Set<unknown>();
  for (const file of readdirSync(dir).filter((f) =>
    f.endsWith('.controller.ts'),
  )) {
    const exported = jest.requireActual<Record<string, unknown>>(
      join(dir, file),
    );
    Object.values(exported).forEach((v) => out.add(v));
  }
  return out;
}

describe('IFE-64 unguarded-route census (compiled guard metadata)', () => {
  let routes: CompiledRoute[];

  beforeAll(() => {
    routes = compiledRoutesOf(loadAppModule({ fullSurface: true }));
  });

  it('IFE-64: scans the whole compiled AppModule graph (floors)', () => {
    expect(routes.length).toBeGreaterThanOrEqual(MIN_ROUTES);
    expect(
      new Set(routes.map((r) => r.controller)).size,
    ).toBeGreaterThanOrEqual(MIN_CONTROLLERS);
  });

  it('IFE-64: every alumni / timetable / locale-policy route requires a session', () => {
    const scoped = new Map<string, CompiledRoute[]>();
    for (const mod of Object.keys(MIN_FIX_SCOPE_ROUTES)) {
      const classes = controllersOf(mod);
      scoped.set(
        mod,
        routes.filter((r) => classes.has(r.controller)),
      );
    }
    for (const [mod, floor] of Object.entries(MIN_FIX_SCOPE_ROUTES)) {
      const list = scoped.get(mod) ?? [];
      expect({ mod, count: list.length >= floor }).toEqual({
        mod,
        count: true,
      });
      expect({ mod, unguarded: unguarded(list) }).toEqual({
        mod,
        unguarded: [],
      });
    }
  });

  it('IFE-64: every non-@Public route resolves to an authenticating guard or is a reviewed anonymous-by-design route', () => {
    expect(unguarded(routes)).toEqual(Object.keys(ANONYMOUS_BY_DESIGN).sort());
  });
});
