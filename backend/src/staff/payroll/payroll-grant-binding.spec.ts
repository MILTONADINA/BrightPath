/**
 * Feature 29 D29-GRANTS (feature 30 FR-072): the payroll routes are opened by
 * the stored named school grants. The real staff module is booted; only the
 * database, authentication, step-up reader and limit counter are replaced.
 */
import { ExecutionContext, INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { randomUUID } from 'node:crypto';
import request = require('supertest');
import { attachSnapshot } from '../../auth-ceremonies/authorization-snapshot.helper';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { approverOperation } from '../../approver-grants/approver-families';
import { EncryptionService } from '../../common/encryption.service';
import { PrismaModule } from '../../prisma/prisma.module';
import { PrismaService } from '../../prisma/prisma.service';
import { SupabaseService } from '../../supabase/supabase.service';
import { StaffModule } from '../staff.module';
import { memoryPayrollPrisma } from './payroll-memory-prisma.fixture';
import { PAYROLL_PRINCIPAL_COUNTER } from './payroll-principal-limit';
import { PAYROLL_STEP_UP_READER } from './payroll-step-up';
import {
  createRunDto,
  memoryPrincipalCounter,
  ORG,
  OTHER_ORG,
  PAYROLL_ENV,
  seedPayrollStaff,
  testEncryption,
} from './payroll-test-fixture';

const TENANT = '10000000-0000-4000-8000-000000000001';
const OTHER_TENANT = '10000000-0000-4000-8000-000000000002';
const PREPARER = '30000000-0000-4000-8000-000000000001';
const APPROVER = '30000000-0000-4000-8000-000000000002';
const OFFICER = '30000000-0000-4000-8000-000000000003';
const ADMIN = '30000000-0000-4000-8000-000000000004';
const SIBLING_PREPARER = '30000000-0000-4000-8000-000000000005';
const PAST = new Date('2020-01-01T00:00:00Z');

type Row = Record<string, unknown>;

/** Applies the filters the readers send; an unknown operator fails the test. */
function matches(row: Row, where: Row = {}): boolean {
  return Object.entries(where).every(([key, condition]) => {
    if (condition === undefined) return true;
    if (key === 'AND')
      return [condition as Row | Row[]].flat().every((c) => matches(row, c));
    if (key === 'OR') return (condition as Row[]).some((c) => matches(row, c));
    if (key === 'NOT') return !matches(row, condition as Row);
    const value = row[key] ?? null;
    if (
      condition === null ||
      typeof condition !== 'object' ||
      condition instanceof Date
    )
      return value === condition;
    return Object.entries(condition as Row).every(([operator, bound]) => {
      if (operator === 'in') return (bound as unknown[]).includes(value);
      if (operator === 'has') return (value as unknown[]).includes(bound);
      if (operator === 'isEmpty')
        return ((value as unknown[]).length === 0) === bound;
      if (operator === 'equals')
        return JSON.stringify(value) === JSON.stringify(bound);
      if (operator === 'lte') return (value as Date) <= (bound as Date);
      if (operator === 'gt')
        return value !== null && (value as never) > (bound as never);
      if (operator === 'not') return value !== bound;
      if (operator === 'is')
        return value !== null && matches(value as Row, bound as Row);
      throw new Error(`unmodelled operator ${operator}`);
    });
  });
}

function table(rows: Row[] = []) {
  const found = (query: { where?: Row; take?: number; distinct?: string[] }) =>
    rows.filter((row) => matches(row, query.where)).slice(0, query.take);
  return {
    rows,
    findMany: (query: { where?: Row; take?: number }) =>
      Promise.resolve(found(query)),
    findFirst: (query: { where?: Row }) =>
      Promise.resolve(found(query)[0] ?? null),
    findUnique: (query: { where?: Row }) =>
      Promise.resolve(found(query)[0] ?? null),
  };
}

/** The payroll tables plus the grant store of a tenant with two schools. */
function world() {
  const db = memoryPayrollPrisma();
  seedPayrollStaff(db);
  for (const row of db.__tables.staff) row.tenant_id = TENANT;
  db.__tables.staff.push({
    id: randomUUID(),
    tenant_id: TENANT,
    organization_id: OTHER_ORG,
    deleted_at: null,
  });
  const school = (id: string): Row => ({
    id,
    tenant_id: TENANT,
    type: 'school',
    is_active: true,
    archived_at: null,
    schools: { tenant_id: TENANT, is_active: true },
    parent_organization_id: null,
    organizations: null,
  });
  const people = [PREPARER, APPROVER, OFFICER, ADMIN, SIBLING_PREPARER];
  const grants = table();
  const revocations = table();
  Object.assign(db, {
    access_grants: grants,
    access_grant_revocations: revocations,
    access_duty_conflicts: table(),
    platform_grant_revocations: table(),
    organizations: table([school(ORG), school(OTHER_ORG)]),
    profiles: table(
      people.map((id) => ({
        id,
        tenant_id: TENANT,
        status: 'active',
        archived_at: null,
      })),
    ),
    user_roles: table(
      people.map((user_id) => ({
        id: randomUUID(),
        user_id,
        tenant_id: TENANT,
        organization_id: ORG,
      })),
    ),
    $executeRaw: () => Promise.resolve(1),
    $queryRaw: (query: unknown) =>
      Promise.resolve(
        Array.isArray(query)
          ? []
          : [{ epoch_ms: Date.now(), isolation: 'read committed' }],
      ),
  });
  const grant = (principal: string, overrides: Row = {}) => {
    const row: Row = {
      id: randomUUID(),
      tenant_id: TENANT,
      organization_id: ORG,
      scope_kind: 'SCHOOL',
      principal_id: principal,
      role: null,
      operations: [],
      purposes: [],
      delegable: false,
      mfa_condition: 'REQUIRED',
      status: 'ACTIVE',
      effective_from: PAST,
      effective_to: null,
      ...overrides,
    };
    grants.rows.push(row);
    return row;
  };
  // Staff membership: a live staff role grant at the school.
  const member = (principal: string, school = ORG) =>
    grant(principal, {
      organization_id: school,
      role: 'teacher',
      operations: [],
      mfa_condition: 'NONE',
    });
  for (const person of [PREPARER, APPROVER, OFFICER]) member(person);
  member(SIBLING_PREPARER, OTHER_ORG);
  return {
    db,
    grant,
    named: (principal: string, capability: string, overrides: Row = {}) =>
      grant(principal, { operations: [capability], ...overrides }),
    revoke: (row: Row) =>
      revocations.rows.push({
        tenant_id: row.tenant_id,
        organization_id: row.organization_id,
        grant_id: row.id,
      }),
  };
}

type World = ReturnType<typeof world>;

async function boot(w: World): Promise<INestApplication> {
  const module = await Test.createTestingModule({
    imports: [
      ConfigModule.forRoot({ isGlobal: true, ignoreEnvFile: true }),
      PrismaModule,
      StaffModule,
    ],
  })
    .useMocker((token) =>
      token === ConfigService
        ? { get: () => undefined }
        : token === EncryptionService
          ? testEncryption()
          : {},
    )
    .overrideProvider(PrismaService)
    .useValue(w.db)
    .overrideProvider(SupabaseService)
    .useValue({})
    .overrideProvider(PAYROLL_STEP_UP_READER)
    .useValue({
      latestReauthAt: () => Promise.resolve(new Date().toISOString()),
    })
    .overrideProvider(PAYROLL_PRINCIPAL_COUNTER)
    .useValue(memoryPrincipalCounter())
    .overrideGuard(SupabaseGuard)
    .useValue({
      canActivate: (context: ExecutionContext) => {
        const r = context.switchToHttp().getRequest<{
          headers: Record<string, string>;
          user: object;
        }>();
        r.user = {
          sub: r.headers['x-principal'],
          tenant_id: TENANT,
          sessionId: 'session-under-test',
          actorSub: r.headers['x-impersonator'],
        };
        attachSnapshot(r, {
          assurance: r.headers['x-assurance'] ?? 'aal2',
        } as Parameters<typeof attachSnapshot>[1]);
        return true;
      },
    })
    .compile();
  const app = module.createNestApplication();
  await app.init();
  return app;
}

const SOMEWHERE = randomUUID();
/** One route per payroll capability a school can grant. */
const ROUTES: [string, 'get' | 'post', string, object?][] = [
  ['payroll.prepare', 'post', '/payroll/runs', createRunDto()],
  ['payroll.approve', 'post', `/payroll/runs/${SOMEWHERE}/approvals`],
  ['payroll.export', 'post', `/payroll/runs/${SOMEWHERE}/payslips`],
  [
    'payroll.payment.initiate',
    'post',
    `/payroll/runs/${SOMEWHERE}/instructions`,
    { intentId: 'intent-bind-01' },
  ],
  ['payroll.reconcile', 'post', '/payroll/payment-reconciliations', {}],
  [
    'payroll.recovery',
    'get',
    `/payroll/runs/${SOMEWHERE}/recovery/instructions`,
  ],
];

const saved = Object.fromEntries(
  Object.keys(PAYROLL_ENV).map((k) => [k, process.env[k]]),
);
let app: INestApplication;
beforeEach(() => Object.assign(process.env, PAYROLL_ENV));
afterEach(async () => {
  await app.close();
  for (const [k, v] of Object.entries(saved)) {
    if (v === undefined) delete process.env[k];
    else process.env[k] = v;
  }
});

function call(
  method: 'get' | 'post',
  path: string,
  principal: string,
  body?: object,
  headers: Record<string, string> = {},
) {
  const sent = request(app.getHttpServer())
    [method](path)
    .set('x-principal', principal)
    .set('Idempotency-Key', randomUUID());
  for (const [name, value] of Object.entries(headers)) sent.set(name, value);
  return body ? sent.send(body) : sent;
}

const REFUSED = { status: 403, code: 'payroll.capability_required' };
const answer = (r: { status: number; body: { code?: string } }) => ({
  status: r.status,
  code: r.body.code,
});

describe.each(ROUTES)('D29-GRANTS %s', (capability, method, path, body) => {
  it.each<[string, (w: World) => unknown]>([
    ['no grant', () => undefined],
    [
      'an administrator of the school with no named grant',
      (w) => w.grant(OFFICER, { role: 'school_administrator' }),
    ],
    [
      'a grant at a sibling school',
      (w) => w.named(OFFICER, capability, { organization_id: OTHER_ORG }),
    ],
    [
      'a grant of another tenant',
      (w) => w.named(OFFICER, capability, { tenant_id: OTHER_TENANT }),
    ],
    [
      'an ended grant',
      (w) => w.named(OFFICER, capability, { effective_to: PAST }),
    ],
    ['a revoked grant', (w) => w.revoke(w.named(OFFICER, capability))],
  ])('refuses %s', async (_why, arrange) => {
    const w = world();
    arrange(w);
    app = await boot(w);
    expect(answer(await call(method, path, OFFICER, body))).toEqual(REFUSED);
  });

  it('admits the stored named grant, and only with the second factor and the real actor', async () => {
    const w = world();
    w.named(OFFICER, capability);
    app = await boot(w);
    const admitted = await call(method, path, OFFICER, body);
    expect(admitted.body.code).not.toBe(REFUSED.code);
    expect([201, 404, 422]).toContain(admitted.status);
    const weak = await call(method, path, OFFICER, body, {
      'x-assurance': 'aal1',
    });
    expect(weak.body.code).toBe('SECURITY.STEP_UP.REQUIRED');
    const borrowed = await call(method, path, OFFICER, body, {
      'x-impersonator': ADMIN,
    });
    expect(answer(borrowed)).toEqual(REFUSED);
  });
});

describe('D29-GRANTS through a run', () => {
  async function approvedRun(w: World) {
    w.named(PREPARER, 'payroll.prepare');
    w.named(APPROVER, 'payroll.approve');
    w.named(APPROVER, approverOperation('payroll.run_approval'), {
      mfa_condition: 'NONE',
      effective_to: new Date(Date.now() + 86_400_000),
    });
    app = await boot(w);
    const created = await call(
      'post',
      '/payroll/runs',
      PREPARER,
      createRunDto(),
    );
    expect(answer(created)).toEqual({ status: 201, code: undefined });
    const { runId } = created.body as { runId: string };
    await call('post', `/payroll/runs/${runId}/calculations`, PREPARER).expect(
      201,
    );
    await call('post', `/payroll/runs/${runId}/approvals`, APPROVER).expect(
      201,
    );
    return runId;
  }

  it('prepares, approves, exports, initiates and reads recovery on stored grants', async () => {
    const w = world();
    const runId = await approvedRun(w);
    w.named(OFFICER, 'payroll.export');
    w.named(OFFICER, 'payroll.payment.initiate');
    w.named(OFFICER, 'payroll.recovery');
    await call('post', `/payroll/runs/${runId}/payslips`, OFFICER, {
      intentId: 'intent-bind-slips',
    }).expect(201);
    await call('post', `/payroll/runs/${runId}/instructions`, OFFICER, {
      intentId: 'intent-bind-run-01',
    }).expect(201);
    await call(
      'get',
      `/payroll/runs/${runId}/recovery/instructions`,
      OFFICER,
    ).expect(200);
  });

  it('[J167] a stored payroll.export holder makes and reads a bank file that names staff ids only', async () => {
    const w = world();
    const runId = await approvedRun(w);
    w.named(OFFICER, 'payroll.export');
    const made = await call(
      'post',
      `/payroll/runs/${runId}/bank-exports`,
      OFFICER,
      { intentId: 'intent-bind-file' },
    ).expect(201);
    const { exportId } = made.body as { exportId: string };
    const file = await call(
      'get',
      `/payroll/runs/${runId}/bank-exports/${exportId}?purpose=payroll.bank_file`,
      OFFICER,
    ).expect(200);
    const { bytes } = file.body as { bytes: string };
    expect(bytes.split('\n')[1]).toBe('staff_id,currency,net_amount');
  });

  it('does not show a sibling school the run', async () => {
    const w = world();
    const runId = await approvedRun(w);
    w.named(SIBLING_PREPARER, 'payroll.prepare', {
      organization_id: OTHER_ORG,
    });
    await call('get', `/payroll/runs/${runId}`, SIBLING_PREPARER).expect(404);
    const listed = await call('get', '/payroll/runs', SIBLING_PREPARER);
    expect((listed.body as { items: unknown[] }).items).toEqual([]);
  });

  it('keeps payroll.aggregate.read refused: no school may grant it', async () => {
    const w = world();
    w.named(OFFICER, 'payroll.aggregate.read');
    app = await boot(w);
    expect(
      answer(
        await call('get', `/payroll/runs/${SOMEWHERE}/aggregates`, OFFICER),
      ),
    ).toEqual(REFUSED);
  });

  it("stores a request's rule set for its own school, never for the tenant", async () => {
    const w = world();
    w.named(PREPARER, 'payroll.prepare');
    w.named(SIBLING_PREPARER, 'payroll.prepare', {
      organization_id: OTHER_ORG,
    });
    app = await boot(w);
    const run = (school: string, staffId: string, rate: string) => {
      const dto = createRunDto();
      return {
        ...dto,
        organizationId: school,
        ruleSets: dto.ruleSets.map((rs) => ({
          ...rs,
          organizationId: null,
          rules: rs.rules.map((rule) =>
            rule.id === 'tax-1' ? { ...rule, rate } : rule,
          ),
        })),
        members: [{ ...dto.members[0], employeeId: staffId }],
      };
    };
    const own = createRunDto().members[0].employeeId;
    const sibling = w.db.__tables.staff.find(
      (row) => row.organization_id === OTHER_ORG,
    )?.id as string;
    await call(
      'post',
      '/payroll/runs',
      PREPARER,
      run(ORG, own, '0.1000'),
    ).expect(201);
    // The same rule set name with other rates is the sibling school's own.
    await call(
      'post',
      '/payroll/runs',
      SIBLING_PREPARER,
      run(OTHER_ORG, sibling, '0.2000'),
    ).expect(201);
    expect(
      w.db.__tables.payroll_rule_sets.map((row) => row.organization_id),
    ).toEqual([ORG, OTHER_ORG]);
  });
});
