/**
 * What an ENFORCING release gate answers on the four routes a warn-only
 * staging stack (NODE_ENV=development, report-only) let through to their
 * domain guards (docs/evidence/release-enforce-answers-20261127.md):
 *
 *   GET /api/v1/payroll/runs                     (staging: 403 payroll.capability_required)
 *   GET /api/v1/payroll/runs/:runId              (staging: 403 payroll.capability_required)
 *   GET /api/v1/payroll/payslips                 (staging: 403 payroll.capability_required)
 *   GET /api/v1/report-cards/student/:studentId  (staging: 200, UNLISTED_BINDING warned)
 *
 * Feature 29 / feature 53 O-53-4 (DECIDED): "A compiled-but-unadmitted
 * operation answers a byte-identical `404` with the registered code
 * `RELEASE.OPERATION.DISABLED` ... While the release authority itself is
 * unavailable, product routes answer `503 RELEASE.AUTHORITY.UNAVAILABLE` ...
 * The blanket 503 stays the containment from Stage A until per-operation
 * admission ships (LB-35)." Feature 29 API preamble: "today `503
 * RELEASE_AUTHORITY_UNAVAILABLE` from `ReleaseAdmissionGuard`; target `404
 * RELEASE.OPERATION.DISABLED`".
 *
 * Real: the controllers, their class/method guard declarations,
 * PayrollCapabilityGuard with the production DenyAllPayrollGrantSource,
 * ReleaseAdmissionGuard, the feature-39 ReleaseOperationGuard, the
 * ReleaseAuthorityGate over the production uninstalled boot source, the
 * closed catalogue (RELEASE_CATALOGUE_ENTRIES), HttpExceptionFilter and the
 * api/v1 prefix. Global guards are registered in AppModule order (asserted
 * against app.module.ts below). Stand-ins: authentication (SupabaseGuard),
 * RolesGuard/ParentChildGuard (role check from the stand-in principal), the
 * domain services and Prisma. FIRST_SCHOOL_PORTAL_V1 names no payroll or
 * report-card operation, and none of the four bindings has a catalogue entry.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  ForbiddenException,
  UnauthorizedException,
  type CanActivate,
  type ExecutionContext,
  type INestApplication,
} from '@nestjs/common';
import { APP_FILTER, APP_GUARD, Reflector } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import request = require('supertest');
import { SupabaseGuard } from '../../auth/supabase.guard';
import { RolesGuard } from '../../auth/roles.guard';
import { ROLES_KEY } from '../../auth/roles.decorator';
import { ReportCardsController } from '../../academic/report-cards/report-cards.controller';
import { ReportCardsService } from '../../academic/report-cards/report-cards.service';
import { FeatureEntitlementGuard } from '../../entitlements/feature-entitlement.guard';
import { PrismaService } from '../../prisma/prisma.service';
import { QueueService } from '../../queues/queue.service';
import { RELEASE_CATALOGUE_ENTRIES } from '../../release-catalogue/release-catalogue.entries';
import { RELEASE_CATALOGUE_ENTRIES_TOKEN } from '../../release-catalogue/release-catalogue.tokens';
import { ReleaseCatalogueAdmissionService } from '../../release-catalogue/release-catalogue-admission.service';
import { ReleaseCatalogueGateService } from '../../release-catalogue/release-catalogue-gate.service';
import { ReleaseDisableStateService } from '../../release-control/release-disable-state.service';
import {
  RELEASE_AUTHORITY_BOOT,
  RELEASE_AUTHORITY_GATE,
  uninstalledBootSource,
} from '../../release-authority/release-authority-gate.helper';
import { ReleaseAuthorityGate } from '../../release-authority/release-authority-gate.service';
import { ReleaseAuthorityStore } from '../../release-authority/release-authority-store.service';
import { PayrollDocumentsController } from '../../staff/payroll.documents.controller';
import { PayrollRunsReadController } from '../../staff/payroll.runs-read.controller';
import {
  DenyAllPayrollGrantSource,
  PAYROLL_GRANT_SOURCE,
  PayrollCapabilityGuard,
} from '../../staff/payroll/payroll-capability.guard';
import { PayrollIdempotencyKeyGuard } from '../../staff/payroll/payroll-idempotency-key.guard';
import { PayrollPayslipIssueService } from '../../staff/payroll/payroll-payslip-issue.service';
import { PayrollRunReadService } from '../../staff/payroll/payroll-run-read.service';
import { PayrollStepUpGuard } from '../../staff/payroll/payroll-step-up';
import { HttpExceptionFilter } from '../filters/http-exception.filter';
import { ParentChildGuard } from './parent-child.guard';
import { ReleaseAdmissionGuard } from './release-admission.guard';
import { ReleaseOperationGuard } from './release-operation.guard';

const TENANT = '30000000-0000-4000-8000-00000000000a';
const RUN_ID = '00000000-0000-4000-8000-000000000000';
const STUDENT_ID = '30000000-0000-4000-8000-0000000000c1';
const TERM_ID = '30000000-0000-4000-8000-0000000000d1';
const REQUEST_ID = '30000000-0000-4000-8000-0000000000ee';

const ROUTES = [
  ['GET /payroll/runs', '/api/v1/payroll/runs'],
  ['GET /payroll/runs/:runId', `/api/v1/payroll/runs/${RUN_ID}`],
  ['GET /payroll/payslips', '/api/v1/payroll/payslips'],
  [
    'GET /report-cards/student/:studentId',
    `/api/v1/report-cards/student/${STUDENT_ID}?termId=${TERM_ID}`,
  ],
] as const;
const PAYROLL_ROUTES = ROUTES.slice(0, 3);
const REPORT_CARD = ROUTES[3];

type Caller = 'admin' | 'no-role' | 'anonymous';
const CALLERS: readonly Caller[] = ['admin', 'no-role', 'anonymous'];

/** Every guard/handler step reached, in order. */
const reached: string[] = [];

