/* eslint-disable @typescript-eslint/require-await -- test-only async fake of Prisma delegates */
import { Prisma } from '@prisma/client';
import { randomUUID } from 'crypto';

/**
 * In-memory fake of the Prisma calls the fine policy, assessment and appeal
 * paths make (US-23.8). It evaluates the where-clauses those helpers build
 * (equality, in/notIn, not null, OR, nested relation filters and `is`), models
 * the unique keys as P2002, and sums aggregates as exact Decimals. Test-only.
 */

export type Row = Record<string, unknown>;

/** Plain async function; the fake needs no call recording. */
function spy<A extends unknown[], R>(impl: (...args: A) => R) {
  return impl;
}

export const TENANT = 'tenant-us238';
export const SCHOOL = 'org-us238-s1';
const OTHER_SCHOOL = 'org-us238-s2';
export const LIBRARIAN = 'librarian-us238';
export const ASSESSOR = 'librarian-us238-assessor';
export const REVIEWER = 'librarian-us238-reviewer';
export const STUDENT = 'student-us238';
export const LOAN = '8c000000-0000-4000-8000-000000000001';
export const OTHER_LOAN = '8c000000-0000-4000-8000-000000000002';
export const POLICY = '8c000000-0000-4000-8000-000000000010';
export const STAFF_LOAN = '8c000000-0000-4000-8000-000000000003';
export const LOSS = '8c000000-0000-4000-8000-000000000004';

function matchWhere(row: Row, where: Record<string, unknown> = {}): boolean {
  return Object.entries(where).every(([key, want]) => {
    if (key === 'OR') {
      return (want as Record<string, unknown>[]).some((w) =>
        matchWhere(row, w),
      );
    }
    const cell = row[key] ?? null;
    if (want === null) return cell === null;
    if (want && typeof want === 'object' && !(want instanceof Date)) {
      const op = want as Record<string, unknown>;
      if ('in' in op) return (op.in as unknown[]).includes(cell);
      if ('notIn' in op) return !(op.notIn as unknown[]).includes(cell);
      if ('not' in op) return op.not === null ? cell !== null : cell !== op.not;
      if ('is' in op) {
        return cell !== null && matchWhere(cell as Row, op.is as Row);
      }
      return cell !== null && matchWhere(cell as Row, op);
    }
    return cell === want;
  });
}

function makeTable(
  rows: Row[],
  uniqueKeys: string[][] = [],
  onCreate: (row: Row) => void = () => undefined,
  defaults: Row = {},
) {
  const table = {
    rows,
    findFirst: spy(async ({ where }: { where?: Row }) => {
      const hit = rows.find((r) => matchWhere(r, where));
      return hit ? { ...hit } : null;
    }),
    findMany: spy(async ({ where }: { where?: Row } = {}) =>
      rows.filter((r) => matchWhere(r, where)).map((r) => ({ ...r })),
    ),
    create: spy(async ({ data }: { data: Row }) => {
      for (const key of uniqueKeys) {
        const clash = rows.find((r) => key.every((k) => r[k] === data[k]));
        if (clash) {
          throw new Prisma.PrismaClientKnownRequestError(
            `Unique constraint failed on the fields: (${key.join(',')})`,
            { code: 'P2002', clientVersion: '5.0.0' },
          );
        }
      }
      const row: Row = {
        id: randomUUID(),
        created_at: new Date(),
        ...defaults,
        ...data,
      };
      onCreate(row);
      rows.push(row);
      return { ...row };
    }),
    updateMany: spy(async ({ where, data }: { where: Row; data: Row }) => {
      const hit = rows.filter((r) => matchWhere(r, where));
      hit.forEach((r) => Object.assign(r, data));
      return { count: hit.length };
    }),
    aggregate: spy(async ({ where }: { where: Row }) => {
      const sum = rows
        .filter((r) => matchWhere(r, where))
        .reduce(
          (acc, r) => acc.plus(r.amount as Prisma.Decimal),
          new Prisma.Decimal(0),
        );
      return { _sum: { amount: sum } };
    }),
  };
  return table;
}

/** Fresh database for one test: a policy, one student loan and no fines. */
export function buildFineDb() {
  const policies: Row[] = [
    {
      id: POLICY,
      tenant_id: TENANT,
      organization_id: SCHOOL,
      version: 1,
      currency: 'KES',
      max_amount_per_source: new Prisma.Decimal('100.00'),
      appeal_window_days: 14,
      late_appeal_rule: 'refuse',
      published_by: LIBRARIAN,
    },
  ];
  const loans: Row[] = [
    {
      id: LOAN,
      tenant_id: TENANT,
      borrower_type: 'student',
      borrower_id: STUDENT,
      library_books: { organization_id: SCHOOL },
      library_copies: null,
    },
    {
      id: OTHER_LOAN,
      tenant_id: TENANT,
      borrower_type: 'student',
      borrower_id: STUDENT,
      library_books: { organization_id: OTHER_SCHOOL },
      library_copies: null,
    },
    {
      id: STAFF_LOAN,
      tenant_id: TENANT,
      borrower_type: 'staff',
      borrower_id: 'staff-us238',
      library_books: { organization_id: SCHOOL },
      library_copies: null,
    },
  ];
  // One recorded loss (version 1) on a student loan, in the caller's school.
  const lossFacts: Row[] = [
    {
      loss_id: LOSS,
      tenant_id: TENANT,
      organization_id: SCHOOL,
      version: 1,
      event: 'recorded',
      borrowing_id: LOAN,
    },
  ];
  // A fine row carries its loan's book/copy school, as the relation join would.
  const fines = makeTable([], [], (row) => {
    const loan = loans.find((l) => l.id === row.borrowing_id);
    row.library_borrowings = loan
      ? {
          library_books: loan.library_books,
          library_copies: loan.library_copies,
        }
      : null;
  });
  const appeals = makeTable([], [['fine_id']], () => undefined, {
    status: 'open',
    decided_by: null,
    decided_on: null,
    decision_reason: null,
  });
  const obligations = makeTable([], [['fine_id']]);
  const corrections = makeTable([], [['appeal_id']]);
  const policyTable = makeTable(policies, [
    ['tenant_id', 'organization_id', 'version'],
  ]);
  const db = {
    user_roles: {
      findMany: async () => [{ role: 'librarian', organization_id: null }],
    },
    tenants: {
      findUnique: async () => ({ timezone: 'Africa/Nairobi' }),
    },
    library_borrowings: makeTable(loans),
    library_loss_facts: makeTable(lossFacts),
    library_fine_policy_versions: policyTable,
    library_fines: fines,
    library_fine_appeals: appeals,
    library_fine_obligations: obligations,
    library_fine_obligation_corrections: corrections,
    library_intents: makeTable([], [['tenant_id', 'intent_id']]),
    audit_logs: makeTable([]),
    $queryRaw: spy(async () => [{ id: 'locked' }]),
    $transaction: spy(
      async (fn: (tx: unknown) => Promise<unknown>): Promise<unknown> => fn(db),
    ),
  };
  return {
    db,
    policies,
    loans,
    fines: fines.rows,
    appeals: appeals.rows,
    obligations: obligations.rows,
    corrections: corrections.rows,
    lossFacts,
  };
}

/** The `YYYY-MM-DD` school-local day `daysAgo` before today, as a Date. */
export function localDayOffset(daysAgo: number): Date {
  const today = new Date(
    new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Nairobi' }).format(
      new Date(),
    ),
  );
  return new Date(today.getTime() - daysAgo * 86_400_000);
}
