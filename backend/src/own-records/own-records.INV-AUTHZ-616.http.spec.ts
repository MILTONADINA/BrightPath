/**
 * INV-AUTHZ-616 / feature 30 FR-100 to FR-102 through the real route: the whole
 * application module with every global guard, the real guard, resolver and
 * service. The bearer token is signed, SupabaseGuard is stubbed for the
 * session and the store is in memory. The person has NO role row and no grant:
 * only the relationship can admit.
 */
import type { ExecutionContext, INestApplication } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { Prisma } from '@prisma/client';
import { sign } from 'jsonwebtoken';
import request from 'supertest';
import { SupabaseGuard } from '../auth/supabase.guard';
import { loadAppModule } from '../common/testing/app-module-routes.spec-helper';
import { matches } from '../identity/identity-relationship-store.spec-helper';
import { IDENTITY_RELATIONSHIPS_FLAG_ENV } from '../identity/learner-relationship-live-set.helper';
import { PrismaService } from '../prisma/prisma.service';
import type { RoleCapability } from '../auth/role-grants/first-school-role.catalogue';
import { relationshipHeldPublishedTo } from '../ux-journeys/relationship-held-publication.helper';
import { StagingUxOperationGrants } from '../ux-journeys/staging-release-catalogue.adapter';
import { SearchService } from '../search/search.service';

const id = (n: number) =>
  `${String(n).padStart(8, '0')}-0000-4000-8000-000000000000`;
const TENANT = id(1);
const OTHER_TENANT = id(2);
const SCHOOL = id(3);
const OTHER_SCHOOL = id(4);
const PERSON = id(5);
const LEARNER = id(6);
const CHILD = id(7);
const STRANGER = id(8);
const GUARDIAN = id(9);
const SESSION = id(10);

const ENVIRONMENT = {
  DATABASE_URL: 'postgresql://test:test@127.0.0.1:1/test?connect_timeout=1',
  SUPABASE_URL: 'https://test.supabase.co',
  SUPABASE_SERVICE_ROLE_KEY: 'x'.repeat(40),
  SUPABASE_JWT_SECRET: 'x'.repeat(40),
  ENCRYPTION_KEY: 'x'.repeat(40),
  EVENT_FEED_CURSOR_SECRET: 'x'.repeat(40),
  FRONTEND_URL: 'http://localhost:8080',
  AUTH_JWKS_VALIDATION: 'dual',
  [IDENTITY_RELATIONSHIPS_FLAG_ENV]: 'on',
};

type Row = Record<string, unknown>;

interface World {
  profileSchool: string;
  roles: Row[];
  students: Row[];
  relationships: Row[];
  actingAs: Row;
}

const student = (over: Row): Row => ({
  tenant_id: TENANT,
  organization_id: SCHOOL,
  profile_id: null,
  current_status: 'active',
  deleted_at: null,
  first_name: 'Given',
  last_name: 'Family',
  admission_number: 'A1',
  ...over,
});

const relationship = (over: Row = {}): Row => ({
  id: id(20),
  tenant_id: TENANT,
  organization_id: SCHOOL,
  learner_id: CHILD,
  party_type: 'guardian',
  party_id: GUARDIAN,
  purpose: 'guardian',
  state: 'active',
  effective_from: new Date('2026-01-01T00:00:00Z'),
  effective_to: null,
  ...over,
});

const world = (): World => ({
  profileSchool: SCHOOL,
  roles: [],
  students: [
    student({ id: LEARNER, profile_id: PERSON }),
    student({ id: CHILD }),
    student({ id: STRANGER }),
  ],
  relationships: [relationship()],
  actingAs: {},
});

