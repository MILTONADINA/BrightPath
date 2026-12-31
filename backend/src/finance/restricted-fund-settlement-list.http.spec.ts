/**
 * features/feature-48 SL-1 to SL-4 (BP-FUND-ALLOCATION-SETTLEMENT-LIST-001,
 * PROVISIONAL): the settlements a person picks from, and the write-time checks.
 *
 * Over HTTP with the controllers FinanceModule mounts under
 * finance/fund-allocations, the real RolesGuard and release guard, against
 * stored rows. Stand-ins, all named:
 * - the identity step (SupabaseGuard) supplies the session only;
 * - the release switch is turned on (no profile enables it today);
 * - RolesGuard admits from a seeded `user_roles` label: these are ROLE-LABEL
 *   cases. A grant-only holder waits for staff admission on dev;
 * - `finance.fund.allocate` needs a second factor and the registered grant
 *   source passes none (AO-4), so the admitting cases swap in a source that
 *   reads the same stored grants as with a proven factor. One case runs the
 *   registered source and pins that it refuses today.
 */
import {
  ExecutionContext,
  INestApplication,
  ValidationPipe,
} from '@nestjs/common';
import { MODULE_METADATA, PATH_METADATA } from '@nestjs/common/constants';
import { Test } from '@nestjs/testing';
import { Prisma } from '@prisma/client';
import request = require('supertest');
import { AuditService } from '../audit/audit.service';
import { StoredAlumniOecGrantResolver } from '../alumni/alumni-stored-grant.sources';
import { capabilitiesHeldAt } from '../auth/role-grants/school-capability-holding.helper';
import { SupabaseGuard } from '../auth/supabase.guard';
import {
  ALUMNI_OEC_CAPABILITIES,
  ALUMNI_OEC_FLAG_READER,
  ALUMNI_OEC_GRANT_RESOLVER,
  type AlumniOecGrantResolver,
} from '../common/capabilities/alumni-onboarding-events-contribution.capabilities';
import { ErrorCode } from '../common/errors/error-codes';
import { requestSnapshotPrisma } from '../common/testing/request-snapshot-prisma.spec-helper';
import { PrismaService } from '../prisma/prisma.service';
import { FinanceModule } from './finance.module';

