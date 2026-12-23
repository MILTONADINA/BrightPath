import { randomUUID } from 'node:crypto';
import { Test } from '@nestjs/testing';
import { APP_GUARD } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import type { Type } from '@nestjs/common';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { UniversityLifecyclesModule } from './university-lifecycles.module';
import { UniversityResearchPoliciesController } from './university-research-policies.controller';
import { UniversityRegistrationPoliciesController } from './university-registration-policies.controller';
import { universityTestRequest } from './university-test-context.spec-helper';
import { asPrisma, asTx } from '../common/testing/prisma-double.spec-helper';
import {
  matches,
  type Tables,
  type Row,
} from './university-tertiary-prisma.spec-helper';
import { HttpExceptionFilter } from '../common/filters/http-exception.filter';
import { ReleaseAdmissionGuard } from '../common/guards/release-admission.guard';
import { ReleaseOperationGuard } from '../common/guards/release-operation.guard';
import { ReleaseDisableStateService } from '../release-control/release-disable-state.service';
import { ReleaseCatalogueGateService } from '../release-catalogue/release-catalogue-gate.service';
import { ReleaseCatalogueAdmissionService } from '../release-catalogue/release-catalogue-admission.service';
import { RELEASE_CATALOGUE_ENTRIES_TOKEN } from '../release-catalogue/release-catalogue.tokens';
import { RELEASE_CATALOGUE_ENTRIES } from '../release-catalogue/release-catalogue.entries';
import { ReleaseAuthorityFenceInterceptor } from '../release-authority/release-authority-fence.interceptor';
import {
  attachSchoolSnapshot,
  type SignedReleaseGate,
} from '../boarding/release-gate.spec-helper';