const invoice = (n: number, studentId: string, over: Row = {}): Row => ({
  id: id(100 + n),
  tenant_id: TENANT,
  student_id: studentId,
  deleted_at: null,
  status: 'pending',
  invoice_number: `INV-${n}`,
  issue_date: new Date('2026-09-01T00:00:00Z'),
  due_date: new Date('2026-10-01T00:00:00Z'),
  currency: 'KES',
  total_amount: new Prisma.Decimal('100.50'),
  amount_paid: new Prisma.Decimal('0'),
  ...over,
});

const INVOICES = [
  invoice(1, LEARNER),
  invoice(2, CHILD),
  invoice(3, STRANGER),
  invoice(4, LEARNER, { status: 'draft' }),
  invoice(5, LEARNER, { tenant_id: OTHER_TENANT }),
];

const PAYMENTS = [LEARNER, CHILD, STRANGER].map((studentId, n) => ({
  id: id(200 + n),
  tenant_id: TENANT,
  student_id: studentId,
  deleted_at: null,
  receipt_number: `R-${n}`,
  payment_date: new Date('2026-09-02T00:00:00Z'),
  payment_method: 'cash',
  status: 'completed',
  currency: 'KES',
  amount: new Prisma.Decimal('10'),
}));

/** The shared fake does not model `not`; only `status` uses it here. */
const where = (row: Row, clause?: Row) => {
  const banned = (clause?.status as { not?: string } | undefined)?.not;
  if (banned === undefined) return matches(row, clause);
  const { status: _status, ...rest } = clause!;
  return row.status !== banned && matches(row, rest);
};

const reader = (rows: () => Row[]) => ({
  findMany: async (args: { where?: Row; take?: number }) =>
    rows()
      .filter((row) => where(row, args.where))
      .sort((a, b) => String(a.id).localeCompare(String(b.id)))
      .slice(0, args.take ?? 1000),
  findFirst: async (args: { where?: Row }) =>
    rows().find((row) => matches(row, args.where)) ?? null,
  findUnique: async () => null,
  count: async () => 0,
});

let current = world();

const one = (row: () => object) => ({
  findUnique: async () => row(),
  findFirst: async () => row(),
  findMany: async () => [row()],
});

const tables: Record<string, object> = {
  students: reader(() => current.students),
  learner_relationships: reader(() => current.relationships),
  guardians: reader(() => [
    { id: GUARDIAN, tenant_id: TENANT, user_id: PERSON },
  ]),
  invoices: reader(() => INVOICES),
  payments: reader(() => PAYMENTS),
  profiles: one(() => ({
    id: PERSON,
    tenant_id: TENANT,
    organization_id: current.profileSchool,
    status: 'active',
    updated_at: new Date(0),
    must_change_password: false,
  })),
  organizations: reader(() =>
    [SCHOOL, OTHER_SCHOOL].map((school) => ({
      id: school,
      tenant_id: TENANT,
      type: 'school',
      parent_id: null,
      is_active: true,
      deleted_at: null,
    })),
  ),
  tenants: one(() => ({
    status: 'active',
    is_active: true,
    subscription_status: 'active',
  })),
  tenant_subscription: one(() => ({
    status: 'active',
    current_period_end: new Date('2099-01-01T00:00:00Z'),
  })),
};

tables.user_roles = reader(() => current.roles);

const empty = reader(() => []);

const prisma: unknown = new Proxy(
  {},
  {
    get: (_target, name: string) =>
      name === 'then'
        ? undefined
        : name === '$queryRaw'
          ? async () => [{ epoch_ms: Date.now(), isolation: 'read committed' }]
          : (tables[name] ?? empty),
  },
);

let app: INestApplication;
const saved = { ...process.env };

