/**
 * In-memory stand-in for the Prisma delegates used by the fee-invoice issue and
 * manual-settlement services. It evaluates the `where` subset those services
 * use, enforces the (tenant_id, payment_reference) unique index, rolls every
 * table back when a $transaction callback throws, and can fail the audit insert
 * to prove the money write rolls back with it (INV-MONEY-018).
 */
import { Prisma } from '@prisma/client';

type Row = Record<string, unknown>;
type Where = Record<string, unknown>;

export interface FakeDb {
  tables: Record<string, Row[]>;
  failAuditInsert: boolean;
  client: FakeClient;
}

interface FakeClient {
  [delegate: string]: unknown;
}

const TABLE_NAMES = [
  'tenants',
  'students',
  'student_enrollments',
  'fee_policy_versions',
  'invoices',
  'invoice_items',
  'invoice_corrections',
  'organizations',
  'user_roles',
  'payments',
  'audit_logs',
] as const;

function isDecimal(value: unknown): value is Prisma.Decimal {
  return value instanceof Prisma.Decimal;
}

function decimalEquals(stored: unknown, wanted: Prisma.Decimal): boolean {
  return (
    stored !== null &&
    stored !== undefined &&
    new Prisma.Decimal(stored as Prisma.Decimal.Value).equals(wanted)
  );
}

function matchesValue(stored: unknown, expected: unknown): boolean {
  if (expected === null) return stored === null || stored === undefined;
  if (isDecimal(expected)) return decimalEquals(stored, expected);
  if (
    typeof expected === 'object' &&
    expected !== null &&
    !(expected instanceof Date)
  ) {
    const ops = expected as Record<string, unknown>;
    if ('in' in ops) return (ops.in as unknown[]).includes(stored);
    if ('notIn' in ops) return !(ops.notIn as unknown[]).includes(stored);
    if ('not' in ops) return stored !== ops.not;
  }
  return stored === expected;
}

function matches(db: FakeDb, row: Row, where: Where): boolean {
  return Object.entries(where).every(([key, expected]) => {
    if (key === 'OR') {
      return (expected as Where[]).some((branch) => matches(db, row, branch));
    }
    if (key === 'students') {
      const student = db.tables.students.find((s) => s.id === row.student_id);
      return student !== undefined && matches(db, student, expected as Where);
    }
    return matchesValue(row[key], expected);
  });
}

function copy(row: Row): Row {
  return { ...row };
}

function delegate(db: FakeDb, name: (typeof TABLE_NAMES)[number]) {
  const rows = () => db.tables[name];
  const findMany = (args: { where?: Where; take?: number } = {}) => {
    const found = rows().filter((row) => matches(db, row, args.where ?? {}));
    const limited = args.take === undefined ? found : found.slice(0, args.take);
    return Promise.resolve(
      limited.map((row) => {
        const out = copy(row);
        if (name === 'student_enrollments') {
          const student = db.tables.students.find(
            (s) => s.id === row.student_id,
          );
          out.students = student
            ? { organization_id: student.organization_id }
            : null;
        }
        return out;
      }),
    );
  };
  return {
    findFirst: async (args: { where?: Where } = {}) => {
      const [first] = await findMany({ where: args.where, take: 1 });
      return first ?? null;
    },
    findMany,
    findUnique: async (args: { where: Where }) => {
      const [first] = await findMany({ where: args.where, take: 1 });
      return first ?? null;
    },
    create: (args: { data: Row }) => {
      if (name === 'payments') {
        const clash = rows().some(
          (row) =>
            row.tenant_id === args.data.tenant_id &&
            row.payment_reference === args.data.payment_reference &&
            row.payment_reference !== null,
        );
        if (clash)
          return Promise.reject(
            new Error('unique constraint: payments.payment_reference'),
          );
        // Mirrors payments_source_reference_key: NULL school or reference is never equal.
        const sourceClash =
          args.data.source_reference !== null &&
          args.data.organization_id !== null &&
          rows().some(
            (row) =>
              row.tenant_id === args.data.tenant_id &&
              row.organization_id === args.data.organization_id &&
              row.payment_method === args.data.payment_method &&
              row.source_reference === args.data.source_reference,
          );
        if (sourceClash)
          return Promise.reject(
            new Prisma.PrismaClientKnownRequestError(
              'Unique constraint failed on the fields: (source_reference)',
              { code: 'P2002', clientVersion: 'test' },
            ),
          );
      }
      if (name === 'audit_logs' && db.failAuditInsert) {
        return Promise.reject(new Error('audit insert rejected'));
      }
      const row = { deleted_at: null, ...args.data };
      rows().push(row);
      return Promise.resolve(copy(row));
    },
    createMany: (args: { data: Row[] }) => {
      args.data.forEach((row) => rows().push({ ...row }));
      return Promise.resolve({ count: args.data.length });
    },
    updateMany: (args: { where: Where; data: Row }) => {
      const hit = rows().filter((row) => matches(db, row, args.where));
      hit.forEach((row) => Object.assign(row, args.data));
      return Promise.resolve({ count: hit.length });
    },
  };
}

export function createFakeDb(
  seed: Partial<Record<(typeof TABLE_NAMES)[number], Row[]>>,
): FakeDb {
  const tables = Object.fromEntries(
    TABLE_NAMES.map((name) => [name, (seed[name] ?? []).map(copy)]),
  ) as Record<string, Row[]>;
  const db: FakeDb = { tables, failAuditInsert: false, client: {} };
  const delegates = Object.fromEntries(
    TABLE_NAMES.map((name) => [name, delegate(db, name)]),
  );
  const transaction = async (
    callback: (tx: FakeClient) => Promise<unknown>,
  ): Promise<unknown> => {
    const snapshot = Object.fromEntries(
      TABLE_NAMES.map((name) => [name, tables[name].map(copy)]),
    );
    try {
      return await callback(db.client);
    } catch (error) {
      for (const name of TABLE_NAMES) {
        tables[name] = snapshot[name];
      }
      throw error;
    }
  };
  db.client = { ...delegates, $transaction: transaction };
  return db;
}
