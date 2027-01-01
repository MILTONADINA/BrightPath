// Feature 93, "Billing periods: operator read" (BPR-1 to BPR-5), through the real
// route. Real: module, controller, service, authentication guard and token
// strategy, operator-grant guard, validation pipe, the bootstrap ceremony that
// writes the operator's grant, and the billing service that writes the periods.
// Only the database is in memory.
import { randomBytes, randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { sign } from 'jsonwebtoken';
import request from 'supertest';
import { bootstrapFirstPlatformOperator } from '../auth/role-grants/platform-operator-bootstrap.helper';
import {
  grantStoreFake,
  matches,
  OPERATOR,
  table,
  TENANT_A,
  TENANT_B,
} from '../auth/role-grants/role-grants.spec-helper';
import {
  OPERATOR_ROSTER_MARK,
  OPERATOR_ROSTER_SOURCE,
} from '../auth/role-grants/authority-source.ports';
import {
  memoryRosterMark,
  rosterFixture,
} from '../auth/role-grants/authority-source.spec-helper';
import { verifyOperatorRoster } from '../auth/role-grants/authority-operator-roster.helper';
import { SupabaseStrategy } from '../auth/supabase.strategy';
import { BrightPathValidationPipe } from '../common/validation/brightpath-validation.pipe';
import { PrismaModule } from '../prisma/prisma.module';
import { PrismaService } from '../prisma/prisma.service';
import { PERIOD_COLUMNS, periodValues } from './billing-columns.helper';
import { fixture, scope } from './billing-period.spec-helper';
import type { PeriodSnapshot } from './billing-period.types';
import { PlatformBillingModule } from './platform-billing.module';

type Row = Record<string, unknown>;

const ISSUER = 'https://billing-periods.test.invalid';
const SECRET = randomBytes(32).toString('hex');
const SIBLING = '77777777-7777-4777-8777-777777777777';
const OTHER_SCHOOL = '88888888-8888-4888-8888-888888888888';
const EMPTY_SCHOOL = '99999999-9999-4999-8999-999999999999';
const LABELLED = '66666666-6666-4666-8666-666666666666';
const path = (tenantId: string, schoolId: string) =>
  `/platform/tenants/${tenantId}/schools/${schoolId}/billing-periods`;
const OWN = path(scope.tenantId, scope.schoolId);

interface Page {
  items: Record<string, unknown>[];
  next_after: string | null;
}

/** The snapshot the real billing service stores for the first period. */
async function written(): Promise<PeriodSnapshot> {
  const f = fixture();
  await f.service.open(scope.tenantId, scope.schoolId, scope.firstStartsAt);
  return f.periods[0].snapshot;
}

/** Unmodelled tables of the token strategy answer "no row". */
const emptyTable = () => ({
  ...table([], []),
  upsert: jest.fn(() => Promise.resolve({})),
  updateMany: jest.fn(() => Promise.resolve({ count: 0 })),
  aggregate: jest.fn(() => Promise.resolve({ _max: {} })),
  groupBy: jest.fn(() => Promise.resolve([])),
});

/** The fake's `table` orders by id only; periods are read by their start. */
function periodTable(rows: Row[]) {
  return {
    rows,
    findMany: jest.fn(
      (a: {
        where: Row;
        take: number;
        orderBy: { starts_at?: 'asc' | 'desc' };
      }) =>
        Promise.resolve(
          rows
            .filter((r) => matches(r, a.where))
            .sort((x, y) =>
              a.orderBy.starts_at === 'asc'
                ? (x.starts_at as Date).getTime() -
                  (y.starts_at as Date).getTime()
                : 0,
            )
            .slice(0, a.take),
        ),
    ),
  };
}

async function world() {
  const snapshot = await written();
  const periods = periodTable([]);
  const events = table([], []);
  const tenants = table([], []);
  const grants = grantStoreFake();
  grants.organizations.rows.push(
    ...[
      [scope.schoolId, scope.tenantId],
      [SIBLING, scope.tenantId],
      [EMPTY_SCHOOL, scope.tenantId],
      [OTHER_SCHOOL, TENANT_B],
    ].map(([id, tenant_id]) => ({
      id,
      tenant_id,
      type: 'school',
      is_active: true,
    })),
  );
  grants.profiles.rows.push(
    {
      id: OPERATOR,
      tenant_id: null,
      status: 'active',
      email: 'operator@example.test',
    },
    {
      id: LABELLED,
      tenant_id: null,
      status: 'active',
      email: 'label@example.test',
    },
  );
  grants.public_users.rows.push({
    id: LABELLED,
    tenant_id: null,
    status: 'active',
    deleted_at: null,
    email: 'label@example.test',
  });
  const others = new Map<string, ReturnType<typeof emptyTable>>();
  // LABELLED holds the platform_admin role label and no grant.
  const userRoles = table(
    [{ user_id: LABELLED, tenant_id: null, role: 'platform_admin' }],
    [],
  );
  const known: Record<string, unknown> = Object.assign(grants, {
    platform_billing_periods: periods,
    tenants,
    platform_billing_period_events: events,
    user_roles: userRoles,
  });
  const store = new Proxy(known, {
    get(target, key) {
      if (typeof key !== 'string') return undefined;
      if (key in target) return target[key];
      if (key.startsWith('$') || key === 'then' || key.startsWith('on'))
        return undefined;
      if (!others.has(key)) others.set(key, emptyTable());
      return others.get(key);
    },
  });
  const put = (
    tenantId: string,
    schoolId: string,
    start: string,
    over: Partial<PeriodSnapshot> = {},
  ) => {
    const stored = { ...snapshot, startsAt: start, ...over };
    const row: Record<string, unknown> = {
      id: randomUUID(),
      ...Object.fromEntries(
        PERIOD_COLUMNS.map((column, i) => [column, periodValues(stored)[i]]),
      ),
      tenant_id: tenantId,
      school_id: schoolId,
      starts_at: new Date(start),
      ends_at: new Date(new Date(start).getTime() + 86_400_000),
    };
    periods.rows.push(row);
    return row;
  };
  return { grants, store, periods, events, tenants, snapshot, put };
}

import { undeclaredResponseKeys } from '../common/validation/response-projection';
import { PlatformBillingPeriodPageDto } from './dto/billing-period-read.dto';

describe('GET billing periods (feature 93 BPR-1 to BPR-5)', () => {
  let app: INestApplication;
  let w: Awaited<ReturnType<typeof world>>;
  const saved = { ...process.env };
  /** The signed roster as installed; a test may replace it. */
  let installed: unknown;
  const roster = async (personId: string) => {
    const signed = rosterFixture({
      personId,
      capabilities: ['platform.billing_period.read'],
      issuedAt: new Date(Date.now() - 60_000),
      expiresAt: new Date(Date.now() + 3_600_000),
      entry: {
        effective_from: new Date(Date.now() - 60_000).toISOString(),
        expires_at: new Date(Date.now() + 3_600_000).toISOString(),
      },
    }).current();
    const marks = memoryRosterMark();
    const verified = verifyOperatorRoster(signed, new Date());
    if (!verified) throw new Error('the fixture roster must verify');
    await marks.raise(verified, {} as never);
    return { signed, marks };
  };

  beforeEach(async () => {
    process.env.SUPABASE_URL = ISSUER;
    process.env.SUPABASE_JWT_SECRET = SECRET;
    process.env.AUTH_JWKS_VALIDATION = 'dual';
    w = await world();
    const booted = await bootstrapFirstPlatformOperator(w.store as never, {
      principalId: OPERATOR,
      reason: 'first operator',
    });
    expect(booted).toMatchObject({ ok: true });
    const { signed, marks } = await roster(OPERATOR);
    installed = signed;
    const moduleRef = await Test.createTestingModule({
      imports: [PrismaModule, PlatformBillingModule],
      providers: [SupabaseStrategy],
    })
      .overrideProvider(PrismaService)
      .useValue(w.store)
      .overrideProvider(OPERATOR_ROSTER_SOURCE)
      .useValue({ current: () => Promise.resolve(installed) })
      .overrideProvider(OPERATOR_ROSTER_MARK)
      .useValue(marks)
      .compile();
    app = moduleRef.createNestApplication();
    app.useGlobalPipes(new BrightPathValidationPipe());
    await app.init();
  });
  afterEach(async () => {
    await app.close();
    process.env = { ...saved };
  });

  const token = (sub: string) =>
    sign({ sub, role: 'authenticated' }, SECRET, {
      algorithm: 'HS256',
      issuer: `${ISSUER}/auth/v1`,
      audience: 'authenticated',
      expiresIn: 600,
    });
  const get = (url: string, sub: string = OPERATOR) =>
    request(app.getHttpServer())
      .get(url)
      .set('Authorization', `Bearer ${token(sub)}`);
  const page = async (url: string) => {
    const res = await get(url);
    expect(res.status).toBe(200);
    return res.body as Page;
  };

  it('BPR-AC1 the bootstrapped operator reads stored periods with exact amounts and recorded payment only', async () => {
    const first = w.put(scope.tenantId, scope.schoolId, scope.firstStartsAt);
    w.put(scope.tenantId, scope.schoolId, '2026-02-01T00:00:00.000Z', {
      amountMinor: '999999999999999',
    });
    w.events.rows.push({
      tenant_id: scope.tenantId,
      school_id: scope.schoolId,
      period_id: first.id,
      kind: 'paid',
      recorded_at: new Date('2026-01-02T00:00:00.000Z'),
    });

    const body = await page(OWN);

    expect(body.items).toHaveLength(2);
    expect(body.items[0]).toMatchObject({
      id: first.id,
      invoice_number: w.snapshot.invoiceNumber,
      practice_only: true,
      starts_at: scope.firstStartsAt,
      currency: 'USD',
      // 51 learners at 200 is 10200, above the 10000 minimum.
      amount_minor: '10200',
      rate_minor: '200',
      minimum_minor: '10000',
      learner_count: 51,
      price_version: 'prices-v1',
      tax_status: 'undetermined',
      paid: true,
      paid_recorded_at: '2026-01-02T00:00:00.000Z',
    });
    expect(body.items[1]).toMatchObject({
      amount_minor: '999999999999999',
      paid: false,
      paid_recorded_at: null,
    });
    expect(body.next_after).toBeNull();
    expect(undeclaredResponseKeys(PlatformBillingPeriodPageDto, body)).toEqual(
      [],
    );
  });

  it('BPR-AC2 refuses no token, a role label without a grant and a revoked grant, reading no billing row', async () => {
    w.put(scope.tenantId, scope.schoolId, scope.firstStartsAt);

    expect((await request(app.getHttpServer()).get(OWN)).status).toBe(401);
    expect((await get(OWN, LABELLED)).status).toBe(403);
    expect(w.periods.findMany).not.toHaveBeenCalled();

    expect((await get(OWN)).status).toBe(200);
    w.periods.findMany.mockClear();
    for (const grant of w.grants.access_grants.rows) {
      grant.effective_to = new Date(Date.now() - 1000);
    }
    expect((await get(OWN)).status).toBe(403);
    expect(w.periods.findMany).not.toHaveBeenCalled();
  });

  const TENANTS = '/platform/billing-period-choices/tenants';
  const SCHOOLS = `${TENANTS}/${scope.tenantId}/schools`;

  it('BPR-AC2 refuses a live grant with no roster entry, on the read and both lists', async () => {
    w.put(scope.tenantId, scope.schoolId, scope.firstStartsAt);
    installed = (await roster(LABELLED)).signed;
    for (const url of [OWN, TENANTS, SCHOOLS]) {
      expect((await get(url)).status).toBe(403);
      // Rostered, but no stored grant.
      expect((await get(url, LABELLED)).status).toBe(403);
    }
    installed = null;
    expect((await get(OWN)).status).toBe(403);
    expect(w.periods.findMany).not.toHaveBeenCalled();
  });

  it('BPR-AC2 refuses a support session of the rostered operator', async () => {
    const strategy = app.get(SupabaseStrategy);
    const validate = strategy.validate.bind(strategy);
    jest
      .spyOn(strategy, 'validate')
      .mockImplementation(async (...args: Parameters<typeof validate>) => ({
        ...(await validate(...args)),
        actorSub: LABELLED,
      }));
    for (const url of [OWN, TENANTS, SCHOOLS]) {
      expect((await get(url)).status).toBe(403);
    }
    expect(w.periods.findMany).not.toHaveBeenCalled();
  });

  it('BPR-AC6 lists tenants and only that tenant’s schools, paged, at most 100', async () => {
    w.tenants.rows.push(
      { id: scope.tenantId, name: 'Acacia' },
      { id: TENANT_B, name: 'Baobab' },
    );
    for (const school of w.grants.organizations.rows) school.name = 'School';
    expect((await get(TENANTS)).body).toEqual({
      pagination: 'LIVE_KEYSET',
      items: [
        { id: scope.tenantId, name: 'Acacia' },
        { id: TENANT_B, name: 'Baobab' },
      ],
      next_cursor: null,
    });
    const schools = (await get(SCHOOLS)).body as { items: { id: string }[] };
    expect(schools.items.map((i) => i.id).sort()).toEqual(
      [scope.schoolId, SIBLING, EMPTY_SCHOOL].sort(),
    );
    expect((await get(`${TENANTS}?limit=101`)).status).toBe(400);
    expect((await get(`${TENANTS}?cursor=x`)).status).toBe(400);
  });

  it('BPR-AC3 never crosses tenant or school and keeps a deactivated school readable', async () => {
    const own = w.put(scope.tenantId, scope.schoolId, scope.firstStartsAt);
    w.put(scope.tenantId, SIBLING, '2026-03-01T00:00:00.000Z');
    w.put(TENANT_B, OTHER_SCHOOL, '2026-04-01T00:00:00.000Z');
    const school = w.grants.organizations.rows.find(
      (o) => o.id === scope.schoolId,
    )!;
    school.is_active = false;

    expect((await page(OWN)).items.map((i) => i.id)).toEqual([own.id]);
    expect((await get(path(scope.tenantId, OTHER_SCHOOL))).status).toBe(404);
    expect((await get(path(TENANT_A, scope.schoolId))).status).toBe(404);
  });

  it('BPR-AC4 answers an empty list only for no periods; an unreadable period or a failed read is an error', async () => {
    expect(await page(path(scope.tenantId, EMPTY_SCHOOL))).toEqual({
      pagination: 'LIVE_KEYSET',
      items: [],
      next_after: null,
    });

    const row = w.put(scope.tenantId, scope.schoolId, scope.firstStartsAt);
    const stored = { ...row };
    for (const broken of [
      { amount_minor: undefined },
      { amount_minor: 10200 },
      { invoice_number: undefined },
      { currency: undefined },
      { rate_minor: undefined },
      { minimum_minor: '1.5' },
      { learner_count: undefined },
    ]) {
      Object.assign(row, stored, broken);
      expect((await get(OWN)).status).toBe(500);
    }

    Object.assign(row, stored);
    w.periods.findMany.mockImplementationOnce(() =>
      Promise.reject(new Error('database unavailable')),
    );
    expect((await get(OWN)).status).toBe(500);
  });

  it('BPR-AC5 pages by start with 25 by default, at most 100, and refuses bad input', async () => {
    const starts = Array.from({ length: 27 }, (_, i) =>
      new Date(Date.UTC(2026, 0, 1 + i)).toISOString(),
    );
    for (const start of [...starts].reverse()) {
      w.put(scope.tenantId, scope.schoolId, start);
    }

    const first = await page(OWN);
    expect(first.items.map((i) => i.starts_at)).toEqual(starts.slice(0, 25));
    expect(first.next_after).toBe(starts[24]);
    const rest = await page(`${OWN}?after=${first.next_after}`);
    expect(rest.items.map((i) => i.starts_at)).toEqual(starts.slice(25));
    expect(rest.next_after).toBeNull();
    expect((await page(`${OWN}?limit=100`)).items).toHaveLength(27);

    for (const query of ['limit=101', 'limit=0', 'after=yesterday', 'x=1']) {
      expect((await get(`${OWN}?${query}`)).status).toBe(400);
    }
  });
});