beforeAll(async () => {
  Object.assign(process.env, ENVIRONMENT);
  const moduleRef = await Test.createTestingModule({
    imports: [
      ConfigModule.forRoot({ isGlobal: true, ignoreEnvFile: true }),
      loadAppModule({ fullSurface: true }),
    ],
  })
    .overrideProvider(SearchService)
    .useValue({})
    .overrideProvider(PrismaService)
    .useValue(prisma)
    .overrideGuard(SupabaseGuard)
    .useValue({
      canActivate: (context: ExecutionContext) => {
        const req = context.switchToHttp().getRequest<{ user?: object }>();
        req.user = {
          sub: PERSON,
          tenant_id: TENANT,
          sessionId: SESSION,
          ...current.actingAs,
        };
        return true;
      },
    })
    .compile();
  app = moduleRef.createNestApplication({ logger: false });
  app.setGlobalPrefix('api/v1');
  await app.init();
}, 300_000);

afterAll(async () => {
  await app.close();
  process.env = saved;
});

beforeEach(() => {
  current = world();
});

const token = () =>
  sign(
    { sub: PERSON, role: 'authenticated', session_id: SESSION },
    ENVIRONMENT.SUPABASE_JWT_SECRET,
    {
      algorithm: 'HS256',
      audience: 'authenticated',
      issuer: `${ENVIRONMENT.SUPABASE_URL}/auth/v1`,
      expiresIn: 600,
    },
  );

const get = (path: string) =>
  request(app.getHttpServer())
    .get(`/api/v1${path}`)
    .set('Authorization', `Bearer ${token()}`);

const SELF = ['/own-records/fees/invoices', '/own-records/fees/payments'];
const GUARDED = [
  '/own-records/children',
  `/own-records/children/${CHILD}/invoices`,
  `/own-records/children/${CHILD}/payments`,
];

const statuses = async (paths: string[]) => {
  const answered: number[] = [];
  for (const path of paths) answered.push((await get(path)).status);
  return answered;
};
const all = (paths: string[], status: number) => paths.map(() => status);

/** A staff role at another school makes that school the acting one. */
const actAtOtherSchool = () => {
  current.profileSchool = OTHER_SCHOOL;
  current.roles = [
    {
      id: id(30),
      user_id: PERSON,
      tenant_id: TENANT,
      organization_id: OTHER_SCHOOL,
      role: 'teacher',
    },
  ];
};

const labelled = (role: string) => {
  current.roles = [
    {
      id: id(31),
      user_id: PERSON,
      tenant_id: TENANT,
      organization_id: SCHOOL,
      role,
    },
  ];
};

const own = () => current.students[0];
const link = () => current.relationships[0];

describe('a learner reads own fees with no role row', () => {
  it('answers own issued invoices and payments only', async () => {
    const invoices = await get(SELF[0]);
    expect(invoices.status).toBe(200);
    expect(invoices.body.data?.items ?? invoices.body.items).toEqual([
      expect.objectContaining({
        invoice_number: 'INV-1',
        total_amount: '100.50',
        due_date: '2026-10-01',
      }),
    ]);
    const payments = await get(SELF[1]);
    expect(
      (payments.body.data?.items ?? payments.body.items).map(
        (p: Row) => p.receipt_number,
      ),
    ).toEqual(['R-0']);
  });

  it.each([
    ['withdrawn', () => (own().current_status = 'withdrawn')],
    ['graduated', () => (own().current_status = 'graduated')],
    ['deleted', () => (own().deleted_at = new Date())],
    ['no linked account', () => (own().profile_id = null)],
    ['another tenant', () => (own().tenant_id = OTHER_TENANT)],
    ['another acting school', actAtOtherSchool],
    ['a support session', () => (current.actingAs = { actorSub: STRANGER })],
  ])('refuses: %s', async (_name, change) => {
    change();
    expect(await statuses(SELF)).toEqual(all(SELF, 403));
  });
});

describe('a role label is not a relationship', () => {
  it.each(['student', 'parent', 'admin'])(
    'the %s label alone is refused',
    async (role) => {
      labelled(role);
      current.students[0].profile_id = null;
      current.relationships = [];
      const paths = [...SELF, ...GUARDED];
      expect(await statuses(paths)).toEqual(all(paths, 403));
    },
  );
});

