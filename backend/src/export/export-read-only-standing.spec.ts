import {
  CanActivate,
  ExecutionContext,
  type INestApplication,
  type NestInterceptor,
  type Type,
} from '@nestjs/common';
import { APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { CacheService } from '../cache/cache.service';
import { HttpExceptionFilter } from '../common/filters/http-exception.filter';
import { SubscriptionGuard } from '../common/guards/subscription.guard';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseService } from '../supabase/supabase.service';
import { EntitlementsService } from '../entitlements/entitlements.service';
import { SchoolReadOnlyGuard } from '../school-standing/school-read-only.guard';
import {
  SCHOOL_STANDING,
  SchoolStanding,
} from '../school-standing/school-standing.service';
import {
  account,
  now,
  scope,
} from '../tenancy-lifecycle/trial-lifecycle.spec-helper';
import { ExportController } from './export.controller';
import { ExportStudentsController } from './export-students.controller';
import { ExportGradesController } from './export-grades.controller';
import { ExportLifecycleGuard } from './export-lifecycle-guard';
import { DataExportService } from './export.service';
import { ApiCohortExportController } from './api-cohort-export.controller';
import { ApiCohortExportLifecycleController } from './api-cohort-export-lifecycle.controller';
import { ProviderDataExchangeController } from './provider-data-exchange.controller';
import { CohortExportService } from './cohort-export.service';
import { cohortExportCapability } from '../common/capabilities/api-cohort-export.capabilities';
import { gatherGateFacts } from '../queues/job-gate.helper';
import { QUEUE_NAMES } from '../queues/queue.constants';
import { ReportCardsController } from '../academic/report-cards/report-cards.controller';
import { BackupController } from '../backup/backup.controller';
import { BackupProfileGuard } from '../backup/backup-profile.guard';
import { GdprController } from '../gdpr/gdpr.controller';
import { FinanceAdjustmentsAdmissionGuard } from '../finance-adjustments/finance-adjustments-admission.guard';
import { FinanceLedgerReportsController } from '../finance-adjustments/finance-ledger-reports.controller';
import { SecurityAuditController } from '../audit/security-audit.controller';
import { AlumniDirectoryMentorshipController } from '../alumni/alumni-directory-mentorship.controller';
import { AlumniDmOperationGuard } from '../alumni/alumni-dm-operation.guard';
import { ReportTemplatesController } from '../analytics/report-templates.controller';

const SCHOOL_B = '22222222-2222-4222-8222-2222222222bb';
const TENANT_B = '11111111-1111-4111-8111-1111111111bb';
const ACTOR = '99999999-9999-4999-8999-999999999999';
const ID = '88888888-8888-4888-8888-888888888888';

/** Stands for BFF intake: the principal is server state. */
class PrincipalGuard implements CanActivate {
  static tenant = scope.tenantId;
  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<Record<string, unknown>>();
    req.user = { sub: ACTOR, id: ACTOR, tenant_id: PrincipalGuard.tenant };
    req.userRoles = ['admin'];
    req.authorizedRoles = ['admin'];
    req.organizationScope = {
      tenantWide: false,
      organizationIds: [scope.schoolId],
    };
    return true;
  }
}

/** Grants the export authority OWNER-EXPORT-001 has not decided, so that only
 * the plan and subscription checks are under test. The served runtime keeps
 * the real guard (see the last describe block). */
const grantedLifecycle: CanActivate = {
  canActivate(context: ExecutionContext) {
    const req = context.switchToHttp().getRequest<{
      path: string;
      exportLifecycle?: unknown;
    }>();
    const dataset = req.path.includes('grades')
      ? 'grades'
      : req.path.includes('staff')
        ? 'staff'
        : 'students';
    req.exportLifecycle = {
      dataset,
      purpose: 'statutory_return',
      recipientId: ID,
      organizationId: scope.schoolId,
      columns: ['admission_number'],
    };
    return true;
  },
};

