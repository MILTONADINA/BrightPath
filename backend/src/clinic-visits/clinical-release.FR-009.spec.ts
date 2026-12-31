// INV-VERIFY-024-TOPOLOGY: Verifies AppModule APP_GUARD registration order puts the release guard first.
// INV-VERIFY-024-CLASS: Enumerates every backend controller and asserts each clinical-routed controller is on the release-guarded list.
import { RELEASE_AUTHORITY_GATE } from '../release-authority/release-authority-gate.helper';
import { readdirSync, readFileSync, statSync } from 'fs';
import { join } from 'path';
import {
  BadRequestException,
  ExecutionContext,
  NotFoundException,
  Type,
} from '@nestjs/common';
import { METHOD_METADATA } from '@nestjs/common/constants';
import { Reflector } from '@nestjs/core';
import { ReleaseAdmissionGuard } from '../common/guards/release-admission.guard';
import { RELEASE_OPERATION_DISABLED_KEY } from '../common/decorators/release-operation-disabled.decorator';
import { RELEASE_OPERATION_ADMITTER } from '../common/decorators/release-operation.decorator';
import { RELEASE_EVIDENCE_READER } from '../common/guards/release-evidence-admission.helper';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { ClinicVisitsController } from './clinic-visits.controller';
import { ClinicalController } from './clinical.controller';
import { ClinicalDetailController } from './clinical-detail.controller';
import { ClinicalEncountersController } from '../clinical-encounters/clinical-encounters.controller';
import { ClinicalConsentPolicyController } from '../clinical-encounters/clinical-consent-policy.controller';
import { ClinicalMedicationOrderController } from '../clinical-medication/clinical-medication-orders.controller';
import { ClinicalMedicationAdministrationController } from '../clinical-medication/clinical-medication-administrations.controller';
import { ClinicalEmergencyController } from '../clinical-emergency/clinical-emergency.controller';
import { ClinicalScreeningController } from '../clinical-screening/clinical-screening.controller';
import { ClinicalReferralController } from '../clinical-referrals/clinical-referral.controller';
import { ClinicalBillingController } from '../clinical-billing/clinical-billing.controller';
import { ALLOWED_SYNC_TABLES } from '../sync/sync-helper.service';
import { UPSERT_ROLE_MAP } from '../sync/sync-upsert-authz';
import { SyncUpsertService } from '../sync/sync-upsert.service';
import { SyncController } from '../sync/sync.controller';
import { SyncRecordController } from '../sync/sync-record.controller';
import type { SyncableTable } from '../sync/sync-helper.service';

/**
 * FR-009 (BP-RELEASE-AC-001): while the release profile enables no clinical
 * operation, no clinical route has a reachable success path. Every clinical
 * controller and handler carries ReleaseOperationDisabled, the release guard
 * answers the typed 404 RELEASE.OPERATION.DISABLED before any domain read in
 * every runtime, and the second write path to clinic_visits (the generic sync
 * envelope) does not list the table in any allowlist.
 */

const CLINICAL_CONTROLLERS: ReadonlyArray<[string, Type<unknown>]> = [
  ['ClinicVisitsController', ClinicVisitsController],
  ['ClinicalController', ClinicalController],
  ['ClinicalDetailController', ClinicalDetailController],
  ['ClinicalEncountersController', ClinicalEncountersController],
  ['ClinicalConsentPolicyController', ClinicalConsentPolicyController],
  ['ClinicalMedicationOrderController', ClinicalMedicationOrderController],
  [
    'ClinicalMedicationAdministrationController',
    ClinicalMedicationAdministrationController,
  ],
  ['ClinicalEmergencyController', ClinicalEmergencyController],
  ['ClinicalScreeningController', ClinicalScreeningController],
  ['ClinicalReferralController', ClinicalReferralController],
  ['ClinicalBillingController', ClinicalBillingController],
];

const SRC = join(__dirname, '..');

/** Route handlers of a controller: prototype methods carrying an HTTP method. */
function handlersOf(cls: Type<unknown>): Array<[string, Function]> {
  const proto = cls.prototype as Record<string, unknown>;
  return Object.getOwnPropertyNames(proto)
    .filter((name) => name !== 'constructor')
    .map((name) => [name, proto[name]] as [string, unknown])
    .filter(
      (entry): entry is [string, Function] =>
        typeof entry[1] === 'function' &&
        Reflect.getMetadata(METHOD_METADATA, entry[1]) !== undefined,
    );
}

function contextFor(cls: Type<unknown>, handler: Function): ExecutionContext {
  return {
    getHandler: () => handler,
    getClass: () => cls,
  } as unknown as ExecutionContext;
}

