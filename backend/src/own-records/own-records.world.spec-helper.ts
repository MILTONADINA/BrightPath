/** The in-memory store of own-records.INV-AUTHZ-616.http.spec.ts: no role row, no grant. */
import { Prisma } from '@prisma/client';
import { matches } from '../identity/identity-relationship-store.spec-helper';
import { IDENTITY_RELATIONSHIPS_FLAG_ENV } from '../identity/learner-relationship-live-set.helper';

export const id = (n: number) =>
  `${String(n).padStart(8, '0')}-0000-4000-8000-000000000000`;
export const TENANT = id(1);
export const OTHER_TENANT = id(2);
export const SCHOOL = id(3);
export const OTHER_SCHOOL = id(4);
export const PERSON = id(5);
export const LEARNER = id(6);
export const CHILD = id(7);
export const STRANGER = id(8);
export const GUARDIAN = id(9);
export const SESSION = id(10);

export const ENVIRONMENT = {
  DATABASE_URL: 'postgresql://127.0.0.1:1/test?connect_timeout=1',
  SUPABASE_URL: 'https://test.supabase.co',
  SUPABASE_SERVICE_ROLE_KEY: 'x'.repeat(40),
  SUPABASE_JWT_SECRET: 'x'.repeat(40),
  ENCRYPTION_KEY: 'x'.repeat(40),
  EVENT_FEED_CURSOR_SECRET: 'x'.repeat(40),
  FRONTEND_URL: 'http://localhost:8080',
  AUTH_JWKS_VALIDATION: 'dual',
  [IDENTITY_RELATIONSHIPS_FLAG_ENV]: 'on',
};

export type Row = Record<string, unknown>;

export interface World {
  profileSchool: string;
  roles: Row[];
  students: Row[];
  relationships: Row[];
  actingAs: Row;
}

export const student = (over: Row): Row => ({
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

export const relationship = (over: Row = {}): Row => ({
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

export const world = (): World => ({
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

export const INVOICES = [
  invoice(1, LEARNER),
  invoice(2, CHILD),
  invoice(3, STRANGER),
  invoice(4, LEARNER, { status: 'draft' }),
  invoice(5, LEARNER, { tenant_id: OTHER_TENANT }),
];

export const PAYMENTS = [LEARNER, CHILD, STRANGER].map((studentId, n) => ({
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

type Order = Array<Record<string, 'asc' | 'desc'>>;

const ordered = (rows: Row[], orderBy: Order = [{ id: 'asc' }]) =>
  [...rows].sort((a, b) => {
    for (const entry of orderBy) {
      const [[key, direction]] = Object.entries(entry);
      const by = String(a[key]).localeCompare(String(b[key]));
      if (by !== 0) return direction === 'asc' ? by : -by;
    }
    return 0;
  });

/** Like Prisma: a cursor is found by id among all rows, outside `where`. */
const reader = (rows: () => Row[]) => ({
  findMany: (args: {
    where?: Row;
    take?: number;
    skip?: number;
    cursor?: { id: string };
    orderBy?: Order | Order[number];
  }) => {
    const order = args.orderBy ? [args.orderBy].flat() : undefined;
    const all = ordered(rows(), order);
    const from = args.cursor
      ? all.findIndex((row) => row.id === args.cursor!.id)
      : 0;
    const matched = (from < 0 ? [] : all.slice(from)).filter((row) =>
      where(row, args.where),
    );
    const skip = args.skip ?? 0;
    return Promise.resolve(matched.slice(skip, skip + (args.take ?? 1000)));
  },
  findFirst: (args: { where?: Row }) =>
    Promise.resolve(rows().find((row) => where(row, args.where)) ?? null),
  findUnique: () => Promise.resolve(null),
  count: () => Promise.resolve(0),
});

export let current = world();

export const one = (row: () => object) => ({
  findUnique: () => Promise.resolve(row()),
  findFirst: () => Promise.resolve(row()),
  findMany: () => Promise.resolve([row()]),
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

export const prisma: unknown = new Proxy(
  {},
  {
    get: (_target, name: string) =>
      name === 'then'
        ? undefined
        : name === '$queryRaw'
          ? () =>
              Promise.resolve([
                { epoch_ms: Date.now(), isolation: 'read committed' },
              ])
          : (tables[name] ?? empty),
  },
);

export const resetWorld = () => {
  current = world();
};
