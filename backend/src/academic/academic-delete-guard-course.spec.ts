import { ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  assertNoCourseDependents,
  deleteCourseSafely,
} from './academic-delete-guard';
import {
  LIVE_CASCADE_CHILDREN,
  LiveCascadeCountUnverifiableError,
} from './live-cascade-children.helper';

/**
 * `assertNoCourseDependents` used to count THREE children through Prisma
 * delegates. The live DDL declares NINE `ON DELETE CASCADE` foreign keys on
 * `courses(id)`, so six of them were cascade-erased while the API returned 200,
 * and two of those six sit in tables that have no Prisma model at all — no
 * `tx.<table>.count()` could ever have seen them.
 *
 * THE LIST BELOW IS DELIBERATELY HAND-WRITTEN HERE, not read out of
 * `LIVE_CASCADE_CHILDREN`. A test that iterates the map it is meant to protect
 * proves nothing: delete an entry and the loop just gets shorter and stays
 * green. Each line is cited to the `ON DELETE ...` clause it was read from —
 * the delete RULE, not the constraint NAME, because reading the name instead of
 * the rule is the exact confusion that opened this hole.
 */
const LIVE_CASCADE_FKS_ON_COURSES: ReadonlyArray<readonly [string, string]> = [
  // supabase/migrations/20260117000000_baseline.sql
  ['course_materials', 'course_id'], //              :11400 ON DELETE CASCADE
  ['course_offerings', 'course_id'], //              :11418 ON DELETE CASCADE
  ['course_prerequisites', 'course_id'], //          :11427 ON DELETE CASCADE
  ['course_prerequisites', 'prerequisite_course_id'], // :11430 ON DELETE CASCADE
  ['discussion_forums', 'course_id'], //             :11583 ON DELETE CASCADE
  ['lms_assignments', 'course_id'], //               :12330 ON DELETE CASCADE
  ['program_courses', 'course_id'], //               :12747 ON DELETE CASCADE
  ['student_course_enrollments', 'course_id'], //    :13164 ON DELETE CASCADE
  // Applied migration, invisible to the baseline alone:
  ['exam_timetable_slots', 'course_id'], // 20260610190200_wave_d_university.sql:245
];

/**
 * The three the delegate guard already counted. Everything else in the list
 * above is a table the old guard let the cascade erase in silence.
 */
const PREVIOUSLY_COUNTED = new Set([
  'course_offerings.course_id',
  'lms_assignments.course_id',
  'student_course_enrollments.course_id',
]);

const key = ([table, fk]: readonly [string, string]) => `${table}.${fk}`;

const COURSE_ID = '3f7c1a02-0000-4000-8000-000000000c01';
const TENANT_ID = '3f7c1a02-1111-4111-8111-000000000001';

const CHILD_QUERY = /FROM\s+public\.(\w+)\s+WHERE\s+(\w+)\s*=/g;

/** Every `(table, fk)` pair a cascade-count statement actually selected FROM. */
function childrenQueriedBy(sql: string): string[] {
  const found: string[] = [];
  CHILD_QUERY.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = CHILD_QUERY.exec(sql)) !== null) {
    found.push(`${match[1]}.${match[2]}`);
  }
  return found;
}

interface HarnessOptions {
  /** `'empty'` drops the count rows; `'throw'` makes the count query fail. */
  readonly countFailure?: 'empty' | 'throw';
  /** `false` makes the `FOR UPDATE` lock find no tenant-owned parent row. */
  readonly parentExists?: boolean;
}

/**
 * A fake transaction that answers the two statements this path issues: the
 * `FOR UPDATE` parent lock, and the unioned live-DDL cascade count. It replies
 * only to the children the guard actually asked for, so a table the guard stops
 * querying reports nothing and cannot be mistaken for an empty one.
 */