/** Authentication stand-in: header-chosen principal, 401 without one. */
class PrincipalGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    reached.push('SupabaseGuard');
    const req = context.switchToHttp().getRequest<{
      headers: Record<string, string | undefined>;
      user?: { sub: string; tenant_id: string; role?: string };
      authorizedRoles?: string[];
    }>();
    const who = req.headers['x-test-principal'];
    if (who !== 'admin' && who !== 'no-role') throw new UnauthorizedException();
    req.user = {
      sub: `principal-${who}`,
      tenant_id: TENANT,
      ...(who === 'admin' ? { role: 'admin' } : {}),
    };
    req.authorizedRoles = who === 'admin' ? ['admin'] : [];
    return true;
  }
}

/** RolesGuard stand-in: the route's @Roles against the stand-in principal. */
class RoleStandIn implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    reached.push('RolesGuard');
    const roles = new Reflector().getAllAndOverride<string[] | undefined>(
      ROLES_KEY,
      [context.getHandler(), context.getClass()],
    );
    const req = context
      .switchToHttp()
      .getRequest<{ authorizedRoles?: string[] }>();
    const held = req.authorizedRoles ?? [];
    if (!roles?.some((role) => held.includes(role)))
      throw new ForbiddenException();
    return true;
  }
}

class Recorder implements CanActivate {
  constructor(private readonly name: string) {}
  canActivate(): boolean {
    reached.push(this.name);
    return true;
  }
}

const runReads = {
  list: jest.fn(async () => ({ data: [], next_cursor: null })),
  get: jest.fn(async () => ({ id: RUN_ID })),
};
const payslips = {
  listMine: jest.fn(async () => ({ data: [], next_cursor: null })),
  issue: jest.fn(),
  read: jest.fn(),
};
const reportCards = {
  generateReportCard: jest.fn(async () => Buffer.from('%PDF-1.4')),
};
const prisma = {
  students: {
    findFirst: jest.fn(async () => {
      reached.push('domain-read:students');
      return null;
    }),
  },
};
const domainCalls = () => [
  ...runReads.list.mock.calls,
  ...runReads.get.mock.calls,
  ...payslips.listMine.mock.calls,
  ...reportCards.generateReportCard.mock.calls,
  ...prisma.students.findFirst.mock.calls,
];