/** The feature 18 routes are dark; its own admission is not under test. */
const financePrincipal: CanActivate = {
  canActivate(context: ExecutionContext) {
    const req = context.switchToHttp().getRequest<Record<string, unknown>>();
    req.financeAdjustmentsPrincipal = { tenantId: PrincipalGuard.tenant };
    return true;
  },
};

let admittedHandlers = 0;
const countAdmitted: NestInterceptor = {
  intercept(_context, next) {
    admittedHandlers += 1;
    return next.handle();
  },
};

const reached: string[] = [];
const filters: [string, unknown][] = [];

function recording(token: unknown): object {
  const name = typeof token === 'function' ? token.name : String(token);
  const target: Record<string | symbol, unknown> = {};
  return new Proxy(target, {
    get(_t, key) {
      if (key === 'then' || typeof key === 'symbol') return undefined;
      if (key.startsWith('on') || key === 'constructor') return undefined;
      return (target[key] ??= jest.fn(() => {
        reached.push(`${name}.${key}`);
        return Promise.resolve({ data: 'x', mimeType: 'text/csv' });
      }));
    },
  });
}

/** Every Supabase filter is recorded; every read answers an empty page. */
function supabaseFake() {
  const chain: object = new Proxy(
    {},
    {
      get(_t, key) {
        if (key === 'then')
          return (done: (v: unknown) => unknown) =>
            done({ data: [], error: null });
        return (...args: unknown[]) => {
          if (key === 'eq') filters.push([String(args[0]), args[1]]);
          return chain;
        };
      },
    },
  );
  return { getClient: () => chain };
}

let row = account();
let at = row.endsAt;
const prisma = {
  $queryRaw: (statement: { text?: string; values: unknown[] }) => {
    const known = statement.values.includes(scope.tenantId);
    if (String(statement.text).includes('SELECT school_id'))
      return Promise.resolve(known ? [{ school_id: scope.schoolId }] : []);
    return Promise.resolve(known ? [row] : []);
  },
  tenant_subscription: { findUnique: jest.fn().mockResolvedValue(null) },
  profiles: { findUnique: jest.fn().mockResolvedValue(null) },
};
const entitlements = {
  getTenantEntitlements: jest.fn().mockResolvedValue([]),
  logEntitlementDenial: jest.fn().mockResolvedValue(undefined),
};
const students = {
  exportStudents: jest.fn(() =>
    Promise.resolve({
      data: 'admission_number\n',
      mimeType: 'text/csv',
      extension: 'csv',
    }),
  ),
  exportGrades: jest.fn(() =>
    Promise.resolve({
      data: 'grade\n',
      mimeType: 'text/csv',
      extension: 'csv',
    }),
  ),
};

const CONTROLLERS: Type[] = [
  ExportController,
  ExportStudentsController,
  ExportGradesController,
  ApiCohortExportController,
  ApiCohortExportLifecycleController,
  ProviderDataExchangeController,
  ReportCardsController,
  BackupController,
  GdprController,
  FinanceLedgerReportsController,
  SecurityAuditController,
  AlumniDirectoryMentorshipController,
  ReportTemplatesController,
];

async function exportApp(servedAuthority = false): Promise<INestApplication> {
  const standing = new SchoolStanding(
    prisma as never,
    { assertPractice: () => undefined },
    { now: () => at },
  );
  let builder = Test.createTestingModule({
    controllers: CONTROLLERS,
    providers: [
      { provide: PrismaService, useValue: prisma },
      { provide: CacheService, useValue: { isAvailable: () => false } },
      { provide: SCHOOL_STANDING, useValue: standing },
      { provide: EntitlementsService, useValue: entitlements },
      { provide: SupabaseService, useValue: supabaseFake() },
      { provide: DataExportService, useValue: students },
      { provide: APP_GUARD, useClass: PrincipalGuard },
      { provide: APP_GUARD, useClass: SchoolReadOnlyGuard },
      { provide: APP_GUARD, useClass: SubscriptionGuard },
      { provide: APP_INTERCEPTOR, useValue: countAdmitted },
    ],
  }).useMocker(recording);
  for (const guard of [
    SupabaseGuard,
    RolesGuard,
    BackupProfileGuard,
    AlumniDmOperationGuard,
  ])
    builder = builder
      .overrideGuard(guard)
      .useValue({ canActivate: () => true });
  builder = builder
    .overrideGuard(FinanceAdjustmentsAdmissionGuard)
    .useValue(financePrincipal);
  if (!servedAuthority)
    builder = builder
      .overrideGuard(ExportLifecycleGuard)
      .useValue(grantedLifecycle);
  const module = await builder.compile();
  const app = module.createNestApplication();
  app.useGlobalFilters(new HttpExceptionFilter());
  await app.init();
  return app;
}