function harness(
  counts: Record<string, number> = {},
  options: HarnessOptions = {},
) {
  const order: string[] = [];
  const $queryRaw = jest.fn(async (query: Prisma.Sql) => {
    const sql = query.strings.join('');
    if (!sql.includes('child_table')) {
      order.push('lock');
      return options.parentExists === false ? [] : [{ id: COURSE_ID }];
    }
    order.push('count');
    if (options.countFailure === 'throw') {
      throw new Error('relation "public.course_prerequisites" does not exist');
    }
    if (options.countFailure === 'empty') return [];
    return childrenQueriedBy(sql).map((child) => {
      const total = BigInt(counts[child] ?? 0);
      const [table, fkColumn] = child.split('.');
      return {
        child_table: table,
        fk_column: fkColumn,
        total,
        in_tenant: total,
      };
    });
  });
  const deleteMany = jest.fn(async () => {
    order.push('delete');
    return { count: 1 };
  });
  const tx = { $queryRaw, courses: { deleteMany } };
  const prisma = {
    ...tx,
    $transaction: jest.fn(async (operation: (client: typeof tx) => unknown) =>
      operation(tx),
    ),
  };
  const cascadeSql = () => {
    const call = $queryRaw.mock.calls.find((c) =>
      c[0].strings.join('').includes('child_table'),
    );
    return call ? call[0].strings.join('') : '';
  };
  return {
    prisma,
    tx,
    deleteMany,
    order,
    cascadeSql,
    cascadeValues: () => {
      const call = $queryRaw.mock.calls.find((c) =>
        c[0].strings.join('').includes('child_table'),
      );
      return call ? call[0].values : [];
    },
  };
}

