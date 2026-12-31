import {
  CanActivate,
  ExecutionContext,
  type INestApplication,
  type NestInterceptor,
  type Type,
} from '@nestjs/common';
import { APP_GUARD, APP_INTERCEPTOR, Reflector } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { SupabaseGuard } from '../auth/supabase.guard';
import { buildRequestAuthorizationSnapshot } from '../auth/request-authorization-snapshot.helper';
import { CacheService } from '../cache/cache.service';
import { HttpExceptionFilter } from '../common/filters/http-exception.filter';
import { SubscriptionGuard } from '../common/guards/subscription.guard';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseService } from '../supabase/supabase.service';
import { EntitlementsService } from '../entitlements/entitlements.service';
import { FeatureEntitlementGuard } from '../entitlements/feature-entitlement.guard';
import {
  ALUMNI_DM_ENABLED_OPERATIONS,
  DEFAULT_ALUMNI_DM_ENABLED_OPERATIONS,
} from '../alumni/alumni-dm-operations';
import { RELEASE_ADMISSION_SET } from '../release-authority/release-admission-set.provider';
import { EMPTY_RELEASE_ADMISSION } from '../release-authority/staging-boot-policy.loader';
import {
  FOUNDER,
  founderReads,
  founderStore,
  type FounderStore,
} from './export-founder-holder.spec-helper';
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
import { DataExportService } from './export.service';
import { ApiCohortExportController } from './api-cohort-export.controller';
import { ApiCohortExportLifecycleController } from './api-cohort-export-lifecycle.controller';
import { ProviderDataExchangeController } from './provider-data-exchange.controller';
import { CohortExportService } from './cohort-export.service';
import { cohortExportCapability } from '../common/capabilities/api-cohort-export.capabilities';
import { BackupController } from '../backup/backup.controller';
import { GdprController } from '../gdpr/gdpr.controller';
import { FinanceLedgerReportsController } from '../finance-adjustments/finance-ledger-reports.controller';
import { SecurityAuditController } from '../audit/security-audit.controller';
import { AlumniDirectoryMentorshipController } from '../alumni/alumni-directory-mentorship.controller';
import { ReportTemplatesController } from '../analytics/report-templates.controller';

const SCHOOL_B = '22222222-2222-4222-8222-2222222222bb';
const TENANT_B = '11111111-1111-4111-8111-1111111111bb';
const ACTOR = FOUNDER;
const ID = '88888888-8888-4888-8888-888888888888';

/** Stands for SupabaseGuard: it supplies the session and no authority. */
class PrincipalGuard implements CanActivate {
  static tenant = scope.tenantId;
  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<Record<string, unknown>>();
    req.user = { sub: ACTOR, id: ACTOR, tenant_id: PrincipalGuard.tenant };
    return true;
  }
}

let holder: FounderStore;
beforeAll(async () => {
  holder = await founderStore();
});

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
  ...founderReads(() => holder),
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

/** The served guard chain: only SupabaseGuard (the session) is stood in. */
async function exportApp(): Promise<INestApplication> {
  const standing = new SchoolStanding(
    prisma as never,
    { assertPractice: () => undefined },
    { now: () => at },
  );
  const module = await Test.createTestingModule({
    controllers: CONTROLLERS,
    providers: [
      { provide: PrismaService, useValue: prisma },
      { provide: CacheService, useValue: { isAvailable: () => false } },
      { provide: SCHOOL_STANDING, useValue: standing },
      { provide: EntitlementsService, useValue: entitlements },
      { provide: SupabaseService, useValue: supabaseFake() },
      { provide: DataExportService, useValue: students },
      { provide: RELEASE_ADMISSION_SET, useValue: EMPTY_RELEASE_ADMISSION },
      {
        provide: ALUMNI_DM_ENABLED_OPERATIONS,
        useValue: DEFAULT_ALUMNI_DM_ENABLED_OPERATIONS,
      },
      { provide: APP_GUARD, useClass: PrincipalGuard },
      { provide: APP_GUARD, useClass: SchoolReadOnlyGuard },
      { provide: APP_GUARD, useClass: SubscriptionGuard },
      { provide: APP_INTERCEPTOR, useValue: countAdmitted },
    ],
  })
    .useMocker(recording)
    .overrideGuard(SupabaseGuard)
    .useValue({ canActivate: () => true })
    .compile();
  const app = module.createNestApplication();
  app.useGlobalFilters(new HttpExceptionFilter());
  await app.init();
  return app;
}

type Route = readonly [method: 'get' | 'post', path: string];

/** The founder holds a grant and no user_roles row: RolesGuard refuses. */
const NO_ROLE = [403, 'OPERATION.NOT_PERMITTED'] as const;
/** The release profile admits none of these operations to anyone. */
const DARK = [404, 'RELEASE.OPERATION.DISABLED'] as const;

/** Every export route the portal offers a school administrator, with the
 * authorization refusal the owner of record gets on it today. */
