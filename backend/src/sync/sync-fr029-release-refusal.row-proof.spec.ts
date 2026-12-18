/**
 * Feature 57 FR-029 (features/feature-57-api-sync.md): "every `BP-OFFLINE-*`
 * row is disabled, and the server MUST refuse offline operations that the
 * signed profile does not list". The spec's API section names today's single
 * disabled-operation response: `503 RELEASE_AUTHORITY_UNAVAILABLE` from the
 * global `ReleaseAdmissionGuard` (app.module APP_GUARD), raised before any
 * domain read.
 *
 * These tests drive the real global guard against every handler of the real
 * SyncModule (read from its @Module metadata, so a new sync controller is
 * covered automatically) in a restricted (production/Vercel) runtime.
 *
 * NOT_PROVEN: no signed release profile is installed. The ADR-007 boot policy
 * is the owner key ceremony (OWNER-RELEASE-001 item 6, see
 * uninstalledBootSource), so the positive half — a listed operation admitted by
 * a signed profile — cannot be exercised. What is proven is the current
 * fail-closed behaviour: with nothing signed, every offline route is refused.
 */
import { ServiceUnavailableException, type Type } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { RELEASE_AUTHORITY_PROBE_KEY } from '../common/decorators/release-authority-probe.decorator';
import { ReleaseAdmissionGuard } from '../common/guards/release-admission.guard';
import { NativeOfflineJourneysController } from './native-offline-journeys.controller';
import { SyncConflictReadController } from './sync-conflict-read.controller';
import { SyncDatasetPreloadController } from './sync-dataset-preload.controller';
import { SyncOfflineController } from './sync-offline.controller';
import { SyncOperationController } from './sync-operation.controller';
import { SyncRecordController } from './sync-record.controller';
import { SyncRepairAdvisoryController } from './sync-repair-advisory.controller';
import { SyncController } from './sync.controller';
import { SyncModule } from './sync.module';
import { TypedOperationIntakeController } from './typed-operation-intake.controller';

const MISSING =
  'no signed release profile installed (ADR-007 boot policy, OWNER-RELEASE-001 key ceremony pending)';

type Handler = (...args: never[]) => unknown;

const original = { ...process.env };
const guard = new ReleaseAdmissionGuard(new Reflector());

function handler(controller: Type<unknown>, name: string): Handler {
  const fn = (controller.prototype as Record<string, unknown>)[name];
  if (typeof fn !== 'function') {
    throw new Error(`${controller.name}.${name} is not a handler`);
  }
  // Must be a routed handler (Nest stores the HTTP method on it).
  expect(Reflect.getMetadata('method', fn)).toBeDefined();
  return fn as Handler;
}

/** Code of the guard's refusal, or 'ADMITTED' when it lets the route through. */
function decide(controller: Type<unknown>, name: string): string {
  const context = new ExecutionContextHost(
    [],
    controller,
    handler(controller, name),
  );
  try {
    return guard.canActivate(context) === true ? 'ADMITTED' : 'DENIED';
  } catch (error) {
    if (!(error instanceof ServiceUnavailableException)) throw error;
    return (error.getResponse() as { code: string }).code;
  }
}

function production(): void {
  process.env.NODE_ENV = 'production';
  process.env.VERCEL = '1';
}

function development(): void {
  process.env.NODE_ENV = 'development';
  delete process.env.VERCEL;
  delete process.env.VERCEL_ENV;
}

function expectRefusedInProductionOnly(
  routes: ReadonlyArray<[Type<unknown>, string]>,
): void {
  expect(routes.length).toBeGreaterThan(0);
  production();
  for (const [controller, name] of routes) {
    expect([`${controller.name}.${name}`, decide(controller, name)]).toEqual([
      `${controller.name}.${name}`,
      'RELEASE_AUTHORITY_UNAVAILABLE',
    ]);
  }
  // Sensitivity: the refusal comes from the release runtime, not from a
  // malformed context — the same handlers pass the global guard in an
  // explicit development runtime (where the route-level profile gates apply).
  development();
  for (const [controller, name] of routes) {
    expect(decide(controller, name)).toBe('ADMITTED');
  }
}