async function buildApp(): Promise<INestApplication> {
  const moduleRef = await Test.createTestingModule({
    controllers: [
      PayrollRunsReadController,
      PayrollDocumentsController,
      ReportCardsController,
    ],
    providers: [
      // AppModule order: ReleaseAdmissionGuard, then ReleaseOperationGuard.
      { provide: APP_GUARD, useClass: ReleaseAdmissionGuard },
      { provide: APP_GUARD, useClass: ReleaseOperationGuard },
      { provide: APP_FILTER, useClass: HttpExceptionFilter },
      ReleaseAuthorityGate,
      { provide: RELEASE_AUTHORITY_GATE, useExisting: ReleaseAuthorityGate },
      {
        provide: RELEASE_AUTHORITY_BOOT,
        useValue: uninstalledBootSource({ NODE_ENV: 'production' }),
      },
      {
        provide: ReleaseAuthorityStore,
        useValue: {
          snapshot: jest.fn(),
          generation: jest.fn(),
          cohortAssignments: jest.fn(),
        },
      },
      {
        provide: ReleaseDisableStateService,
        useValue: {
          isDisabled: async () => false,
          isDisabledFresh: async () => false,
        },
      },
      {
        provide: RELEASE_CATALOGUE_ENTRIES_TOKEN,
        useValue: RELEASE_CATALOGUE_ENTRIES,
      },
      {
        provide: ReleaseCatalogueAdmissionService,
        useValue: { admittedOperationIds: async () => new Set<string>() },
      },
      ReleaseCatalogueGateService,
      { provide: PAYROLL_GRANT_SOURCE, useClass: DenyAllPayrollGrantSource },
      { provide: PayrollRunReadService, useValue: runReads },
      { provide: PayrollPayslipIssueService, useValue: payslips },
      { provide: ReportCardsService, useValue: reportCards },
      { provide: QueueService, useValue: {} },
      { provide: PrismaService, useValue: prisma },
    ],
  })
    .overrideGuard(SupabaseGuard)
    .useValue(new PrincipalGuard())
    .overrideGuard(RolesGuard)
    .useValue(new RoleStandIn())
    .overrideGuard(ParentChildGuard)
    .useValue(new Recorder('ParentChildGuard'))
    .overrideGuard(FeatureEntitlementGuard)
    .useValue(new Recorder('FeatureEntitlementGuard'))
    .overrideGuard(PayrollStepUpGuard)
    .useValue(new Recorder('PayrollStepUpGuard'))
    .overrideGuard(PayrollIdempotencyKeyGuard)
    .useValue(new Recorder('PayrollIdempotencyKeyGuard'))
    .compile();
  const app = moduleRef.createNestApplication({ logger: false });
  app.setGlobalPrefix('api/v1');
  await app.init();
  return app;
}

function call(app: INestApplication, path: string, caller: Caller) {
  const req = request(app.getHttpServer())
    .get(path)
    .set('X-Request-Id', REQUEST_ID);
  return caller === 'anonymous' ? req : req.set('x-test-principal', caller);
}

/** The exact wire body of an error envelope with this code and message. */
function envelope(status: number, code: string, message: string) {
  return { status, code, message };
}

function errorOf(body: unknown) {
  const error = (body as { error?: Record<string, unknown> }).error ?? {};
  return { code: error.code, message: error.message };
}

/**
 * The serialized `error` member. `meta` only echoes the caller's own request
 * (its path, method and a timestamp), so it carries nothing the caller did
 * not send; the error itself must be the same bytes for every route.
 */
function errorBytes(body: unknown): string {
  return JSON.stringify((body as { error?: unknown }).error);
}

/** Exact error member of today's ADR-007 containment refusal (unregistered code). */
const CONTAINMENT_503_ERROR = {
  code: 'RELEASE_AUTHORITY_UNAVAILABLE',
  message:
    'This BrightPath release is not authorized to serve product traffic.',
  message_key: 'error.release.authority_unavailable',
  correlation_id: REQUEST_ID,
  envelope_version: 1,
  retryable: true,
  retryability: 'with_backoff',
  reconciliation: 'replay_same_intent',
  client_transition: 'retry_later',
  request_id: REQUEST_ID,
};

/** Exact error member of the O-53-4 registered disabled-operation response. */
const DISABLED_404_ERROR = {
  code: 'RELEASE.OPERATION.DISABLED',
  message: 'This operation is not available.',
  message_key: 'error.release.not_available_for_school',
  correlation_id: REQUEST_ID,
  envelope_version: 1,
  retryable: false,
  retryability: 'never',
  reconciliation: 'none',
  client_transition: 'not_available_for_school',
  request_id: REQUEST_ID,
  user_key: 'errors.release.operation.disabled',
  next_action: 'CONTACT_ADMINISTRATOR',
};