const EXPORT_ROUTES: readonly (readonly [...Route, number, string])[] = [
  ['get', '/export/students/csv', ...NO_ROLE],
  ['get', '/export/students/json', ...NO_ROLE],
  ['get', '/export/staff/json', ...NO_ROLE],
  ['get', '/export/grades/csv', ...NO_ROLE],
  ['post', '/exports', ...NO_ROLE],
  ['get', '/exports', ...NO_ROLE],
  ['get', `/exports/${ID}`, ...NO_ROLE],
  ['post', `/exports/${ID}/retrievals`, ...NO_ROLE],
  ['get', `/exports/${ID}/content?retrieval_id=${ID}`, ...NO_ROLE],
  ['post', '/backup/export', ...DARK],
  ['post', '/gdpr/data-export', ...NO_ROLE],
  ['post', '/finance/exports', ...DARK],
  ['post', '/audit-logs/exports', ...NO_ROLE],
  ['post', '/exchange/export-snapshots', ...NO_ROLE],
  ['post', '/alumni/directory/exports', ...DARK],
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

describe('INV-AUTHZ-558 billing and standing only: no export is admitted (export NOT_PROVEN)', () => {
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

  it('the owner of record is a stored grant with no user_roles row', async () => {
    expect(holder.user_roles).toEqual([]);
    // One role grant; sign-up also writes the founder's named set-up grants
    // (feature 30), each of them that person's, in that tenant, with no role.
    expect(holder.access_grants.filter((grant) => grant.role)).toEqual([
      expect.objectContaining({
        tenant_id: scope.tenantId,
        principal_id: ACTOR,
        role: 'school_administrator',
      }),
    ]);
    for (const grant of holder.access_grants) {
      expect(grant).toMatchObject({
        tenant_id: scope.tenantId,
        principal_id: ACTOR,
      });
    }
    const snapshot = await buildRequestAuthorizationSnapshot(prisma as never, {
      subjectId: ACTOR,
      sessionId: null,
    });
    expect([snapshot.principalTenantId, snapshot.roleRows]).toEqual([
      scope.tenantId,
      [],
    ]);
    expect(snapshot.mfa.grantRequiresMfa).toBe(true);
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

  it('AC6 (export NOT_PROVEN): only the restricted standing is refused for billing', () => {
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

    it.each(EXPORT_ROUTES)(
      '%s %s is not refused for billing and is not admitted: %i %s',
      async (verb, path, status, code) => {
        const response = await ask(verb, path);
        expect([
          response.status,
          response.body?.error?.code,
          admittedHandlers,
        ]).toEqual([status, code, 0]);
        expect(reached).toEqual([]);
        expect(filters).toEqual([]);
      },
    );

    it('refuses the founder another tenant claim and reads nothing', async () => {
      const refused = await ask(
        'get',
        `/export/students/csv?tenantId=${TENANT_B}&organizationId=${SCHOOL_B}`,
      ).expect(403);
      // The tenant-claim refusal of the real RolesGuard.
      expect(refused.body.error.code).toBe('FORBIDDEN');
      expect(students.exportStudents).not.toHaveBeenCalled();
      expect(filters).toEqual([]);
    });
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

  it('does not admit a paid tenant without a trial record: refused by role, not billing', async () => {
    // A tenant of its own: a refused status is cached between requests.
    PrincipalGuard.tenant = '11111111-1111-4111-8111-1111111111cc';
    prisma.tenant_subscription.findUnique.mockResolvedValueOnce({
      status: 'active',
      current_period_end: null,
    });
    const refused = await call('get', '/export/students/csv').expect(403);
    expect(refused.body.error.code).toBe('OPERATION.NOT_PERMITTED');
  });

  /** FeatureEntitlementGuard alone. It admits nobody to a route. */
  const planCheck = (controller: Type, handler: string) =>
    new FeatureEntitlementGuard(
      new Reflector(),
      entitlements as never,
    ).canActivate({
      getClass: () => controller,
      getHandler: () =>
        (controller.prototype as Record<string, () => void>)[handler],
      switchToHttp: () => ({
        getRequest: () => ({ user: { tenant_id: scope.tenantId } }),
      }),
    } as object as ExecutionContext);

  it('plan guard alone: never asks the plan about a marked export', async () => {
    entitlements.getTenantEntitlements.mockClear();
    await expect(
      planCheck(ExportStudentsController, 'exportStudents'),
    ).resolves.toBe(true);
    expect(entitlements.getTenantEntitlements).not.toHaveBeenCalled();
  });

  it('plan guard alone: keeps the entitlement on a route that is not a data export', async () => {
    await expect(
      planCheck(ReportTemplatesController, 'getReportTemplates'),
    ).rejects.toMatchObject({ response: { code: 'FEATURE_NOT_ENTITLED' } });
  });

  it.each(WRITE_ROUTES)('%s %s stays refused', async (verb, path) => {
    const refused = await call(verb, path).expect(402);
    expect(refused.body.error.code).toBe('SUBSCRIPTION.INACTIVE');
    expect(reached).toEqual([]);
  });
});

describe('INV-AUTHZ-558 export authority is unchanged for a read-only school', () => {
  let app: INestApplication;

  beforeAll(async () => {
    app = await exportApp();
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
    'does not admit the founder to %s: refused by role, not by billing',
    async (path) => {
      const refused = await request(app.getHttpServer()).get(path).expect(403);
      expect(refused.body.error.code).toBe('OPERATION.NOT_PERMITTED');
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
