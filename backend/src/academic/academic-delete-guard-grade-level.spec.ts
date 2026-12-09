import { ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { deleteGradeLevelSafely } from './academic-delete-guard';
import {
  LIVE_CASCADE_CHILDREN,
  LiveCascadeCountUnverifiableError,
} from './live-cascade-children.helper';

/**
 * `deleteGradeLevelSafely` on the DDL-derived cascade mechanism.
 *
 * The guard used to be a complete inversion: it counted `student_enrollments`
 * and `classes`, whose live foreign keys are `ON DELETE RESTRICT` (PostgreSQL
 * refuses those on its own), and none of the three `ON DELETE CASCADE` children
 * the delete really erases. One of those three, `form_streams`, has no Prisma
 * model, so no `tx.<table>.count()` delegate could ever have seen it.
 *
 * Live DDL, `supabase/migrations/20260117000000_baseline.sql`, inbound foreign
 * keys to `grade_levels(id)` — read from the ON DELETE clause, not the name:
 *   11721 exam_timetable_entries.grade_level_id  CASCADE   <- must block
 *   11832 fee_structures.grade_level_id          CASCADE   <- must block
 *   11877 form_streams.grade_level_id            CASCADE   <- must block
 *   11241 classes.grade_level_id                 RESTRICT  <- must NOT block
 *   13194 student_enrollments.grade_level_id     RESTRICT  <- must NOT block
 *   11202 class_sections.grade_level_id          SET NULL  <- out of scope
 *   10845 announcements.target_grade_id          NO ACTION <- out of scope
 *   11163 calendar_events.target_grade_id        NO ACTION <- out of scope
 * No applied migration after the baseline (the ledger stops at
 * 20260726140338) touches any of them.
 */

const GRADE_LEVEL_ID = '11111111-1111-4111-8111-111111111111';
const TENANT_ID = '22222222-2222-4222-8222-222222222222';

/** `n` or `[rowsTotal, rowsInCallerTenant]`. */
type ChildCount = number | [number, number];

interface HarnessOptions {
  /** `false` makes the `FOR UPDATE` lock find no row. */
  parentExists?: boolean;
  /** Drop these tables from the count result set entirely. */
  omitFromResult?: readonly string[];
}

/**
 * A transaction client shaped like the real one: it answers the `FOR UPDATE`
 * lock and then the UNION count, emitting one row per child the guard actually
 * asked about — so removing a table from `LIVE_CASCADE_CHILDREN.grade_levels`
 * makes its rows vanish and the corresponding blocking test fail.
 *
 * The two RESTRICT children keep working `count` delegates that return NON-ZERO.
 * A guard that went back to counting them would block every delete here.
 */
function harness(
  counts: Readonly<Record<string, ChildCount>> = {},
  options: HarnessOptions = {},
) {
  const queries: string[] = [];
  const deleteMany = jest.fn(async () => ({ count: 1 }));
  const restrictedEnrollments = jest.fn(async () => 5);
  const restrictedClasses = jest.fn(async () => 4);

  const tx = {
    $queryRaw: jest.fn(async (query: Prisma.Sql) => {
      const text = query.strings.join(' ? ');
      queries.push(text);
      if (text.includes('FOR UPDATE')) {
        return options.parentExists === false ? [] : [{ id: GRADE_LEVEL_ID }];
      }
      return LIVE_CASCADE_CHILDREN.grade_levels
        .filter((child) => !options.omitFromResult?.includes(child.table))
        .map((child) => {
          const raw = counts[child.table] ?? 0;
          const [total, inTenant] = Array.isArray(raw) ? raw : [raw, raw];
          return {
            child_table: child.table,
            fk_column: child.fkColumn,
            total: BigInt(total),
            in_tenant: child.hasTenantId ? BigInt(inTenant) : null,
          };
        });
    }),
    student_enrollments: { count: restrictedEnrollments },
    classes: { count: restrictedClasses },
    grade_levels: {
      deleteMany,
      findFirst: jest.fn(async () => ({ id: GRADE_LEVEL_ID })),
    },
  };

  const prisma = {
    $transaction: jest.fn(async (operation: (client: typeof tx) => unknown) =>
      operation(tx),
    ),
  };

  return {
    prisma,
    tx,
    deleteMany,
    queries,
    restrictedEnrollments,
    restrictedClasses,
  };
}

const remove = (db: ReturnType<typeof harness>) =>
  deleteGradeLevelSafely(db.prisma as never, GRADE_LEVEL_ID, TENANT_ID);

describe('deleteGradeLevelSafely — live cascade coverage', () => {
  it('covers exactly the live ON DELETE CASCADE children of grade_levels', () => {
    // Hard-coded on purpose: this list is the whole fix. If an entry is
    // dropped, the guard silently stops protecting that table.
    // fee_policy_versions is registered from migration 20261107120320, which
    // sits after the drift spec's applied ledger, so the DDL re-derivation
    // cannot see it; this list is the only thing that does.
    expect(
      LIVE_CASCADE_CHILDREN.grade_levels
        .map((c) => `${c.table}.${c.fkColumn}`)
        .sort(),
    ).toEqual([
      'exam_timetable_entries.grade_level_id',
      'fee_policy_versions.cohort_grade_level_id',
      'fee_structures.grade_level_id',
      'form_streams.grade_level_id',
    ]);
  });

  it('does not count the RESTRICT children PostgreSQL already refuses', () => {
    const tables = LIVE_CASCADE_CHILDREN.grade_levels.map((c) => c.table);
    expect(tables).not.toContain('student_enrollments');
    expect(tables).not.toContain('classes');
  });

  it('asks the live tables by name, in one query, after the FOR UPDATE lock', async () => {
    const db = harness();
    await remove(db);
    expect(db.queries).toHaveLength(2);
    expect(db.queries[0]).toContain('FOR UPDATE');
    for (const child of LIVE_CASCADE_CHILDREN.grade_levels) {
      expect(db.queries[1]).toContain(`public.${child.table}`);
    }
    expect(db.prisma.$transaction).toHaveBeenCalledWith(expect.any(Function), {
      isolationLevel: 'Serializable',
    });
  });
});

describe('deleteGradeLevelSafely — regression: uncounted cascade children now block', () => {
  // Each of these was erased with the API returning success.
  it.each([
    ['exam_timetable_entries', 7],
    ['fee_structures', 2],
    ['form_streams', 3],
  ] as const)('blocks the delete when %s rows exist', async (table, rows) => {
    const db = harness({ [table]: rows });
    await expect(remove(db)).rejects.toBeInstanceOf(ConflictException);
    await expect(remove(harness({ [table]: rows }))).rejects.toThrow(
      `Cannot delete grade level: ${rows} dependent record(s)`,
    );
    await expect(remove(harness({ [table]: rows }))).rejects.toThrow(
      `${rows} ${table}`,
    );
    expect(db.deleteMany).not.toHaveBeenCalled();
  });

  it('blocks on form_streams, which has no Prisma model for a delegate to count', async () => {
    // The delegate-based guard could not even express this check.
    const formStreams = LIVE_CASCADE_CHILDREN.grade_levels.find(
      (c) => c.table === 'form_streams',
    );
    expect(formStreams?.hasPrismaModel).toBe(false);
    const db = harness({ form_streams: 4 });
    expect((db.tx as Record<string, unknown>).form_streams).toBeUndefined();
    await expect(remove(db)).rejects.toThrow('4 form_streams');
    expect(db.deleteMany).not.toHaveBeenCalled();
  });

  it('names every blocking table in one refusal', async () => {
    const db = harness({
      exam_timetable_entries: 1,
      fee_structures: 5,
      form_streams: 2,
    });
    await expect(remove(db)).rejects.toThrow(
      'Cannot delete grade level: 8 dependent record(s) would be permanently ' +
        'erased by the cascade (5 fee_structures, 2 form_streams, ' +
        '1 exam_timetable_entries). Remove or reassign them first.',
    );
    expect(db.deleteMany).not.toHaveBeenCalled();
  });

  it('blocks on a cascade child owned by another tenant', async () => {
    // Prisma is service_role and bypasses RLS, so the foreign row is erased by
    // the very same DELETE. Counting only our own tenant would hide the loss.
    const db = harness({ fee_structures: [3, 0] });
    await expect(remove(db)).rejects.toThrow('3 fee_structures');
    expect(db.deleteMany).not.toHaveBeenCalled();
  });
});

describe('deleteGradeLevelSafely — fee policy versions reference the grade level', () => {
  // The versions FK is ON DELETE CASCADE. Before this guard counted it, a
  // draft-only grade level was silently erased with its drafts, and a
  // published one failed with a raw immutability trigger error.
  it('blocks when a draft fee policy references the grade level', async () => {
    const db = harness({ fee_policy_versions: 1 });
    await expect(remove(db)).rejects.toBeInstanceOf(ConflictException);
    await expect(remove(harness({ fee_policy_versions: 1 }))).rejects.toThrow(
      '1 fee_policy_versions',
    );
    expect(db.deleteMany).not.toHaveBeenCalled();
  });

  it('blocks when a published fee policy version references the grade level', async () => {
    const db = harness({ fee_policy_versions: 2 });
    await expect(remove(db)).rejects.toBeInstanceOf(ConflictException);
    await expect(remove(harness({ fee_policy_versions: 2 }))).rejects.toThrow(
      '2 fee_policy_versions',
    );
    expect(db.deleteMany).not.toHaveBeenCalled();
  });

  it('blocks on a fee policy version owned by another tenant', async () => {
    // Same reasoning as fee_structures: service_role erases it in this DELETE.
    const db = harness({ fee_policy_versions: [3, 0] });
    await expect(remove(db)).rejects.toThrow('3 fee_policy_versions');
    expect(db.deleteMany).not.toHaveBeenCalled();
  });

  it('counts fee policy versions without a status predicate, so draft and published rows both block', async () => {
    const db = harness({ fee_policy_versions: 1 });
    await expect(remove(db)).rejects.toBeInstanceOf(ConflictException);
    const branch = db.queries[1]
      .split('UNION ALL')
      .find((part) => part.includes('public.fee_policy_versions'));
    expect(branch).toBeDefined();
    expect(branch).not.toMatch(/\bstatus\b/);
  });
});

describe('deleteGradeLevelSafely — preservation', () => {
  it('still deletes a grade level with no cascade dependents', async () => {
    const db = harness();
    await expect(remove(db)).resolves.toEqual({ count: 1 });
    expect(db.deleteMany).toHaveBeenCalledWith({
      where: { id: GRADE_LEVEL_ID, tenant_id: TENANT_ID },
    });
  });

  it('deletes even while RESTRICT children exist — PostgreSQL owns that refusal', async () => {
    // The old guard refused this delete. Both delegates below return non-zero
    // and must never be consulted.
    const db = harness();
    await expect(remove(db)).resolves.toEqual({ count: 1 });
    expect(db.restrictedEnrollments).not.toHaveBeenCalled();
    expect(db.restrictedClasses).not.toHaveBeenCalled();
  });

  it('still refuses a grade level outside the caller tenant', async () => {
    const db = harness({}, { parentExists: false });
    await expect(remove(db)).rejects.toThrow('Grade level not found');
    expect(db.deleteMany).not.toHaveBeenCalled();
  });
});

describe('deleteGradeLevelSafely — fails closed', () => {
  it('refuses when a covered table is missing from the count result', async () => {
    const db = harness({}, { omitFromResult: ['form_streams'] });
    await expect(remove(db)).rejects.toBeInstanceOf(
      LiveCascadeCountUnverifiableError,
    );
    expect(db.deleteMany).not.toHaveBeenCalled();
  });

  it('refuses when the count query itself throws', async () => {
    const db = harness();
    db.tx.$queryRaw.mockImplementation(async (query: Prisma.Sql) => {
      if (query.strings.join(' ').includes('FOR UPDATE')) {
        return [{ id: GRADE_LEVEL_ID }];
      }
      throw new Error('relation "form_streams" does not exist');
    });
    await expect(remove(db)).rejects.toBeInstanceOf(
      LiveCascadeCountUnverifiableError,
    );
    expect(db.deleteMany).not.toHaveBeenCalled();
  });
});
