/**
 * Feature 43 D43-GRANTS (feature 30 FR-072): the work-and-leave routes are
 * opened by the stored named school grants. The real work-leave module is
 * booted; only the database, the audit writer and authentication are replaced.
 * The holder has `access_grants` rows only.
 */
import { ExecutionContext, INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { randomUUID } from 'node:crypto';
import request = require('supertest');
import { AuditService } from '../../audit/audit.service';
import { attachSnapshot } from '../../auth-ceremonies/authorization-snapshot.helper';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { PrismaModule } from '../../prisma/prisma.module';
import { PrismaService } from '../../prisma/prisma.service';
import { WorkLeaveModule } from './work-leave.module';

const TENANT = '10000000-0000-4000-8000-000000000001';
const OTHER_TENANT = '10000000-0000-4000-8000-000000000002';
const ORG = '20000000-0000-4000-8000-0000000000a1';
const OTHER_ORG = '20000000-0000-4000-8000-0000000000a2';
const OFFICER = '30000000-0000-4000-8000-000000000003';
const STAFF = '40000000-0000-4000-8000-000000000001';
const SIBLING_STAFF = '40000000-0000-4000-8000-000000000002';
const VERSION = '50000000-0000-4000-8000-000000000001';
const SHEET = '50000000-0000-4000-8000-000000000002';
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
      if (operator === 'not') return value !== bound;
      if (operator === 'is')
        return value !== null && matches(value as Row, bound as Row);
      if (operator === 'lte') return (value as Date) <= (bound as Date);
      if (operator === 'gt')
        return value !== null && (value as never) > (bound as never);
      throw new Error(`unmodelled operator ${operator}`);
    });
  });
}

function table(rows: Row[] = []) {
  const found = (query: { where?: Row; take?: number }) =>
    rows.filter((row) => matches(row, query.where)).slice(0, query.take);
  return {
    rows,
    findMany: (query: { where?: Row; take?: number }) =>
      Promise.resolve(found(query)),
    findFirst: (query: { where?: Row }) =>
      Promise.resolve(found(query)[0] ?? null),
  };
}