/** Every routed handler of every controller the real SyncModule registers. */
function allSyncRoutes(): Array<[Type<unknown>, string]> {
  const controllers = Reflect.getMetadata(
    'controllers',
    SyncModule,
  ) as Type<unknown>[];
  return controllers.flatMap((controller) =>
    Object.getOwnPropertyNames(controller.prototype)
      .filter((name) => name !== 'constructor')
      .filter((name) => {
        const fn = (controller.prototype as Record<string, unknown>)[name];
        return (
          typeof fn === 'function' &&
          Reflect.getMetadata('method', fn) !== undefined
        );
      })
      .map((name): [Type<unknown>, string] => [controller, name]),
  );
}

describe('feature 57 FR-029 NOT_PROVEN (no signed release profile installed; see the inner titles) the server refuses every unlisted offline operation', () => {
  afterEach(() => {
    process.env = { ...original };
  });

  it(`NOT_PROVEN: BP-OFFLINE-INTENT-001 ${MISSING}: every intent intake route (generated intent, native journey intent, typed operation, legacy table envelope) is refused before the handler`, () => {
    expectRefusedInProductionOnly([
      [SyncOperationController, 'submit'],
      [NativeOfflineJourneysController, 'register'],
      [TypedOperationIntakeController, 'submit'],
      [SyncController, 'refuseTableEnvelope'],
    ]);
  });

  it(`NOT_PROVEN: BP-OFFLINE-SEND-001 ${MISSING}: batch send and every legacy record replay route are refused before any effect`, () => {
    expectRefusedInProductionOnly([
      [SyncOperationController, 'submitBatch'],
      [SyncRecordController, 'syncRecordCreate'],
      [SyncRecordController, 'syncRecordUpdate'],
      [SyncRecordController, 'syncRecordDelete'],
    ]);
  });

  it(`NOT_PROVEN: BP-OFFLINE-CONFLICT-001 ${MISSING}: conflict detection read, conflict read and conflict resolution are refused before any read`, () => {
    expectRefusedInProductionOnly([
      [SyncConflictReadController, 'read'],
      [SyncConflictReadController, 'getConflict'],
      [SyncConflictReadController, 'resolve'],
    ]);
  });

  it(`NOT_PROVEN: BP-OFFLINE-REPAIR-001 ${MISSING}: a repair/reset advisory is refused before anything is recorded`, () => {
    expectRefusedInProductionOnly([
      [SyncRepairAdvisoryController, 'acknowledge'],
    ]);
  });

  it(`NOT_PROVEN: BP-OFFLINE-PULL-001 ${MISSING}: the offline pack pull, dataset preload page and lease renewal are refused before any read`, () => {
    expectRefusedInProductionOnly([
      [SyncOfflineController, 'getOfflinePack'],
      [SyncDatasetPreloadController, 'preload'],
      [SyncDatasetPreloadController, 'renew'],
    ]);
  });

  it(`NOT_PROVEN: BP-OFFLINE-STATUS-UX-001 ${MISSING}: intent status reads and the native error registry are refused, so no sync status is ever served as current`, () => {
    expectRefusedInProductionOnly([
      [SyncOperationController, 'status'],
      [NativeOfflineJourneysController, 'status'],
      [NativeOfflineJourneysController, 'registry'],
    ]);
  });

  it(`NOT_PROVEN: BP-OFFLINE-UNSUPPORTED-TRANSPORT-001 ${MISSING}: no sync route is a release probe, none names an unproven transport, and every one is refused`, () => {
    const routes = allSyncRoutes();
    // The scan sees the real module: the 19 sync routes on current dev
    // (conflicts 3, native-offline 3, intents 3, record 3, preload 2,
    // retained report, repair advisory, offline pack, operations, :table).
    expect(routes.length).toBeGreaterThanOrEqual(19);
    expect(routes.map(([c, n]) => `${c.name}.${n}`)).toEqual(
      expect.arrayContaining([
        'SyncRetainedReportController.read',
        'SyncRepairAdvisoryController.acknowledge',
        'SyncConflictReadController.resolve',
      ]),
    );
    for (const [controller, name] of routes) {
      const fn = (controller.prototype as Record<string, unknown>)[name];
      expect(
        Reflect.getMetadata(RELEASE_AUTHORITY_PROBE_KEY, fn as object),
      ).toBeUndefined();
      const path = [
        Reflect.getMetadata('path', controller) as string,
        Reflect.getMetadata('path', fn as object) as string,
      ].join('/');
      expect(path).not.toMatch(
        /peer|p2p|bluetooth|nearby|background|predictive|prefetch|recover-bytes/i,
      );
    }
    expectRefusedInProductionOnly(routes);
  });
});