describe('a guardian reads a child with no role row', () => {
  it('lists the live child and answers only that child', async () => {
    const children = await get(GUARDED[0]);
    expect(children.status).toBe(200);
    expect(
      (children.body.data?.items ?? children.body.items).map((c: Row) => c.id),
    ).toEqual([CHILD]);
    const invoices = await get(GUARDED[1]);
    expect(
      (invoices.body.data?.items ?? invoices.body.items).map(
        (i: Row) => i.invoice_number,
      ),
    ).toEqual(['INV-2']);
    expect((await get(GUARDED[2])).status).toBe(200);
  });

  it('refuses a learner the link does not name, and a forged id', async () => {
    expect(
      await statuses([
        `/own-records/children/${STRANGER}/invoices`,
        `/own-records/children/${STRANGER}/payments`,
        '/own-records/children/not-an-id/invoices',
      ]),
    ).toEqual([403, 403, 403]);
  });

  it.each([
    ['ended state', () => (link().state = 'ended')],
    ['revoked state', () => (link().state = 'revoked')],
    ['disputed state', () => (link().state = 'disputed')],
    ['past its end', () => (link().effective_to = new Date('2026-02-01'))],
    ['payer purpose only', () => (link().purpose = 'payer')],
    ['filed at another school', () => (link().organization_id = OTHER_SCHOOL)],
    ['another tenant', () => (link().tenant_id = OTHER_TENANT)],
    ['departed child', () => (current.students[1].current_status = 'left')],
    ['another acting school', actAtOtherSchool],
    ['a support session', () => (current.actingAs = { actorSub: STRANGER })],
  ])('refuses: %s', async (_name, change) => {
    change();
    expect(await statuses(GUARDED)).toEqual(all(GUARDED, 403));
  });

  it('refuses while the relationship model is off', async () => {
    process.env[IDENTITY_RELATIONSHIPS_FLAG_ENV] = 'off';
    try {
      expect(await statuses(GUARDED)).toEqual(all(GUARDED, 403));
    } finally {
      process.env[IDENTITY_RELATIONSHIPS_FLAG_ENV] = 'on';
    }
  });
});

describe('the menu is published by the same reading', () => {
  const LEARNER_ID = 'BP-LEARNER-OWN-FEES-READ-001';
  const GUARDIAN_ID = 'BP-GUARDIAN-CHILD-FEES-READ-001';
  const published = (school: string | null) =>
    relationshipHeldPublishedTo(
      prisma as PrismaService,
      TENANT,
      school,
      PERSON,
    );

  it.each([
    ['both live', () => undefined, [LEARNER_ID, GUARDIAN_ID]],
    [
      'departed learner',
      () => (own().current_status = 'withdrawn'),
      [GUARDIAN_ID],
    ],
    ['ended link', () => (link().state = 'ended'), [LEARNER_ID]],
    ['disputed link', () => (link().state = 'disputed'), [LEARNER_ID]],
  ])('%s', async (_name, change, expected) => {
    change();
    expect(await published(SCHOOL)).toEqual(expected);
  });

  it('publishes nothing at another school or for another tenant', async () => {
    expect(await published(OTHER_SCHOOL)).toEqual([]);
    expect(
      await relationshipHeldPublishedTo(
        prisma as PrismaService,
        OTHER_TENANT,
        null,
        PERSON,
      ),
    ).toEqual([]);
  });

  it('the projection asks only for the own session', async () => {
    const grants = (ownSession: boolean) =>
      new StagingUxOperationGrants(
        prisma as never,
        new Set<RoleCapability>(['BP-STATEMENT-VIEW-001']),
      ).grantedOperations(TENANT, PERSON, 'portal', SCHOOL, ownSession);
    expect([...(await grants(true))]).toEqual(
      expect.arrayContaining([LEARNER_ID, GUARDIAN_ID]),
    );
    expect([...(await grants(false))]).not.toEqual(
      expect.arrayContaining([LEARNER_ID]),
    );
  });
});