const TENANT = '00000000-0000-4000-8000-00000000000a';
const OTHER_TENANT = '00000000-0000-4000-8000-00000000000b';
const SCHOOL = '00000000-0000-4000-8000-0000000000c1';
const SIBLING = '00000000-0000-4000-8000-0000000000c2';
const PERSON = '00000000-0000-4000-8000-0000000000d1';
const FUND = '00000000-0000-4000-8000-0000000000e1';
const id = (n: number) =>
  `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const LIST = '/finance/fund-allocations/settlements';

type Row = Record<string, unknown>;

const operators: Record<string, (value: unknown, bound: unknown) => boolean> = {
  in: (value, bound) => (bound as unknown[]).includes(value),
  notIn: (value, bound) => !(bound as unknown[]).includes(value),
  has: (value, bound) => (value as unknown[]).includes(bound),
  isEmpty: (value, bound) => ((value as unknown[]).length === 0) === bound,
  lte: (value, bound) => (value as Date) <= (bound as Date),
  gt: (value, bound) =>
    value !== null && (value as string | Date) > (bound as string | Date),
  not: (value, bound) => value !== bound,
  is: (value, bound) => value !== null && matches(value as Row, bound as Row),
};

/** Applies the filters sent; an unknown operator fails the test. */
function matches(row: Row, where: Row): boolean {
  return Object.entries(where).every(([key, condition]) => {
    if (condition === undefined) return true;
    if (key === 'AND')
      return (condition as Row[]).every((part) => matches(row, part));
    if (key === 'OR')
      return (condition as Row[]).some((part) => matches(row, part));
    if (key === 'NOT') return !matches(row, condition as Row);
    const value = row[key] ?? null;
    if (condition === null || typeof condition !== 'object')
      return value === condition;
    return Object.entries(condition).every(([operator, bound]) => {
      const holds = operators[operator];
      if (!holds) throw new Error(`unmodelled operator ${operator}`);
      return holds(value, bound);
    });
  });
}

const tick = () => new Promise<void>((done) => setImmediate(done));

function table(rows: Row[]) {
  const found = (where: Row = {}) => rows.filter((row) => matches(row, where));
  return {
    findMany: async (query: {
      where?: Row;
      take?: number;
      orderBy?: { id?: 'asc' };
    }) => {
      await tick();
      const out = found(query.where);
      if (query.orderBy?.id)
        out.sort((a, b) => String(a.id).localeCompare(String(b.id)));
      return out.slice(0, query.take);
    },
    findFirst: async (query: { where?: Row }) => {
      await tick();
      return found(query.where)[0] ?? null;
    },
    groupBy: async (query: { by: string[]; where: Row; _sum: Row }) => {
      await tick();
      const field = Object.keys(query._sum)[0];
      const groups = new Map<string, Row[]>();
      for (const row of found(query.where)) {
        const key = JSON.stringify(query.by.map((column) => row[column]));
        groups.set(key, [...(groups.get(key) ?? []), row]);
      }
      return [...groups.values()].map((group) => ({
        ...Object.fromEntries(query.by.map((c) => [c, group[0][c]])),
        _sum: { [field]: sum(group, field) },
      }));
    },
    aggregate: async (query: { where: Row; _sum: Row }) => {
      await tick();
      const field = Object.keys(query._sum)[0];
      return { _sum: { [field]: sum(found(query.where), field) } };
    },
    create: async ({ data }: { data: Row }) => {
      await tick();
      const row = {
        id: id(900 + rows.length),
        created_at: new Date('2026-12-31T00:00:00Z'),
        corrects_id: null,
        ...data,
      };
      rows.push(row);
      return row;
    },
  };
}

function sum(rows: Row[], field: string) {
  if (!rows.length) return null;
  if (typeof rows[0][field] === 'bigint')
    return rows.reduce((total, row) => total + (row[field] as bigint), 0n);
  return rows.reduce(
    (total, row) => total.plus(row[field] as Prisma.Decimal),
    new Prisma.Decimal(0),
  );
}

const hoursFromNow = (hours: number) =>
  new Date(Date.now() + hours * 3_600_000);

const grant = (grantId: string, overrides: Row): Row => ({
  id: grantId,
  tenant_id: TENANT,
  organization_id: SCHOOL,
  scope_kind: 'SCHOOL',
  principal_id: PERSON,
  role: null,
  operations: [],
  purposes: [],
  mfa_condition: 'NONE',
  delegable: false,
  status: 'ACTIVE',
  effective_from: hoursFromNow(-1),
  effective_to: hoursFromNow(1),
  ...overrides,
});
const staff = grant('staff', { role: 'finance_approver' });
const named = (capability: string, overrides: Row = {}) =>
  grant(`named-${capability}`, { operations: [capability], ...overrides });
const HOLDER = [staff, named('finance.fund.allocate')];

interface Gift {
  n: number;
  amount: string;
  currency?: string;
  school?: string;
  tenant?: string;
  status?: string;
  state?: string;
  deleted?: boolean;
}
const payment = (gift: Gift): Row => ({
  id: id(100 + gift.n),
  tenant_id: gift.tenant ?? TENANT,
  organization_id: gift.school ?? SCHOOL,
  receipt_number: `RCP-${gift.n}`,
  payment_date: new Date('2026-12-01T00:00:00Z'),
  amount: new Prisma.Decimal(gift.amount),
  currency: gift.currency ?? 'KES',
  status: gift.status ?? 'completed',
  deleted_at: gift.deleted ? new Date() : null,
});
const family = (gift: Gift): Row => ({
  id: id(200 + gift.n),
  tenant_id: gift.tenant ?? TENANT,
  leaf_organization_id: gift.school ?? SCHOOL,
  family: 'finance',
  state: gift.state ?? 'RECEIVED_SETTLED',
  finance_settlement_id: id(100 + gift.n),
});
const allocated = (n: number, amountMinor: bigint): Row => ({
  id: id(300 + n),
  tenant_id: TENANT,
  organization_id: SCHOOL,
  settlement_id: id(100 + n),
  fund_id: FUND,
  currency: 'KES',
  amount_minor: amountMinor,
  corrects_id: null,
  intent_id: `seed-intent-${n}`,
});

interface World {
  gifts?: Gift[];
  grants?: Row[];
  allocations?: Row[];
  refunds?: Row[];
  reversals?: Row[];
  fundCurrency?: string;
  impersonated?: boolean;
  noRoleLabel?: boolean;
  registeredSource?: boolean;
}

async function appOver(world: World) {
  const gifts = world.gifts ?? [{ n: 1, amount: '1000.00' }];
  const allocations = [...(world.allocations ?? [])];
  const locks = new Map<string, Promise<void>>();
  const statements: string[] = [];
  const models = {
    access_grants: table(world.grants ?? HOLDER),
    access_grant_revocations: table([]),
    organizations: table(
      [SCHOOL, SIBLING].map((school) => ({
        id: school,
        tenant_id: TENANT,
        type: 'school',
        is_active: true,
        archived_at: null,
        parent_organization_id: null,
        schools: { tenant_id: TENANT, is_active: true },
      })),
    ),
    profiles: {
      ...table([
        { id: PERSON, tenant_id: TENANT, status: null, archived_at: null },
      ]),
      findUnique: () =>
        Promise.resolve({
          tenant_id: TENANT,
          organization_id: null,
          status: 'active',
          updated_at: null,
          must_change_password: false,
        }),
    },
    user_roles: table(
      world.noRoleLabel
        ? []
        : [
            {
              tenant_id: TENANT,
              organization_id: SCHOOL,
              user_id: PERSON,
              role: 'bursar',
            },
          ],
    ),
    payments: table(gifts.map(payment)),
    alumni_contribution_families: table(gifts.map(family)),
    alumni_fund_allocations: table(allocations),
    refunds: table(world.refunds ?? []),
    payment_reversals: table(world.reversals ?? []),
    restricted_funds: table([
      {
        id: FUND,
        tenant_id: TENANT,
        organization_id: SCHOOL,
        status: 'ACTIVE',
        currency: world.fundCurrency ?? 'KES',
        purpose_ref: 'purpose-a',
        version: 1,
      },
    ]),
  };
  const base = requestSnapshotPrisma(TENANT, models);
  /** A row lock is held until its transaction ends, as in PostgreSQL. */
  const $transaction = async (work: (tx: unknown) => Promise<unknown>) => {
    const held: Array<() => void> = [];
    const $queryRaw = async (
      sql: TemplateStringsArray,
      ...values: string[]
    ) => {
      const text = sql.join('?').replace(/\s+/g, ' ').trim();
      statements.push(`${text} | ${values.join(',')}`);
      if (!text.includes('FOR UPDATE')) return [{ id: values[0] }];
      const before = locks.get(values[0]);
      let release = () => {};
      locks.set(values[0], new Promise<void>((done) => (release = done)));
      held.push(release);
      await before;
      return [{ id: values[0] }];
    };
    try {
      return await work({ ...base, $queryRaw });
    } finally {
      held.forEach((release) => release());
    }
  };
  const prisma = { ...base, $transaction };
  const controllers = (
    Reflect.getMetadata(
      MODULE_METADATA.CONTROLLERS,
      FinanceModule,
    ) as Array<new (...args: never[]) => unknown>
  ).filter((controller) =>
    String(Reflect.getMetadata(PATH_METADATA, controller)).startsWith(
      'finance/fund-allocations',
    ),
  );
  const provenFactor: AlumniOecGrantResolver = {
    capabilitiesFor: async (query) => {
      const held = await capabilitiesHeldAt(
        query.tenantId,
        query.organizationId,
        query.userId,
        new Date(),
        prisma as never,
        true,
      );
      return new Set(
        ALUMNI_OEC_CAPABILITIES.filter((each) => held.includes(each)),
      );
    },
  };
  const moduleRef = await Test.createTestingModule({
    controllers,
    providers: [
      {
        provide: ALUMNI_OEC_GRANT_RESOLVER,
        useValue: world.registeredSource
          ? new StoredAlumniOecGrantResolver(prisma as never)
          : provenFactor,
      },
      { provide: ALUMNI_OEC_FLAG_READER, useValue: { isEnabled: () => true } },
      {
        provide: AuditService,
        useValue: { logAwait: () => Promise.resolve() },
      },
      { provide: PrismaService, useValue: prisma },
    ],
  })
    .overrideGuard(SupabaseGuard)
    .useValue({
      canActivate: (context: ExecutionContext) => {
        context.switchToHttp().getRequest<{ user: Row }>().user = {
          sub: PERSON,
          tenant_id: TENANT,
          ...(world.impersonated && { impersonationSessionId: 'session' }),
        };
        return true;
      },
    })
    .compile();
  const app = moduleRef.createNestApplication();
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  await app.init();
  return { app, allocations, statements };
}

interface Option {
  settlement_id: string;
  contribution_family_id: string;
  receipt_number: string;
  payment_date: string;
  currency: string;
  settled_minor: string | null;
  remaining_minor: string | null;
  blocked: string | null;
}
interface Body {
  code?: string;
  data: Option[];
  next_cursor: string | null;
}

const server = (app: INestApplication) => request(app.getHttpServer() as never);

async function list(world: World = {}, query: Row = {}) {
  const built = await appOver(world);
  try {
    const answer = await server(built.app)
      .get(LIST)
      .query({ organization_id: SCHOOL, ...query });
    return { status: answer.status, body: answer.body as Body };
  } finally {
    await built.app.close();
  }
}

const ask = (amountMinor: string, over: Row = {}) => ({
  intent_id: `intent-${amountMinor}-${String(over.tag ?? 'a')}`,
  organization_id: SCHOOL,
  settlement_id: id(101),
  contribution_family_id: id(201),
  fund_id: FUND,
  fund_version: '1',
  purpose_ref: 'purpose-a',
  currency: (over.currency as string) ?? 'KES',
  amount_minor: amountMinor,
});

const answerOf = (answer: { status: number; body: unknown }) => ({
  status: answer.status,
  code: (answer.body as { code?: string }).code,
});

describe('SL-1 the settlements offered', () => {
  it('lists the settled donations of the school with their unallocated remainder', async () => {
    const answer = await list({
      gifts: [
        { n: 1, amount: '1000.00' },
        { n: 2, amount: '500.00' },
        { n: 3, amount: '200.00' },
      ],
      allocations: [allocated(1, 30_000n), allocated(3, 20_000n)],
      refunds: [
        {
          tenant_id: TENANT,
          payment_id: id(101),
          amount: new Prisma.Decimal('100.00'),
          currency: 'KES',
          status: 'processed',
          deleted_at: null,
        },
      ],
      reversals: [
        {
          tenant_id: TENANT,
          organization_id: SCHOOL,
          payment_id: id(102),
          amount: new Prisma.Decimal('50.00'),
          currency: 'KES',
          status: 'applied',
        },
      ],
    });
    expect(answer.status).toBe(200);
    expect(answer.body).toEqual({
      next_cursor: null,
      data: [
        {
          settlement_id: id(101),
          contribution_family_id: id(201),
          receipt_number: 'RCP-1',
          payment_date: '2026-12-01',
          currency: 'KES',
          settled_minor: '100000',
          remaining_minor: '60000',
          blocked: null,
        },
        expect.objectContaining({
          settlement_id: id(102),
          remaining_minor: '45000',
        }),
      ],
    });
  });

  it.each<[string, Partial<Gift>]>([
    ['another school', { school: SIBLING }],
    ['another tenant', { tenant: OTHER_TENANT }],
    ['a pending payment', { status: 'pending' }],
    ['a deleted payment', { deleted: true }],
    ['a contribution not received', { state: 'PLEDGED' }],
  ])('leaves out %s', async (_case, over) => {
    const answer = await list({ gifts: [{ n: 1, amount: '10.00', ...over }] });
    expect(answer).toEqual({
      status: 200,
      body: { data: [], next_cursor: null },
    });
  });
});

describe('SL-2 who may read, and pages', () => {
  it.each<[string, World, number, string | undefined]>([
    [
      'no grant',
      { grants: [staff] },
      403,
      ErrorCode.ALUMNI_CAPABILITY_MISSING,
    ],
    [
      'the correction grant alone',
      { grants: [staff, named('finance.fund.correct')] },
      403,
      ErrorCode.ALUMNI_CAPABILITY_MISSING,
    ],
    [
      'a grant of another tenant',
      {
        grants: [
          staff,
          named('finance.fund.allocate', { tenant_id: OTHER_TENANT }),
        ],
      },
      403,
      ErrorCode.ALUMNI_CAPABILITY_MISSING,
    ],
    [
      'a support session',
      { impersonated: true },
      403,
      ErrorCode.ALUMNI_CAPABILITY_MISSING,
    ],
    [
      'the registered grant source, which passes no second factor (AO-4)',
      { registeredSource: true },
      403,
      ErrorCode.ALUMNI_CAPABILITY_MISSING,
    ],
  ])('refuses %s', async (_case, world, status, code) => {
    const answer = await list(world);
    expect({ status: answer.status, code: answer.body.code }).toEqual({
      status,
      code,
    });
    expect(answer.body.data).toBeUndefined();
  });

  it('refuses a person with a grant and no role label (waits for staff admission)', async () => {
    expect((await list({ noRoleLabel: true })).status).toBe(403);
  });

  it('refuses another school as not found', async () => {
    const answer = await list({}, { organization_id: SIBLING });
    expect({ status: answer.status, code: answer.body.code }).toEqual({
      status: 404,
      code: ErrorCode.RESOURCE_NOT_FOUND,
    });
  });

  it('pages by key, and a page with nothing left to allocate still continues', async () => {
    const world = {
      gifts: [
        { n: 1, amount: '1.00' },
        { n: 2, amount: '2.00' },
      ],
      allocations: [allocated(1, 100n)],
    };
    const first = await list(world, { limit: 1 });
    expect(first.body).toEqual({ data: [], next_cursor: id(201) });
    const second = await list(world, { limit: 1, after: id(201) });
    expect(second.body.data.map((row) => row.receipt_number)).toEqual([
      'RCP-2',
    ]);
    expect(second.body.next_cursor).toBeNull();
  });

  it('refuses a page above 100', async () => {
    expect((await list({}, { limit: 101 })).status).toBe(400);
  });
});

describe('SL-3 the remainder and the fund at write time', () => {
  it('refuses a second allocation above the remainder', async () => {
    const built = await appOver({});
    const post = (body: Row) =>
      server(built.app).post('/finance/fund-allocations').send(body);
    try {
      expect((await post(ask('70000'))).status).toBe(201);
      expect(answerOf(await post(ask('30001')))).toEqual({
        status: 409,
        code: ErrorCode.FINANCE_FUND_HEADROOM_EXCEEDED,
      });
      expect(built.allocations).toHaveLength(1);
    } finally {
      await built.app.close();
    }
  });

  it('admits one of two racing requests for the same remainder', async () => {
    const built = await appOver({});
    const post = (tag: string) =>
      server(built.app)
        .post('/finance/fund-allocations')
        .send(ask('70000', { tag }));
    try {
      const answers = await Promise.all([post('first'), post('other')]);
      expect(answers.map((answer) => answer.status).sort()).toEqual([201, 409]);
      expect(built.allocations).toHaveLength(1);
    } finally {
      await built.app.close();
    }
  });

  it('holds the fund under a share lock while it decides, in the tenant and school', async () => {
    const built = await appOver({});
    try {
      await server(built.app)
        .post('/finance/fund-allocations')
        .send(ask('100'));
      expect(built.statements).toContainEqual(
        `SELECT id FROM restricted_funds WHERE id = ?::uuid AND tenant_id = ?::uuid AND organization_id = ?::uuid FOR SHARE | ${FUND},${TENANT},${SCHOOL}`,
      );
    } finally {
      await built.app.close();
    }
  });
});

describe.each(['TND', 'LYD'])('SL-4 %s is not allocated', (currency) => {
  const world = {
    gifts: [{ n: 1, amount: '2500.50', currency }],
    fundCurrency: currency,
  };
  const refused = {
    status: 422,
    code: ErrorCode.FINANCE_AMOUNT_NOT_REPRESENTABLE,
  };

  it('is marked in the list with no amount', async () => {
    const answer = await list(world);
    expect(answer.body.data).toEqual([
      expect.objectContaining({
        currency,
        settled_minor: null,
        remaining_minor: null,
        blocked: ErrorCode.FINANCE_AMOUNT_NOT_REPRESENTABLE,
      }),
    ]);
  });

  it('is refused at allocation and nothing is stored', async () => {
    const built = await appOver(world);
    try {
      const answer = await server(built.app)
        .post('/finance/fund-allocations')
        .send(ask('1000', { currency }));
      expect(answerOf(answer)).toEqual(refused);
      expect(built.allocations).toEqual([]);
    } finally {
      await built.app.close();
    }
  });

  it('is refused at correction and nothing is stored', async () => {
    const built = await appOver({
      ...world,
      grants: [...HOLDER, named('finance.fund.correct')],
      allocations: [{ ...allocated(1, 1000n), currency }],
    });
    try {
      const answer = await server(built.app)
        .post(`/finance/fund-allocations/${id(301)}/corrections`)
        .send({
          intent_id: 'intent-correct-1',
          organization_id: SCHOOL,
          delta_minor: '-500',
          reason: 'fix',
        });
      expect(answerOf(answer)).toEqual(refused);
      expect(built.allocations).toHaveLength(1);
    } finally {
      await built.app.close();
    }
  });
});
