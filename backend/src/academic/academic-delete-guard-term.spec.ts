import { ConflictException } from '@nestjs/common';
import { deleteTermSafely } from './academic-delete-guard';

/**
 * `deleteTermSafely` — the cascade guard for `terms`, on the DDL-derived
 * mechanism.
 *
 * WHAT THIS PINS
 * --------------
 * The old guard counted `grades` / `student_enrollments` / `invoices` through
 * Prisma delegates. Measured against the live DDL
 * (supabase/migrations/20260117000000_baseline.sql, replayed through the applied
 * ledger head 20260726140338) `terms(id)` has SEVENTEEN inbound foreign keys:
 *
 *   ON DELETE CASCADE   (7)  assessments, exam_sessions, grades, invoices,
 *                            student_report_cards, term_grade_summaries,
 *                            timetables
 *   ON DELETE SET NULL  (1)  subject_assignments
 *   ON DELETE NO ACTION (9)  assignments, dormitory_assignments, fee_assignments,
 *                            form_ranking_history, grade_trends,
 *                            mean_score_cache, student_achievements,
 *                            student_enrollments, student_fees
 *
 * So the old guard covered 2 of the 7 tables the cascade actually erases, and
 * its third table (`student_enrollments`) is NO ACTION — PostgreSQL refuses
 * that delete on its own, so counting it only converted safe deletes into 409s.
 *
 * These tests drive the guard through a fake client that answers the count
 * query BY PARSING THE SQL THE GUARD EMITS, never by reading the cascade map.
 * That is deliberate: if an entry is dropped from `LIVE_CASCADE_CHILDREN.terms`
 * the guard stops asking about that table, the fake returns nothing for it, the
 * delete succeeds, and the regression test below fails. A fixture keyed off the
 * map itself would have re-derived the mistake and passed.
 */

const TERM_ID = '3f2504e0-4f89-41d3-9a0c-0305e82c3301';
const TENANT_ID = '9c858901-8a57-4791-81fe-4c455b099bc9';
const OTHER_TENANT = '5b8f2e11-2c44-4a63-9d21-77c9e0a4b210';

/** Every live `ON DELETE CASCADE` child of `terms(id)`, keyed as the guard asks. */
const LIVE_TERM_CASCADE_CHILDREN = [
  'assessments.term_id',
  'exam_sessions.term_id',
  'grades.term_id',
  'invoices.term_id',
  'student_report_cards.term_id',
  'term_grade_summaries.term_id',
  'timetables.term_id',
];

interface HarnessOptions {
  /** `"table.fk_column"` -> rows that reference the term. Absent means zero. */
  rows?: Record<string, number>;
  /** Rows of the above that belong to ANOTHER tenant. */
  foreignTenantRows?: Record<string, number>;
  /** Make the count query itself fail, to prove the guard fails CLOSED. */
  countThrows?: Error;
  /** Term is missing / belongs to another tenant. */
  parentMissing?: boolean;
}