describe('assertNoCourseDependents — counts the LIVE cascade, not the delegates', () => {
  it('queries every live ON DELETE CASCADE child of courses(id)', async () => {
    const db = harness();

    await assertNoCourseDependents(db.tx as never, COURSE_ID, TENANT_ID);

    const queried = childrenQueriedBy(db.cascadeSql());
    expect(queried).toEqual(
      expect.arrayContaining(LIVE_CASCADE_FKS_ON_COURSES.map(key)),
    );
    // Nine distinct foreign keys, and `course_prerequisites` is counted TWICE
    // because it holds two of them.
    expect(new Set(queried).size).toBeGreaterThanOrEqual(
      LIVE_CASCADE_FKS_ON_COURSES.length,
    );
  });

  it('does NOT count assessments — its live rule is SET NULL, not CASCADE', async () => {
    // baseline:10872 `assessments_course_id_fkey ... ON DELETE SET NULL`. The
    // row survives the delete detached; counting it would refuse a delete that
    // erases nothing. `course_sections.course_id` (baseline:11436) looks like a
    // tenth inbound key but references `university_courses`, another table.
    const db = harness();

    await assertNoCourseDependents(db.tx as never, COURSE_ID, TENANT_ID);

    const queried = childrenQueriedBy(db.cascadeSql());
    expect(queried).not.toContain('assessments.course_id');
    expect(queried).not.toContain('course_sections.course_id');
  });

  it.each(LIVE_CASCADE_FKS_ON_COURSES.map((fk) => [key(fk), fk[0]]))(
    'BLOCKS the delete when %s holds rows the cascade would erase',
    async (childKey, table) => {
      const db = harness({ [childKey]: 1 });

      await expect(
        assertNoCourseDependents(db.tx as never, COURSE_ID, TENANT_ID),
      ).rejects.toThrow(ConflictException);
      await expect(
        assertNoCourseDependents(db.tx as never, COURSE_ID, TENANT_ID),
      ).rejects.toThrow(
        new RegExp(
          `Cannot delete course: 1 dependent record\\(s\\) \\(1 ${table}\\) ` +
            'reference it\\. Remove or archive those first\\.',
        ),
      );
    },
  );

  it.each(
    LIVE_CASCADE_FKS_ON_COURSES.map(key).filter(
      (child) => !PREVIOUSLY_COUNTED.has(child),
    ),
  )(
    'REGRESSION: %s was silently cascade-erased before and now blocks',
    async (childKey) => {
      // Every entry here is a child the delegate guard could not or did not
      // count. Two of them — course_prerequisites (both keys) and
      // discussion_forums — have no Prisma model, so `tx.<table>.count()` does
      // not exist for them at all.
      const db = harness({ [childKey]: 3 });

      await expect(
        deleteCourseSafely(db.prisma as never, COURSE_ID, TENANT_ID),
      ).rejects.toThrow(/Cannot delete course: 3 dependent record/);
      expect(db.deleteMany).not.toHaveBeenCalled();
    },
  );

  it('PRESERVATION: a genuinely dependent-free course still deletes', async () => {
    const db = harness(
      Object.fromEntries(LIVE_CASCADE_FKS_ON_COURSES.map((fk) => [key(fk), 0])),
    );

    await expect(
      deleteCourseSafely(db.prisma as never, COURSE_ID, TENANT_ID),
    ).resolves.toEqual({ count: 1 });
    expect(db.deleteMany).toHaveBeenCalledWith({
      where: { id: COURSE_ID, tenant_id: TENANT_ID },
    });
  });

  it('keeps the count inside the locked transaction, before the delete', async () => {
    const db = harness();

    await deleteCourseSafely(db.prisma as never, COURSE_ID, TENANT_ID);

    expect(db.order).toEqual(['lock', 'count', 'delete']);
    expect(db.prisma.$transaction).toHaveBeenCalledWith(expect.any(Function), {
      isolationLevel: 'Serializable',
    });
    expect(db.prisma.$queryRaw.mock.calls[0][0].strings.join('')).toContain(
      'FOR UPDATE',
    );
  });

  it('tenant-qualifies every child that has a tenant_id column', async () => {
    // Prisma connects as service_role and BYPASSES RLS, so the explicit
    // tenant_id is the only tenant scoping on this path.
    const db = harness();

    await assertNoCourseDependents(db.tx as never, COURSE_ID, TENANT_ID);

    const sql = db.cascadeSql();
    const tenantFilters = sql.match(/FILTER \(WHERE tenant_id =/g) ?? [];
    const withTenantId = LIVE_CASCADE_CHILDREN.courses.filter(
      (child) => child.hasTenantId,
    );
    expect(tenantFilters).toHaveLength(withTenantId.length);
    expect(db.cascadeValues()).toContain(TENANT_ID);
    expect(db.cascadeValues()).toContain(COURSE_ID);
  });

  it('leaves no course cascade counted by the parent foreign key alone', async () => {
    // This used to assert the opposite. course_prerequisites (both FK columns)
    // and program_courses were counted untenanted because the January baseline
    // shows no tenant_id column — but the APPLIED migration
    // 20260321000002_add_tenant_id_to_fk_tables.sql added it to all of them,
    // confirmed present in the live database. While the stale annotation
    // stood, every course delete reported foreignTenantCount 0 for these
    // tables by construction, so a row mis-stamped with another tenant looked
    // identical to none.
    const untenanted = LIVE_CASCADE_CHILDREN.courses.filter(
      (child) => !child.hasTenantId,
    );
    expect(
      untenanted.map((child) => `${child.table}.${child.fkColumn}`),
    ).toEqual([]);
  });

  it('names EVERY blocking table in one refusal, not just the first', async () => {
    const db = harness({
      'student_course_enrollments.course_id': 5,
      'course_prerequisites.prerequisite_course_id': 2,
      'discussion_forums.course_id': 4,
    });

    await expect(
      assertNoCourseDependents(db.tx as never, COURSE_ID, TENANT_ID),
    ).rejects.toThrow(
      /Cannot delete course: 11 dependent record\(s\) \(5 student_course_enrollments, 4 discussion_forums, 2 course_prerequisites\) reference it\./,
    );
  });

  it('FAILS CLOSED when the count returns no rows for a child', async () => {
    const db = harness({}, { countFailure: 'empty' });

    await expect(
      deleteCourseSafely(db.prisma as never, COURSE_ID, TENANT_ID),
    ).rejects.toThrow(LiveCascadeCountUnverifiableError);
    expect(db.deleteMany).not.toHaveBeenCalled();
  });

  it('FAILS CLOSED when the count query itself throws', async () => {
    const db = harness({}, { countFailure: 'throw' });

    await expect(
      deleteCourseSafely(db.prisma as never, COURSE_ID, TENANT_ID),
    ).rejects.toThrow(LiveCascadeCountUnverifiableError);
    expect(db.deleteMany).not.toHaveBeenCalled();
  });

  it('refuses before counting when the course belongs to another tenant', async () => {
    const db = harness({}, { parentExists: false });

    await expect(
      deleteCourseSafely(db.prisma as never, COURSE_ID, TENANT_ID),
    ).rejects.toThrow('Course not found');
    expect(db.order).toEqual(['lock']);
  });
});