/** A dependency that records every property read: any domain access is visible. */
function recordingDependency(touched: string[], label: string): object {
  return new Proxy(
    {},
    {
      get(_target, prop) {
        if (prop === 'then') return undefined;
        touched.push(`${label}.${String(prop)}`);
        return new Proxy(() => undefined, {
          get: (_t, inner) => {
            touched.push(`${label}.${String(prop)}.${String(inner)}`);
            return () => Promise.resolve(null);
          },
          apply: () => Promise.resolve(null),
        });
      },
    },
  );
}

/** Guard then handler, in the order Nest runs a global guard before the route. */
function dispatch(
  guard: ReleaseAdmissionGuard,
  cls: Type<unknown>,
  name: string,
  handler: Function,
  touched: string[],
): unknown {
  guard.canActivate(contextFor(cls, handler));
  const deps = Array.from({ length: Math.max(cls.length, 4) }, (_v, i) =>
    recordingDependency(touched, `dep${i}`),
  );
  const instance = new (cls as new (...args: unknown[]) => object)(...deps);
  return (instance as Record<string, Function>)[name]();
}

function stripComments(source: string): string {
  return source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
}

function controllerFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) return controllerFiles(full);
    return name.endsWith('.controller.ts') ? [full] : [];
  });
}

describe('FR-009 clinical release gate', () => {
  const originalEnvironment = { ...process.env };

  beforeEach(() => {
    process.env = { ...originalEnvironment };
    delete process.env.VERCEL;
    delete process.env.VERCEL_ENV;
  });

  afterAll(() => {
    process.env = originalEnvironment;
  });

  it('FR-009 the list covers every controller routed under /clinic-visits or /clinical', () => {
    const routed = controllerFiles(SRC).flatMap((file) => {
      const source = stripComments(readFileSync(file, 'utf8'));
      const path = /@Controller\(\s*['"]([^'"]*)['"]/.exec(source)?.[1];
      if (!path || !/^\/?clinic(al)?(-visits)?(\/|$)/.test(path)) return [];
      const cls = /export class (\w+)/.exec(source)?.[1];
      return cls ? [cls] : [];
    });
    expect(routed.sort()).toEqual(
      CLINICAL_CONTROLLERS.map(([name]) => name).sort(),
    );
  });

  it.each(CLINICAL_CONTROLLERS)(
    'FR-009 %s carries ReleaseOperationDisabled at class level',
    (_name, cls) => {
      const operation = Reflect.getMetadata(
        RELEASE_OPERATION_DISABLED_KEY,
        cls,
      );
      expect(typeof operation).toBe('string');
      expect((operation as string).length).toBeGreaterThan(0);
    },
  );

  it.each(CLINICAL_CONTROLLERS)(
    'FR-009 every handler of %s resolves to a disabled operation',
    (_name, cls) => {
      const handlers = handlersOf(cls);
      expect(handlers.length).toBeGreaterThan(0);
      const reflector = new Reflector();
      for (const [, handler] of handlers) {
        expect(
          reflector.getAllAndOverride<string | undefined>(
            RELEASE_OPERATION_DISABLED_KEY,
            [handler, cls],
          ),
        ).toEqual(expect.any(String));
      }
    },
  );

  it.each([
    ['ClinicalController', ClinicalController],
    ['ClinicalDetailController', ClinicalDetailController],
  ] as Array<[string, Type<unknown>]>)(
    'FR-009 the %s handlers carry their own operation marks',
    (_label, cls) => {
      expect(Array.from(handlersOf(cls)).length).toBeGreaterThan(0);
      for (const [name, handler] of handlersOf(cls)) {
        expect({
          name,
          mark: Reflect.getMetadata(RELEASE_OPERATION_DISABLED_KEY, handler),
        }).toEqual({ name, mark: expect.any(String) });
      }
    },
  );

  describe.each([
    ['development', 'development'],
    ['test', 'test'],
    ['production', 'production'],
  ])('FR-009 in a %s runtime', (_label, nodeEnv) => {
    it.each(CLINICAL_CONTROLLERS)(
      'FR-009 every %s operation answers 404 RELEASE.OPERATION.DISABLED before any domain read',
      (_name, cls) => {
        process.env.NODE_ENV = nodeEnv;
        const guard = new ReleaseAdmissionGuard(new Reflector());
        expect(Array.from(handlersOf(cls)).length).toBeGreaterThan(0);
        for (const [name, handler] of handlersOf(cls)) {
          const touched: string[] = [];
          let caught: unknown;
          try {
            dispatch(guard, cls, name, handler, touched);
          } catch (error) {
            caught = error;
          }
          expect(caught).toBeInstanceOf(NotFoundException);
          const ex = caught as NotFoundException;
          expect(ex.getStatus()).toBe(404);
          expect(ex.getResponse()).toEqual({
            statusCode: 404,
            error: 'Not Found',
            code: 'RELEASE.OPERATION.DISABLED',
            message: 'This operation is not available in this release.',
          });
          // The handler never ran: no service, Prisma or port was touched.
          expect(touched).toEqual([]);
        }
      },
    );
  });

  it('FR-009 the release guard is the first global guard, so it runs before auth, roles and pipes', () => {
    const appModule = stripComments(
      readFileSync(join(SRC, 'app.module.ts'), 'utf8'),
    );
    const guards = [
      ...appModule.matchAll(/provide:\s*APP_GUARD,\s*useClass:\s*(\w+)/g),
    ].map((m) => m[1]);
    // INV-AUTHZ-043: only the per-IP pre-gate budget (no auth, roles or pipes)
    // may precede the release guard; the release guard is next.
    expect(guards.slice(0, 2)).toEqual([
      'ReleasePreGateThrottlerGuard',
      'ReleaseAdmissionGuard',
    ]);
    // The first-registered release guard is the class this spec exercises.
    expect(appModule).toContain(
      "import { ReleaseAdmissionGuard } from './common/guards/release-admission.guard';",
    );
    // The guard holds no Prisma or domain dependency of its own: besides the
    // Reflector it takes only the three optional ADR-007 release-authority ports.
    expect(ReleaseAdmissionGuard.length).toBe(4);
    const injected = (
      (Reflect.getMetadata('self:paramtypes', ReleaseAdmissionGuard) ??
        []) as Array<{ index: number; param: unknown }>
    )
      .slice()
      .sort((a, b) => a.index - b.index)
      .map((entry) => [entry.index, entry.param]);
    expect(injected).toEqual([
      [1, RELEASE_EVIDENCE_READER],
      [2, RELEASE_OPERATION_ADMITTER],
      [3, RELEASE_AUTHORITY_GATE],
    ]);
  });

  it('FR-009 clinic_visits is absent from ALLOWED_SYNC_TABLES and the upsert role map', () => {
    expect(ALLOWED_SYNC_TABLES as readonly string[]).not.toContain(
      'clinic_visits',
    );
    expect(Object.keys(UPSERT_ROLE_MAP)).not.toContain('clinic_visits');
  });

  it.each([
    'sync/sync-helper.service.ts',
    'sync/sync-upsert.service.ts',
    'sync/sync-upsert-authz.ts',
    'sync/sync-delete-authz.service.ts',
    'sync/sync-offline.controller.ts',
    'sync/sync-record-scope.helper.ts',
  ])(
    'FR-009 %s names clinic_visits in no allowlist or dispatch branch',
    (file) => {
      const code = stripComments(readFileSync(join(SRC, file), 'utf8'));
      expect(code).not.toMatch(/['"`]clinic_visits['"`]/);
      expect(code).not.toMatch(/upsertClinic|SyncPushClinicVisitDto/);
    },
  );

  it('FR-009 the upsert service has no clinic_visits branch and touches no data for it', async () => {
    const touched: string[] = [];
    const service = new SyncUpsertService(
      recordingDependency(touched, 'prisma') as never,
      recordingDependency(touched, 'audit') as never,
    );
    await expect(
      service.upsert(
        'clinic_visits' as SyncableTable,
        { id: 'v-1', diagnosis: 'x', treatment: 'y', prescription: 'z' },
        'user-nurse',
        'tenant-1',
        ['nurse'],
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
    // Feature 57 FR-011: the only read is the tenant-lifecycle replay
    // admission; no clinical (or any other domain) row is touched.
    expect(touched).toEqual([
      'prisma.tenant_lifecycle_transitions',
      'prisma.tenant_lifecycle_transitions.findFirst',
    ]);
  });

  it('FR-009 POST /sync/clinic_visits is refused before any upsert', () => {
    // Feature 53/57: the generic table envelope no longer writes anything; it
    // takes no service and answers the typed disabled-operation refusal.
    expect(SyncController.length).toBe(0);
    const controller = new SyncController();
    let caught: unknown;
    try {
      controller.refuseTableEnvelope();
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(DomainException);
    expect((caught as DomainException).code).toBe(
      ErrorCode.RELEASE_OPERATION_DISABLED,
    );
    expect((caught as DomainException).getStatus()).toBe(404);
  });

  it('FR-009 POST, PATCH and DELETE /sync/record/clinic_visits are refused before any write', async () => {
    const helper = { softDeleteSafe: jest.fn() };
    const upsert = { upsert: jest.fn() };
    const deleteAuthz = { assertCanDelete: jest.fn() };
    const controller = new SyncRecordController(
      helper as never,
      upsert as never,
      deleteAuthz as never,
    );
    const req = {
      user: { sub: 'user-nurse', tenant_id: 'tenant-1' },
      userRoles: ['nurse'],
    };
    const payload = { id: 'v-1', treatment: 'x' } as never;
    // Feature 27/57: replay admission refuses an unadmitted table with the
    // typed disabled-operation exception before any read or write.
    const disabled = expect.objectContaining({
      code: ErrorCode.RELEASE_OPERATION_DISABLED,
    });
    await expect(
      controller.syncRecordCreate(
        req as never,
        { table: 'clinic_visits' },
        payload,
      ),
    ).rejects.toEqual(disabled);
    await expect(
      controller.syncRecordUpdate(
        req as never,
        { table: 'clinic_visits', id: 'v-1' },
        payload,
      ),
    ).rejects.toEqual(disabled);
    await expect(
      controller.syncRecordDelete(req as never, {
        table: 'clinic_visits',
        id: 'v-1',
      }),
    ).rejects.toEqual(disabled);
    expect(upsert.upsert).not.toHaveBeenCalled();
    expect(deleteAuthz.assertCanDelete).not.toHaveBeenCalled();
    expect(helper.softDeleteSafe).not.toHaveBeenCalled();
  });

  it('BP-RELEASE-AC-001 answers 404 RELEASE.OPERATION.DISABLED before any domain read for every clinical controller', () => {
    process.env.NODE_ENV = 'production';
    const guard = new ReleaseAdmissionGuard(new Reflector());
    expect(Array.from(CLINICAL_CONTROLLERS).length).toBeGreaterThan(0);
    for (const [, cls] of CLINICAL_CONTROLLERS) {
      for (const [name, handler] of handlersOf(cls)) {
        const touched: string[] = [];
        let caught: unknown;
        try {
          dispatch(guard, cls, name, handler, touched);
        } catch (error) {
          caught = error;
        }
        expect(caught).toBeInstanceOf(NotFoundException);
        const ex = caught as NotFoundException;
        expect(ex.getStatus()).toBe(404);
        expect(ex.getResponse()).toEqual({
          statusCode: 404,
          error: 'Not Found',
          code: 'RELEASE.OPERATION.DISABLED',
          message: 'This operation is not available in this release.',
        });
        expect(touched).toEqual([]);
      }
    }
  });

  it('feature 07 BP-RELEASE-AC-001 FR-009: no clinical operation has a reachable success path: every clinical route is denied at the server and clinic_visits is out of the sync envelope', async () => {
    process.env.NODE_ENV = 'production';
    const guard = new ReleaseAdmissionGuard(new Reflector());
    let handlerCount = 0;
    for (const [, cls] of CLINICAL_CONTROLLERS) {
      for (const [name, handler] of handlersOf(cls)) {
        handlerCount += 1;
        const touched: string[] = [];
        let caught: unknown;
        try {
          dispatch(guard, cls, name, handler, touched);
        } catch (error) {
          caught = error;
        }
        expect(caught).toBeInstanceOf(NotFoundException);
        expect((caught as NotFoundException).getResponse()).toMatchObject({
          code: 'RELEASE.OPERATION.DISABLED',
        });
        expect(touched).toEqual([]);
      }
    }
    expect(handlerCount).toBeGreaterThan(10);

    // the second write path: generic sync envelope
    expect(ALLOWED_SYNC_TABLES as readonly string[]).not.toContain(
      'clinic_visits',
    );
    expect(Object.keys(UPSERT_ROLE_MAP)).not.toContain('clinic_visits');
    const touchedSync: string[] = [];
    await expect(
      new SyncUpsertService(
        recordingDependency(touchedSync, 'prisma') as never,
        recordingDependency(touchedSync, 'audit') as never,
      ).upsert(
        'clinic_visits' as SyncableTable,
        { id: 'v-1', diagnosis: 'x', treatment: 'y', prescription: 'z' },
        'user-nurse',
        'tenant-1',
        ['nurse'],
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(touchedSync.some((t) => /clinic_visits/.test(t))).toBe(false);
    const envelope = new SyncController();
    expect(() => envelope.refuseTableEnvelope()).toThrow(DomainException);
    const records = new SyncRecordController(
      { softDeleteSafe: jest.fn() } as never,
      { upsert: jest.fn() } as never,
      { assertCanDelete: jest.fn() } as never,
    );
    await expect(
      records.syncRecordCreate(
        { user: { sub: 'u', tenant_id: 't' }, userRoles: ['nurse'] } as never,
        { table: 'clinic_visits' },
        { id: 'v-1', treatment: 'x' } as never,
      ),
    ).rejects.toEqual(
      expect.objectContaining({ code: ErrorCode.RELEASE_OPERATION_DISABLED }),
    );
  });
});