type Route = readonly [method: 'get' | 'post', path: string];

/** Every export route the portal offers a school administrator. */
const EXPORT_ROUTES: readonly Route[] = [
  ['get', '/export/students/csv'],
  ['get', '/export/students/json'],
  ['get', '/export/staff/json'],
  ['get', '/export/grades/csv'],
  ['get', `/report-cards/class/${ID}/bulk?termId=${ID}`],
  ['post', '/exports'],
  ['get', '/exports'],
  ['get', `/exports/${ID}`],
  ['post', `/exports/${ID}/retrievals`],
  ['get', `/exports/${ID}/content?retrieval_id=${ID}`],
  ['post', '/backup/export'],
  ['post', '/gdpr/data-export'],
  ['post', '/finance/exports'],
  ['post', '/audit-logs/exports'],
  ['post', '/exchange/export-snapshots'],
  ['post', '/alumni/directory/exports'],
];

/** Writes beside the export routes. Read-only refuses every one. */
const WRITE_ROUTES: readonly (readonly ['post', string])[] = [
  ['post', `/exports/${ID}/cancel`],
  ['post', `/exports/${ID}/revoke`],
  ['post', '/backup/restore'],
  ['post', '/gdpr/data-erasure'],
  ['post', `/finance/exports/${ID}/revoke`],
  ['post', '/exchange/submissions'],
  ['post', '/reports/templates'],
];

describe('INV-AUTHZ-558 a read-only school exports its own data', () => {
  let app: INestApplication;
  const call = (verb: 'get' | 'post', path: string) =>
    request(app.getHttpServer())[verb](path).send({});

  beforeAll(async () => {
    app = await exportApp();
  });
  afterAll(() => app.close());
  beforeEach(() => {
    row = account();
    at = row.endsAt;
    PrincipalGuard.tenant = scope.tenantId;
    admittedHandlers = 0;
    reached.length = 0;
    filters.length = 0;
    students.exportStudents.mockClear();
  });

  it.each(EXPORT_ROUTES)(
    '%s %s passes every guard for a trial-expired school',
    async (verb, path) => {
      const response = await call(verb, path);
      // The interceptor runs only after every guard admitted the request.
      expect([admittedHandlers, response.body?.error?.code]).toEqual([
        1,
        expect.not.stringMatching(/SUBSCRIPTION|ENTITLED/),
      ]);
    },
  );

  it('keeps the student export to the caller tenant and granted school', async () => {
    await call(
      'get',
      `/export/students/csv?tenantId=${TENANT_B}&organizationId=${SCHOOL_B}`,
    ).expect(200);
    expect(filters).toEqual([
      ['tenant_id', scope.tenantId],
      ['organization_id', scope.schoolId],
    ]);
  });

  it('gives another tenant without a trial no exemption from this one', async () => {
    PrincipalGuard.tenant = TENANT_B;
    for (const path of ['/export/students/csv', '/exports']) {
      const refused = await call('get', path).expect(402);
      expect(refused.body.error.code).toBe('SUBSCRIPTION.INACTIVE');
    }
    expect(students.exportStudents).not.toHaveBeenCalled();
    expect(filters).toEqual([]);
  });

  it('widens no entitlement during the trial', async () => {
    at = now;
    const refused = await call('get', '/export/students/csv').expect(403);
    expect(refused.body.error.code).toBe('FEATURE_NOT_ENTITLED');
  });

  it('widens no entitlement on a route that is not a data export', async () => {
    const refused = await call('get', '/reports/templates').expect(403);
    expect(refused.body.error.code).toBe('FEATURE_NOT_ENTITLED');
  });

  it('exports nothing for a restricted school', async () => {
    row = account({ tenantStatus: 'suspended' });
    for (const [verb, path] of [
      ['get', '/export/students/csv'],
      ['post', '/exports'],
    ] as const)
      await call(verb, path).expect(402);
  });

  it.each(WRITE_ROUTES)('%s %s stays refused', async (verb, path) => {
    const refused = await call(verb, path).expect(402);
    expect(refused.body.error.code).toBe('SUBSCRIPTION.INACTIVE');
    expect(reached).toEqual([]);
  });
});