export const ids = {
  tenant: '10000000-0000-4000-8000-000000000001',
  foreign: '10000000-0000-4000-8000-000000000002',
  school: '20000000-0000-4000-8000-000000000001',
  sibling: '20000000-0000-4000-8000-000000000002',
  author: '30000000-0000-4000-8000-000000000001',
  publisher: '30000000-0000-4000-8000-000000000002',
  issuer: '30000000-0000-4000-8000-000000000003',
  programme: '40000000-0000-4000-8000-000000000001',
};
export const registrationValues = {
  workload: { max_courses: 3, max_credit_hundredths: 900 },
  section: { mode: 'learner_choice' },
  browse: { categories: ['chosen-category'] },
  waitlist: { offer_expiry_hours: 7 },
  registration: { load_limits: { credit: 700 }, accommodation_authority: null },
  late_transition: {
    transition_kinds: ['drop'],
    academic_notation: null,
    notice_decision_required: true,
    refund_decision_required: false,
  },
};
function predicate(row: Row, where: Row): boolean {
  return Object.entries(where).every(([name, value]) => {
    if (name === 'AND' || name === 'OR') {
      if (!Array.isArray(value))
        throw new Error('Invalid logical fixture predicate');
      const result = value.map((part: Row) => predicate(row, part));
      return name === 'AND' ? result.every(Boolean) : result.some(Boolean);
    }
    if (value && typeof value === 'object' && 'is' in value)
      return predicate(row[name] as Row, value.is as Row);
    if (value && typeof value === 'object' && 'equals' in value)
      return JSON.stringify(row[name]) === JSON.stringify(value.equals);
    return matches(row, { [name]: value });
  });
}
export function lifecycleDatabase() {
  const tables: Tables = {
    organizations: [
      {
        id: ids.school,
        tenant_id: ids.tenant,
        type: 'school',
        is_active: true,
        archived_at: null,
      },
    ],
    profiles: [ids.author, ids.publisher, ids.issuer].map((id) => ({
      id,
      tenant_id: ids.tenant,
      status: 'active',
      archived_at: null,
    })),
    // The approver adapter requires membership of exactly this school (FR-022).
    user_roles: [ids.author, ids.publisher, ids.issuer].map((user_id) => ({
      id: randomUUID(),
      tenant_id: ids.tenant,
      organization_id: ids.school,
      user_id,
    })),
    programs: [
      {
        id: ids.programme,
        tenant_id: ids.tenant,
        organization_id: ids.school,
        is_active: true,
      },
    ],
    tertiary_programme_versions: [
      {
        id: ids.programme,
        tenant_id: ids.tenant,
        organization_id: ids.school,
        programme_key: 'programme-one',
      },
    ],
  };
  const cache = new Map<string, ReturnType<typeof model>>();
  // What PostgreSQL would report for the open transaction.
  let isolation = 'read committed';
  /** Runs when the school grant lock is taken: a writer that committed while
   * this transaction waited for the lock. */
  const locked: { run: () => void } = { run: () => undefined };
  const isolationName: Record<string, string> = {
    Serializable: 'serializable',
    RepeatableRead: 'repeatable read',
    ReadCommitted: 'read committed',
  };
  const model = (name: string) => {
    const select = ({
      where = {},
      orderBy,
      take,
    }: {
      where?: Row;
      orderBy?: Row;
      take?: number;
    }) => {
      const rows = (tables[name] ?? []).filter((row) => predicate(row, where));
      if (orderBy) {
        const column = Object.keys(orderBy)[0];
        rows.sort((a, b) => Number(b[column]) - Number(a[column]));
      }
      return rows.slice(0, take ?? rows.length);
    };
    return {
      findFirst: jest.fn(
        (args: { where?: Row; orderBy?: Row; take?: number }) =>
          Promise.resolve(select(args)[0] ?? null),
      ),
      findMany: jest.fn((args: { where?: Row; orderBy?: Row; take?: number }) =>
        Promise.resolve(select(args)),
      ),
      create: jest.fn(({ data }: { data: Row }) => {
        const row = { id: randomUUID(), created_at: new Date(), ...data };
        (tables[name] ??= []).push(row);
        return Promise.resolve(row);
      }),
    };
  };
  const query = jest.fn(
    (
      statement: TemplateStringsArray | { sql: string },
      tenant?: string,
      school?: string,
      programme?: string,
    ) =>
      // A composed statement is the approver adapter's database clock read.
      'sql' in statement
        ? Promise.resolve([{ epoch_ms: Date.now(), isolation }])
        : Promise.resolve(
            tables.programs.filter(
              (row) =>
                row.tenant_id === tenant &&
                row.organization_id === school &&
                row.id === programme,
            ),
          ),
  );
  const db = new Proxy(
    {},
    {
      get: (_target, name: string) => {
        if (name === 'then') return undefined;
        if (name === '$executeRaw')
          return () => {
            locked.run();
            return Promise.resolve(1);
          };
        if (name === '$queryRaw') return query;
        if (name === '$transaction')
          return async (
            run: (tx: ReturnType<typeof asTx>) => Promise<unknown>,
            options?: { isolationLevel?: string },
          ) => {
            isolation =
              isolationName[options?.isolationLevel ?? 'ReadCommitted'];
            const snapshot = structuredClone(tables);
            try {
              return await run(asTx(db));
            } catch (error) {
              for (const key of Object.keys(tables)) delete tables[key];
              Object.assign(tables, snapshot);
              throw error;
            }
          };
        if (!cache.has(name)) cache.set(name, model(name));
        return cache.get(name);
      },
    },
  );
  function nominate(family: string, personId = ids.publisher) {
    (tables.access_grants ??= []).push({
      id: randomUUID(),
      tenant_id: ids.tenant,
      organization_id: ids.school,
      principal_id: personId,
      granted_by: ids.issuer,
      scope_kind: 'SCHOOL',
      status: 'ACTIVE',
      role: null,
      delegable: false,
      mfa_condition: 'NONE',
      operations: [`school.named_approver.${family}`],
      effective_from: new Date('2000-01-01Z'),
      effective_to: null,
    });
  }
  return { tables, prisma: asPrisma(db), nominate, query, locked };
}
export async function lifecycleApp(
  release = false,
  extraControllers: Type<unknown>[] = [],
  /** The production error filter; without it a test reads the raw exception. */
  filtered = false,
  /** The real authority gate over a signed test manifest, both stages. */
  gate?: SignedReleaseGate,
) {
  const db = lifecycleDatabase();
  const admission = { admittedOperationIds: jest.fn() };
  const module = await Test.createTestingModule({
    imports: [UniversityLifecyclesModule],
    controllers: [
      UniversityResearchPoliciesController,
      UniversityRegistrationPoliciesController,
      ...extraControllers,
    ],
    providers: release
      ? [
          // The application's order (app.module.ts): admission, then operation.
          // A listed route defers past the second guard.
          { provide: APP_GUARD, useClass: ReleaseAdmissionGuard },
          { provide: APP_GUARD, useClass: ReleaseOperationGuard },
          {
            provide: ReleaseDisableStateService,
            useValue: { isDisabledFresh: jest.fn().mockResolvedValue(false) },
          },
          ReleaseCatalogueGateService,
          {
            provide: RELEASE_CATALOGUE_ENTRIES_TOKEN,
            useValue: RELEASE_CATALOGUE_ENTRIES,
          },
          { provide: ReleaseCatalogueAdmissionService, useValue: admission },
          ...(gate?.providers ?? []),
        ]
      : [],
  })
    .overrideProvider(PrismaService)
    .useValue(db.prisma)
    .overrideGuard(SupabaseGuard)
    .useValue({ canActivate: () => true })
    .overrideGuard(RolesGuard)
    .useValue({ canActivate: () => true })
    .compile();
  const app = module.createNestApplication();
  app.use(
    (
      req: { headers: Record<string, string | undefined> },
      _res: unknown,
      next: () => void,
    ) => {
      const tenant = req.headers['x-test-tenant'] ?? ids.tenant;
      const actor = req.headers['x-test-actor'] ?? ids.author;
      Object.assign(
        req,
        universityTestRequest(
          tenant,
          actor,
          req.headers['x-test-role'] ?? 'admin',
          ids.school,
        ),
      );
      if (gate) attachSchoolSnapshot(req, actor, tenant, ids.school);
      next();
    },
  );
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  if (filtered) app.useGlobalFilters(new HttpExceptionFilter());
  if (gate) {
    // The gate reads the application's literal bindings, prefix included.
    app.setGlobalPrefix('api/v1');
    app.useGlobalInterceptors(module.get(ReleaseAuthorityFenceInterceptor));
  }
  await app.init();
  return { app, module, db, admission };
}
