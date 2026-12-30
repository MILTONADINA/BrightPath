import { NotFoundException, type ExecutionContext } from '@nestjs/common';
import { GUARDS_METADATA, METHOD_METADATA } from '@nestjs/common/constants';
import { Reflector } from '@nestjs/core';
import { moduleControllers } from '../common/testing/feature-route-dto-census.spec-helper';
import {
  LOCALE_POLICY_OPERATION_KEY,
  LocalePolicyAdmissionGuard,
  RELEASE_OPERATION_DISABLED_BODY,
} from './locale-policy-admission.guard';
import { LOCALE_POLICY_OPERATIONS } from './locale-policy-operations.catalogue';
import { LocalePolicyModule } from './locale-policy.module';
import { CRON_JOBS } from '../cli/cron-jobs';

/**
 * Feature 24 FR-005 (BP-RELEASE-AC-001): no locale-policy requirement is named
 * by an approved release profile, so no route of the feature has a reachable
 * success path. Proven over the LIVE metadata of every controller the module
 * registers: the admission guard runs first on every route, every route names
 * a catalogue operation, and the real guard refuses each with the one
 * registered 404 even for a request carrying a privileged role label and a
 * client enable flag. No registered cron job resolves a locale-policy
 * controller or provider. Navigation is a portal surface: the real menu
 * builders, filter and grant routing are proved absent in
 * apps/portal/src/tests/components/navigation/capability-projection/
 * BP-RELEASE-AC-001.FR-005.feature-24-navigation.test.ts.
 */
type Handler = (...args: unknown[]) => unknown;

function routesOf(controller: new (...args: never[]) => unknown) {
  const proto = controller.prototype as Record<string, unknown>;
  return Object.getOwnPropertyNames(proto)
    .map((name) => ({ name, handler: proto[name] }))
    .filter(
      (r): r is { name: string; handler: Handler } =>
        typeof r.handler === 'function' &&
        Reflect.getMetadata(METHOD_METADATA, r.handler) !== undefined,
    );
}

function contextFor(
  controller: new (...args: never[]) => unknown,
  handler: Handler,
): ExecutionContext {
  const request = {
    user: { sub: 'u-1', tenant_id: 't-1', role: 'super_admin' },
    headers: { 'x-feature-enabled': 'true', 'x-release-profile': 'all' },
    query: { enabled: 'true' },
  };
  return {
    getHandler: () => handler,
    getClass: () => controller,
    switchToHttp: () => ({ getRequest: () => request }),
  } as never;
}

/** The Nest tokens every registered cron job resolves when it runs. */
async function cronTokens(): Promise<unknown[]> {
  const tokens: unknown[] = [];
  const job = new Proxy({}, { get: () => () => Promise.resolve(undefined) });
  const context = {
    get: (token: unknown) => {
      tokens.push(token);
      return job;
    },
  };
  for (const cron of CRON_JOBS) await cron.run(context as never);
  return tokens;
}

describe('feature 24 BP-RELEASE-AC-001 FR-005 locale-policy release gate', () => {
  it('feature 24 BP-RELEASE-AC-001 FR-005 (navigation is proved in the portal by BP-RELEASE-AC-001.FR-005.feature-24-navigation.test.ts): every locale-policy route is guarded first by admission, names a catalogue operation, and is refused with the one registered 404 whatever role label or client flag the request carries; no job is scheduled', async () => {
    const ids = new Set<string>(LOCALE_POLICY_OPERATIONS.map((op) => op.id));
    const guard = new LocalePolicyAdmissionGuard(new Reflector());
    const controllers = moduleControllers(LocalePolicyModule);
    expect(controllers.length).toBe(6);
    let routes = 0;
    process.env.LOCALE_POLICY_ENABLED = 'true';
    // Release-restricted with no signed manifest (ADM-1 covers other runtimes).
    const nodeEnv = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';
    try {
      for (const controller of controllers) {
        const guards = Reflect.getMetadata(
          GUARDS_METADATA,
          controller,
        ) as unknown[];
        expect(guards[0]).toBe(LocalePolicyAdmissionGuard);
        for (const { handler } of routesOf(controller)) {
          routes += 1;
          const op = Reflect.getMetadata(
            LOCALE_POLICY_OPERATION_KEY,
            handler,
          ) as string;
          expect(ids.has(op)).toBe(true);
          let refusal: unknown;
          try {
            guard.canActivate(contextFor(controller, handler));
          } catch (error) {
            refusal = error;
          }
          expect(refusal).toBeInstanceOf(NotFoundException);
          expect((refusal as NotFoundException).getResponse()).toEqual(
            RELEASE_OPERATION_DISABLED_BODY,
          );
        }
      }
    } finally {
      delete process.env.LOCALE_POLICY_ENABLED;
      process.env.NODE_ENV = nodeEnv;
    }
    expect(routes).toBe(17);
    // No job: no registered cron resolves a locale-policy controller or provider.
    const owned = new Set<unknown>([
      ...controllers,
      ...((Reflect.getMetadata('providers', LocalePolicyModule) as unknown[]) ??
        []),
    ]);
    const tokens = await cronTokens();
    expect(tokens.length).toBeGreaterThanOrEqual(CRON_JOBS.length);
    expect(tokens.filter((t) => owned.has(t))).toEqual([]);
    expect(
      CRON_JOBS.filter((c) => /locale|privacy|erasure/.test(c.vercelPath)),
    ).toEqual([]);
  });
});