function termHarness(options: HarnessOptions = {}) {
  const rows = options.rows ?? {};
  const foreign = options.foreignTenantRows ?? {};
  /** Which `table.fk_column` pairs the guard actually asked the database about. */
  const asked: string[] = [];
  const order: string[] = [];

  const deleteMany = jest.fn(async () => ({ count: 1 }));
  // Any delegate count reaching these means the guard is back on the mechanism
  // that structurally cannot see student_report_cards / term_grade_summaries.
  const delegateCount = jest.fn(async () => 0);

  const tx = {
    $queryRaw: jest.fn(
      async (query: { strings: string[]; values: unknown[] }) => {
        const sql = query.strings.join('?');
        if (sql.includes('FOR UPDATE')) {
          order.push('lock');
          return options.parentMissing ? [] : [{ id: TERM_ID }];
        }
        order.push('count');
        if (options.countThrows) throw options.countThrows;
        const answered: Array<Record<string, unknown>> = [];
        for (const match of sql.matchAll(
          /FROM\s+public\.(\w+)\s+WHERE\s+(\w+)\s*=/g,
        )) {
          const [, table, fkColumn] = match;
          const key = `${table}.${fkColumn}`;
          asked.push(key);
          const inTenant = rows[key] ?? 0;
          const crossTenant = foreign[key] ?? 0;
          answered.push({
            child_table: table,
            fk_column: fkColumn,
            total: BigInt(inTenant + crossTenant),
            in_tenant: BigInt(inTenant),
          });
        }
        return answered;
      },
    ),
    grades: { count: delegateCount },
    student_enrollments: { count: delegateCount },
    invoices: { count: delegateCount },
    terms: {
      // A typed term: the guard goes on to count its children (BM-085).
      findFirst: jest.fn(async () => null),
      deleteMany: jest.fn(async (args: unknown) => {
        order.push('delete');
        return deleteMany(args as never);
      }),
    },
  };

  const prisma = {
    $transaction: jest.fn(async (operation: (client: typeof tx) => unknown) =>
      operation(tx),
    ),
  };

  return { prisma, tx, deleteMany, delegateCount, asked, order };
}

const removeTerm = (harness: ReturnType<typeof termHarness>) =>
  deleteTermSafely(harness.prisma as never, TERM_ID, TENANT_ID);

describe('deleteTermSafely — REGRESSION: children the delegate guard erased', () => {
  // The headline hole. `student_report_cards` has NO model in schema.prisma,
  // so `tx.student_report_cards.count()` does not exist and no delegate-based
  // guard could ever have counted it. Postgres cascade-erased the report cards
  // and this function returned success.
  it('blocks the delete when student_report_cards reference the term', async () => {
    const db = termHarness({ rows: { 'student_report_cards.term_id': 4 } });

    await expect(removeTerm(db)).rejects.toBeInstanceOf(ConflictException);
    expect(db.deleteMany).not.toHaveBeenCalled();
  });

  it('names student_report_cards in the 409 so the admin knows what is at risk', async () => {
    const db = termHarness({ rows: { 'student_report_cards.term_id': 4 } });

    await expect(removeTerm(db)).rejects.toThrow(
      /Cannot delete term: 4 dependent record\(s\).*4 student_report_cards/s,
    );
  });

  it('blocks the delete when term_grade_summaries reference the term', async () => {
    const db = termHarness({ rows: { 'term_grade_summaries.term_id': 9 } });

    await expect(removeTerm(db)).rejects.toThrow(/9 term_grade_summaries/);
    expect(db.deleteMany).not.toHaveBeenCalled();
  });

  it.each([
    ['assessments.term_id', 2],
    ['exam_sessions.term_id', 1],
    ['timetables.term_id', 3],
  ])('blocks the delete on the uncounted cascade child %s', async (key, n) => {
    const db = termHarness({ rows: { [key]: n } });

    await expect(removeTerm(db)).rejects.toBeInstanceOf(ConflictException);
    expect(db.deleteMany).not.toHaveBeenCalled();
  });

  // Drop any entry from LIVE_CASCADE_CHILDREN.terms and the guard stops
  // emitting its SELECT, so this list no longer matches and the test fails.
  it('asks the database about every one of the seven live cascade children', async () => {
    const db = termHarness();

    await removeTerm(db);

    expect([...db.asked].sort()).toEqual(
      [...LIVE_TERM_CASCADE_CHILDREN].sort(),
    );
  });

  it('does not count through Prisma delegates any more', async () => {
    const db = termHarness({ rows: { 'grades.term_id': 5 } });

    await expect(removeTerm(db)).rejects.toBeInstanceOf(ConflictException);
    expect(db.delegateCount).not.toHaveBeenCalled();
  });
});