function world() {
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
  const staff = (id: string, organization: string): Row => ({
    id,
    tenant_id: TENANT,
    organization_id: organization,
    user_id: randomUUID(),
    deleted_at: null,
  });
  const grants = table();
  const revocations = table();
  const db = {
    access_grants: grants,
    access_grant_revocations: revocations,
    access_duty_conflicts: table(),
    platform_grant_revocations: table(),
    organizations: table([school(ORG), school(OTHER_ORG)]),
    profiles: table([
      {
        id: OFFICER,
        tenant_id: TENANT,
        status: 'active',
        archived_at: null,
      },
    ]),
    staff: table([staff(STAFF, ORG), staff(SIBLING_STAFF, OTHER_ORG)]),
    payroll_time_inputs: table(),
    timesheet_versions: table([
      {
        id: VERSION,
        tenant_id: TENANT,
        organization_id: ORG,
        timesheet_id: SHEET,
        version: 1,
        state: 'APPROVED',
      },
    ]),
    timesheets: table([
      {
        id: SHEET,
        tenant_id: TENANT,
        organization_id: ORG,
        staff_id: STAFF,
        current_version: 1,
      },
    ]),
    time_observations: {
      ...table(),
      create: ({ data }: { data: Row }) =>
        Promise.resolve({
          id: randomUUID(),
          created_at: new Date(),
          corrects_id: null,
          entry_reason: null,
          device_skew_ms: null,
          ...data,
        }),
    },
    $transaction: <T>(run: (tx: unknown) => Promise<T>) => run(db),
  };
  const grant = (overrides: Row = {}) => {
    const row: Row = {
      id: randomUUID(),
      tenant_id: TENANT,
      organization_id: ORG,
      scope_kind: 'SCHOOL',
      principal_id: OFFICER,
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
  grant({ role: 'teacher', mfa_condition: 'NONE' });
  return {
    db,
    grant,
    named: (capability: string, overrides: Row = {}) =>
      grant({ operations: [capability], ...overrides }),
    revoke: (row: Row) =>
      revocations.rows.push({
        tenant_id: row.tenant_id,
        grant_id: row.id,
      }),
  };
}

type World = ReturnType<typeof world>;

let app: INestApplication;
afterEach(async () => {
  await app.close();
});

async function boot(w: World): Promise<void> {
  const module = await Test.createTestingModule({
    imports: [PrismaModule, WorkLeaveModule],
  })
    .useMocker((token) =>
      token === AuditService
        ? { logAwait: () => Promise.resolve(), log: () => undefined }
        : {},
    )
    .overrideProvider(PrismaService)
    .useValue(w.db)
    .overrideGuard(SupabaseGuard)
    .useValue({
      canActivate: (context: ExecutionContext) => {
        const r = context.switchToHttp().getRequest<{
          headers: Record<string, string>;
          user: object;
        }>();
        r.user = {
          sub: OFFICER,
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
  app = module.createNestApplication();
  await app.init();
}

const NOT_GRANTED = 'WORK_LEAVE.CAPABILITY.NOT_GRANTED';

const admitInput = (staffId: string, headers: Record<string, string> = {}) =>
  request(app.getHttpServer()).post('/payroll/time-inputs').set(headers).send({
    staff_id: staffId,
    cohort_id: randomUUID(),
    source_kind: 'TIMESHEET',
    source_timesheet_version_id: VERSION,
    intent_id: 'intent-bind-01',
  });

const manualEntry = (staffId: string) =>
  request(app.getHttpServer()).post('/staff/time-observations/manual').send({
    staff_id: staffId,
    observed_at: '2026-03-02T08:00:00Z',
    uncertainty_seconds: 60,
    direction: 'IN',
    work_date: '2026-03-02',
    entry_reason: 'paper register',
    intent_id: 'intent-manual-01',
  });

const code = (r: { body: { code?: string } }) => r.body.code;

describe('D43-GRANTS payroll.input.admit (second factor required)', () => {
  it.each<[string, (w: World) => unknown]>([
    ['no grant', () => undefined],
    [
      'an administrator of the school with no named grant',
      (w) => w.grant({ role: 'school_administrator' }),
    ],
    [
      'a grant of another tenant',
      (w) => w.named('payroll.input.admit', { tenant_id: OTHER_TENANT }),
    ],
    [
      'an ended grant',
      (w) => w.named('payroll.input.admit', { effective_to: PAST }),
    ],
    ['a revoked grant', (w) => w.revoke(w.named('payroll.input.admit'))],
  ])('refuses %s', async (_why, arrange) => {
    const w = world();
    arrange(w);
    await boot(w);
    const refused = await admitInput(STAFF);
    expect([refused.status, code(refused)]).toEqual([403, NOT_GRANTED]);
  });

  it('admits the stored holder at that school only', async () => {
    const w = world();
    w.named('payroll.input.admit');
    await boot(w);
    const own = await admitInput(STAFF);
    // Past the grant and the staff lookup: the unconfigured cohort refuses.
    expect(code(own)).toBe('WORK_LEAVE.COHORT.NOT_FROZEN');
    const sibling = await admitInput(SIBLING_STAFF);
    expect(sibling.status).toBe(404);
  });

  it('asks for the second factor, and refuses an impersonator', async () => {
    const w = world();
    w.named('payroll.input.admit');
    await boot(w);
    const weak = await admitInput(STAFF, { 'x-assurance': 'aal1' });
    expect(code(weak)).toBe('SECURITY.STEP_UP.REQUIRED');
    const lent = await admitInput(STAFF, { 'x-impersonator': randomUUID() });
    expect([lent.status, code(lent)]).toEqual([403, NOT_GRANTED]);
  });
});

describe('D43-GRANTS employment.clock.manual (no second factor)', () => {
  it('refuses without the grant and admits the holder at their school only', async () => {
    const w = world();
    await boot(w);
    expect(code(await manualEntry(STAFF))).toBe(NOT_GRANTED);
    w.named('employment.clock.manual', { mfa_condition: 'NONE' });
    expect((await manualEntry(SIBLING_STAFF)).status).toBe(404);
    const own = await manualEntry(STAFF);
    expect(own.status).toBe(201);
  });
});