const ENV_KEYS = ['NODE_ENV', 'VERCEL', 'VERCEL_ENV'] as const;
const saved: Partial<Record<(typeof ENV_KEYS)[number], string>> = {};

describe('O-53-4 release gate answers on the routes warn-only staging served (BP-PAYROLL-RUN-DENIED, BP-PAYROLL-PAYSLIP-DENIED, BP-REPORT-CARD-ISSUE-001)', () => {
  let app: INestApplication;
  const order: string[] = [];
  const spies: jest.SpyInstance[] = [];

  beforeAll(async () => {
    for (const k of ENV_KEYS) saved[k] = process.env[k];
    app = await buildApp();
    const wrap = (
      proto: { canActivate: (c: ExecutionContext) => unknown },
      name: string,
    ) => {
      const original = proto.canActivate;
      spies.push(
        jest.spyOn(proto, 'canActivate').mockImplementation(function (
          this: unknown,
          c: ExecutionContext,
        ) {
          order.push(name);
          return original.call(this, c);
        }),
      );
    };
    wrap(ReleaseAdmissionGuard.prototype, 'ReleaseAdmissionGuard');
    wrap(ReleaseOperationGuard.prototype, 'ReleaseOperationGuard');
    wrap(PayrollCapabilityGuard.prototype, 'PayrollCapabilityGuard');
  });
  afterAll(async () => {
    spies.forEach((s) => s.mockRestore());
    for (const k of ENV_KEYS) {
      if (saved[k] === undefined) delete process.env[k];
      else process.env[k] = saved[k];
    }
    await app.close();
  });
  beforeEach(() => {
    delete process.env.VERCEL;
    delete process.env.VERCEL_ENV;
    reached.length = 0;
    order.length = 0;
    jest.clearAllMocks();
  });

  it('O-53-4 the test chain registers the global release guards in AppModule order (ReleaseAdmissionGuard before ReleaseOperationGuard)', () => {
    // INV-VERIFY-024-TOPOLOGY: Verifies AppModule wiring: the global APP_GUARD registration order that the test chain below mirrors and proves behaviourally.
    const source = readFileSync(join(__dirname, '../../app.module.ts'), 'utf8');
    // The global guard provider registrations of AppModule, in registration order.
    const guards = (
      source.match(/provide: APP_GUARD, useClass: \w+/g) ?? []
    ).map((provider) => provider.replace(/^.*useClass: /, ''));
    expect(guards.slice(0, 4)).toEqual([
      'ReleasePreGateThrottlerGuard',
      'ReleaseAdmissionGuard',
      'MachineCredentialBoundaryGuard',
      'ReleaseOperationGuard',
    ]);
  });

  describe('ENFORCING (release-restricted runtime, NODE_ENV=production, production uninstalled boot source)', () => {
    beforeEach(() => {
      process.env.NODE_ENV = 'production';
    });

    const cases = ROUTES.flatMap(([label, path]) =>
      CALLERS.map((caller) => [label, path, caller] as const),
    );
    it.each(cases)(
      'O-53-4 %s for caller=%s answers the release containment 503 RELEASE_AUTHORITY_UNAVAILABLE from ReleaseAdmissionGuard before authentication, capability, role and domain reads',
      async (_label, path, caller) => {
        const res = await call(app, path, caller);
        expect({ status: res.status, ...errorOf(res.body) }).toEqual(
          envelope(
            503,
            'RELEASE_AUTHORITY_UNAVAILABLE',
            'This BrightPath release is not authorized to serve product traffic.',
          ),
        );
        expect(order).toEqual(['ReleaseAdmissionGuard']);
        expect(reached).toEqual([]);
        expect(domainCalls()).toHaveLength(0);
      },
    );

    it('O-53-4 the enforcing refusal is byte-identical across all four routes and all callers, so it reveals nothing about which operation exists or who asked (error member identical; meta echoes only the request)', async () => {
      const bodies = new Set<string>();
      for (const [, path] of ROUTES)
        for (const caller of CALLERS) {
          const res = await call(app, path, caller);
          bodies.add(`${res.status} ${errorBytes(res.body)}`);
        }
      expect(bodies.size).toBe(1);
      expect([...bodies][0]).toBe(
        `503 ${JSON.stringify(CONTAINMENT_503_ERROR)}`,
      );
    });
  });

  describe('ENFORCING with the ADR-007 ingress stage deferring (feature-39 deny-only layer)', () => {
    let deferSpy: jest.SpyInstance;
    beforeEach(() => {
      process.env.NODE_ENV = 'production';
      deferSpy = jest
        .spyOn(ReleaseAuthorityGate.prototype, 'admitRestricted')
        .mockResolvedValue(true);
    });
    afterEach(() => deferSpy.mockRestore());

    const cases = ROUTES.flatMap(([label, path]) =>
      CALLERS.map((caller) => [label, path, caller] as const),
    );
    it.each(cases)(
      'O-53-4 %s for caller=%s answers 404 RELEASE.OPERATION.DISABLED from ReleaseOperationGuard (no compiled typed catalogue entry) before authentication and capability',
      async (_label, path, caller) => {
        const res = await call(app, path, caller);
        expect({ status: res.status, ...errorOf(res.body) }).toEqual(
          envelope(
            404,
            'RELEASE.OPERATION.DISABLED',
            'This operation is not available.',
          ),
        );
        expect(order).toEqual([
          'ReleaseAdmissionGuard',
          'ReleaseOperationGuard',
        ]);
        expect(reached).toEqual([]);
        expect(domainCalls()).toHaveLength(0);
      },
    );

    it('O-53-4 the deny-only 404 is byte-identical across all four routes and all callers (error member identical; meta echoes only the request)', async () => {
      const bodies = new Set<string>();
      for (const [, path] of ROUTES)
        for (const caller of CALLERS) {
          const res = await call(app, path, caller);
          bodies.add(`${res.status} ${errorBytes(res.body)}`);
        }
      expect(bodies.size).toBe(1);
      expect([...bodies][0]).toBe(`404 ${JSON.stringify(DISABLED_404_ERROR)}`);
    });
  });

  describe('REPORT-ONLY (NODE_ENV=development, the warn-only staging mode) reproduces the staging observations', () => {
    beforeEach(() => {
      process.env.NODE_ENV = 'development';
    });

    it.each(
      PAYROLL_ROUTES.flatMap(([l, p]) => [
        [l, p, 'admin'] as const,
        [l, p, 'no-role'] as const,
      ]),
    )(
      'BP-PAYROLL-RUN-DENIED %s for caller=%s passes both release guards and PayrollCapabilityGuard answers 403 payroll.capability_required',
      async (_label, path, caller) => {
        const res = await call(app, path, caller);
        expect(res.status).toBe(403);
        expect(errorOf(res.body).code).toBe('payroll.capability_required');
        expect(order).toEqual([
          'ReleaseAdmissionGuard',
          'ReleaseOperationGuard',
          'PayrollCapabilityGuard',
        ]);
        expect(reached).toEqual(['SupabaseGuard']);
        expect(domainCalls()).toHaveLength(0);
      },
    );

    it('BP-REPORT-CARD-ISSUE-001 GET /report-cards/student/:studentId for the administrator passes both release guards (UNLISTED_BINDING only warned) and reaches the handler domain read', async () => {
      const res = await call(app, REPORT_CARD[1], 'admin');
      expect(order).toEqual(['ReleaseAdmissionGuard', 'ReleaseOperationGuard']);
      expect(reached).toEqual([
        'SupabaseGuard',
        'RolesGuard',
        'ParentChildGuard',
        'domain-read:students',
      ]);
      // The stand-in Prisma has no seeded learner, so the handler's own
      // lookup answers; staging's seeded learner got the 200 PDF here.
      expect(res.status).toBe(404);
    });

    it('BP-REPORT-CARD-ISSUE-001 GET /report-cards/student/:studentId for a caller with no role passes both release guards and RolesGuard answers 403', async () => {
      const res = await call(app, REPORT_CARD[1], 'no-role');
      expect(res.status).toBe(403);
      expect(order).toEqual(['ReleaseAdmissionGuard', 'ReleaseOperationGuard']);
      expect(reached).toEqual(['SupabaseGuard', 'RolesGuard']);
      expect(domainCalls()).toHaveLength(0);
    });

    it.each(ROUTES)(
      'O-53-4 %s for a not-signed-in caller passes both release guards and authentication answers 401',
      async (_label, path) => {
        const res = await call(app, path, 'anonymous');
        expect(res.status).toBe(401);
        expect(reached).toEqual(['SupabaseGuard']);
        expect(domainCalls()).toHaveLength(0);
      },
    );
  });
});