describe('deleteTermSafely — RESTRICT/NO ACTION children are no longer counted', () => {
  // `student_enrollments.term_id` is ON DELETE NO ACTION in the live baseline.
  // PostgreSQL refuses that delete itself, so the guard counting it only ever
  // blocked deletes that were already safe.
  it('never queries student_enrollments, whose FK is NO ACTION', async () => {
    const db = termHarness();

    await removeTerm(db);

    expect(db.asked).not.toContain('student_enrollments.term_id');
    expect(db.tx.student_enrollments.count).not.toHaveBeenCalled();
  });

  it('lets a term with only student_enrollments rows delete', async () => {
    const db = termHarness({ rows: { 'student_enrollments.term_id': 12 } });

    await expect(removeTerm(db)).resolves.toEqual({ count: 1 });
  });
});

describe('deleteTermSafely — PRESERVATION: a dependent-free term still deletes', () => {
  it('deletes the term when nothing references it', async () => {
    const db = termHarness();

    await expect(removeTerm(db)).resolves.toEqual({ count: 1 });
    expect(db.deleteMany).toHaveBeenCalledWith({
      where: { id: TERM_ID, tenant_id: TENANT_ID },
    });
  });

  it('keeps the delete inside the serialized transaction, after the lock', async () => {
    const db = termHarness();

    await removeTerm(db);

    expect(db.order).toEqual(['lock', 'count', 'delete']);
    expect(db.prisma.$transaction).toHaveBeenCalledWith(expect.any(Function), {
      isolationLevel: 'Serializable',
    });
    expect(db.tx.$queryRaw.mock.calls[0][0].strings.join('')).toContain(
      'FOR UPDATE',
    );
  });

  it('404s a term in another tenant instead of reporting a successful no-op', async () => {
    const db = termHarness({ parentMissing: true });

    await expect(removeTerm(db)).rejects.toThrow('Term not found');
    expect(db.deleteMany).not.toHaveBeenCalled();
  });
});

describe('deleteTermSafely — tenant scoping and fail-closed behaviour', () => {
  // Prisma connects as service_role and BYPASSES RLS, so nothing but an
  // explicit tenant_id scopes this count.
  it('carries the caller tenant_id into the count query', async () => {
    const db = termHarness();

    await removeTerm(db);

    const countCall = db.tx.$queryRaw.mock.calls[1][0];
    expect(countCall.strings.join('?')).toContain('FILTER (WHERE tenant_id =');
    expect(countCall.values).toContain(TENANT_ID);
  });

  // A row in ANOTHER tenant pointing at this term is erased by the very same
  // DELETE, because service_role bypasses RLS. It must block too.
  it('blocks on a cascade child owned by a different tenant', async () => {
    const db = termHarness({
      foreignTenantRows: { 'term_grade_summaries.term_id': 6 },
    });

    await expect(removeTerm(db)).rejects.toBeInstanceOf(ConflictException);
    expect(db.deleteMany).not.toHaveBeenCalled();
    expect(OTHER_TENANT).not.toEqual(TENANT_ID);
  });

  it('refuses the delete when the count itself cannot be run', async () => {
    const db = termHarness({
      countThrows: new Error(
        'relation "public.term_grade_summaries" does not exist',
      ),
    });

    await expect(removeTerm(db)).rejects.toBeInstanceOf(ConflictException);
    expect(db.deleteMany).not.toHaveBeenCalled();
  });

  it('refuses the delete when a covered table is missing from the result set', async () => {
    const db = termHarness();
    db.tx.$queryRaw.mockImplementation(async (query: { strings: string[] }) => {
      const sql = query.strings.join('?');
      if (sql.includes('FOR UPDATE')) return [{ id: TERM_ID }];
      // Every table answered EXCEPT the graded record — "could not look" must
      // never read as "no rows".
      return [...sql.matchAll(/FROM\s+public\.(\w+)\s+WHERE\s+(\w+)\s*=/g)]
        .filter(([, table]) => table !== 'student_report_cards')
        .map(([, table, fkColumn]) => ({
          child_table: table,
          fk_column: fkColumn,
          total: BigInt(0),
          in_tenant: BigInt(0),
        }));
    });

    await expect(removeTerm(db)).rejects.toBeInstanceOf(ConflictException);
    expect(db.deleteMany).not.toHaveBeenCalled();
  });
});