describe('INV-AUTHZ-558 export authority is unchanged for a read-only school', () => {
  let app: INestApplication;
  const audit = jest.fn().mockResolvedValue({});

  beforeAll(async () => {
    Object.assign(prisma, { audit_logs: { create: audit } });
    app = await exportApp(true);
  });
  afterAll(() => app.close());
  beforeEach(() => {
    row = account();
    at = row.endsAt;
    PrincipalGuard.tenant = scope.tenantId;
  });

  const query = `?purpose=statutory_return&recipient_id=${ID}`;
  it.each([
    `/export/students/csv${query}`,
    `/export/students/json${query}`,
    `/export/staff/json${query}`,
    `/export/grades/csv${query}`,
  ])(
    'the real lifecycle guard refuses %s by capability, not by billing',
    async (path) => {
      const refused = await request(app.getHttpServer()).get(path).expect(403);
      expect(refused.body.error.code).toBe('EXPORT.CAPABILITY.REQUIRED');
    },
  );

  it('refuses an export of another school of the same tenant', async () => {
    const created = jest.fn();
    const service = new CohortExportService(
      { export_jobs: { create: created } } as never,
      { forPurpose: () => null },
      {
        [cohortExportCapability('ADMINISTRATIVE_REPORT', 'REQUEST')]: ['admin'],
      },
    );
    await expect(
      service.request(
        {
          tenantId: scope.tenantId,
          actorId: ACTOR,
          roles: ['admin'],
          scope: { tenantWide: false, organizationIds: [scope.schoolId] },
        },
        {
          purpose: 'ADMINISTRATIVE_REPORT',
          organization_id: SCHOOL_B,
        } as never,
      ),
    ).rejects.toMatchObject({ response: { code: 'EXPORT.NOT_FOUND' } });
    expect(created).not.toHaveBeenCalled();
  });
});

describe('INV-AUTHZ-558 the queued report export of a read-only school', () => {
  const open = async (queue: string, when: Date, tenant = scope.tenantId) => {
    row = account();
    const facts = await gatherGateFacts(
      {
        ...prisma,
        tenants: { findFirst: () => Promise.resolve({ id: tenant }) },
      } as never,
      {
        id: ID,
        queue,
        tenant_id: tenant,
        organization_id: null,
        actor_user_id: null,
      },
      when,
    );
    return facts.entitlementOpen;
  };

  it('is not blocked for the missing subscription after the trial', async () => {
    await expect(open(QUEUE_NAMES.REPORT, account().endsAt)).resolves.toBe(
      true,
    );
  });

  it('opens no other queue, no active trial and no other tenant', async () => {
    const ended = account().endsAt;
    await expect(open(QUEUE_NAMES.EMAIL, ended)).resolves.toBe(false);
    await expect(open(QUEUE_NAMES.IMPORT, ended)).resolves.toBe(false);
    await expect(open(QUEUE_NAMES.REPORT, now)).resolves.toBe(false);
    await expect(open(QUEUE_NAMES.REPORT, ended, TENANT_B)).resolves.toBe(
      false,
    );
  });
});
