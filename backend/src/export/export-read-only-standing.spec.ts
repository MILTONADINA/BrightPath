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
  day,
  now,
  scope,
} from '../tenancy-lifecycle/trial-lifecycle.spec-helper';
import {
  trialAccessAt,
  type TrialAccess,
  type TrialAccount,
} from '../tenancy-lifecycle/trial-lifecycle-state.helper';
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

  const paidUntil = new Date(now.getTime() + 90 * day);
  const paidAccount = (subscriptionStatus: string) =>
    account({
      subscriptionStatus,
      paidStartsAt: now,
      paidEndsAt: paidUntil,
    });
  interface Standing {
    record: () => TrialAccount;
    instant: () => Date;
    /** What the tenant's own subscription row says in this standing. */
    subscription: string | null;
    exports: boolean;
  }
  /** One per value of the standing type; a new value does not compile. */
  const STANDINGS: Record<TrialAccess['mode'], Standing> = {
    trial: {
      record: () => account(),
      instant: () => now,
      subscription: null,
      exports: true,
    },
    read_only: {
      record: () => account(),
      instant: () => account().endsAt,
      subscription: null,
      exports: true,
    },
    paid: {
      record: () => paidAccount('active'),
      instant: () => new Date(now.getTime() + day),
      subscription: 'active',
      exports: true,
    },
    grace: {
      record: () => paidAccount('past_due'),
      instant: () => new Date(paidUntil.getTime() + day),
      subscription: 'past_due',
      exports: true,
    },
    // A suspended tenant is a lifecycle restriction, not a plan standing:
    // INV-AUTHZ-558 gives it no exemption.
    restricted: {
      record: () => account({ tenantStatus: 'suspended' }),
      instant: () => now,
      subscription: null,
      exports: false,
    },
  };
  const modes = Object.keys(STANDINGS) as TrialAccess['mode'][];

  it('AC6: a school exports its own data in every standing except restricted', () => {
    expect(modes.filter((mode) => !STANDINGS[mode].exports)).toEqual([
      'restricted',
    ]);
    expect(modes.filter((mode) => STANDINGS[mode].exports).sort()).toEqual([
      'grace',
      'paid',
      'read_only',
      'trial',
    ]);
  });

  describe.each(modes)('for a school whose standing is %s', (mode) => {
    const standing = STANDINGS[mode];
    // A tenant row per request keeps one standing from caching into another.
    let own: INestApplication;
    const ask = (verb: 'get' | 'post', path: string) =>
      request(own.getHttpServer())[verb](path).send({});

    beforeAll(async () => {
      own = await exportApp();
    });
    afterAll(() => own.close());
    beforeEach(() => {
      row = standing.record();
      at = standing.instant();
      prisma.tenant_subscription.findUnique.mockResolvedValue(
        standing.subscription
          ? { status: standing.subscription, current_period_end: paidUntil }
          : null,
      );
    });
    afterEach(() => {
      prisma.tenant_subscription.findUnique.mockResolvedValue(null);
    });

    it('is that standing', () => {
      expect(trialAccessAt(row, at).mode).toBe(mode);
    });

    if (!standing.exports) {
      it.each(EXPORT_ROUTES)('%s %s is refused', async (verb, path) => {
        const refused = await ask(verb, path);
        expect([admittedHandlers, refused.body?.error?.code]).toEqual([
          0,
          'SUBSCRIPTION.INACTIVE',
        ]);
      });
      return;
    }

    it.each(EXPORT_ROUTES)('%s %s passes every guard', async (verb, path) => {
      const response = await ask(verb, path);
      // The interceptor runs only after every guard admitted the request.
      expect([admittedHandlers, response.body?.error?.code]).toEqual([
        1,
        expect.not.stringMatching(/SUBSCRIPTION|ENTITLED/),
      ]);
    });

    it('returns the own-school data and reads no other school', async () => {
      const response = await ask(
        'get',
        `/export/students/csv?tenantId=${TENANT_B}&organizationId=${SCHOOL_B}`,
      ).expect(200);
      expect(response.text).toBe('admission_number\n');
      expect(filters).toEqual([
        ['tenant_id', scope.tenantId],
        ['organization_id', scope.schoolId],
      ]);
    });
  });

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

  it('asks no plan of a paid tenant that has no trial record', async () => {
    // A tenant of its own: a refused status is cached between requests.
    PrincipalGuard.tenant = '11111111-1111-4111-8111-1111111111cc';
    prisma.tenant_subscription.findUnique.mockResolvedValueOnce({
      status: 'active',
      current_period_end: null,
    });
    entitlements.getTenantEntitlements.mockClear();
    await call('get', '/export/students/csv').expect(200);
    expect(entitlements.getTenantEntitlements).not.toHaveBeenCalled();
  });

  it('never asks the plan about a school data export', async () => {
    entitlements.getTenantEntitlements.mockClear();
    at = now;
    await call('get', '/export/students/csv').expect(200);
    expect(entitlements.getTenantEntitlements).not.toHaveBeenCalled();
  });

  it('widens no entitlement on a route that is not a data export', async () => {
    const refused = await call('get', '/reports/templates').expect(403);
    expect(refused.body.error.code).toBe('FEATURE_NOT_ENTITLED');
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
