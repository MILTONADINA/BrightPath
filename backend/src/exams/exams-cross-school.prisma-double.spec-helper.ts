/**
 * In-memory Prisma double for the exams cross-school specs (SEC-009).
 *
 * It EVALUATES the `where` the service sends — scalar equality, `in`, `not`,
 * null, AND/OR and one level of relation traversal — so a query that omits the
 * school predicate observably returns or changes a sibling school's row. A
 * filter shape the evaluator does not know throws instead of being guessed, so
 * a test can never pass by an unevaluated predicate.
 */
export type Row = Record<string, unknown>;
type Where = Record<string, unknown>;

/** table -> relation name -> [foreign key on this table, target table]. */
const RELATIONS: Record<string, Record<string, [string, string]>> = {
  exam_timetable_entries: {
    exam_sessions: ['exam_session_id', 'exam_sessions'],
    subjects: ['subject_id', 'subjects'],
  },
  exam_seating: {
    exam_timetable_entries: [
      'exam_timetable_entry_id',
      'exam_timetable_entries',
    ],
    students: ['student_id', 'students'],
  },
  invigilator_assignments: {
    exam_timetable_entries: [
      'exam_timetable_entry_id',
      'exam_timetable_entries',
    ],
    staff: ['staff_id', 'staff'],
  },
  grades: {
    students: ['student_id', 'students'],
    assessments: ['assessment_id', 'assessments'],
  },
  assessments: { classes: ['class_section_id', 'classes'] },
  class_sections: { classes: ['class_id', 'classes'] },
  student_enrollments: { students: ['student_id', 'students'] },
};

const isObj = (v: unknown): v is Where =>
  typeof v === 'object' &&
  v !== null &&
  !Array.isArray(v) &&
  !(v instanceof Date);

export class ExamsPrismaDouble {
  readonly tables: Record<string, Row[]> = {};
  readonly writes: string[] = [];
  /** Text + bound values of every raw SQL statement the service ran. */
  readonly raw: string[] = [];
  private seq = 0;

  constructor(seed: Record<string, Row[]>) {
    for (const [name, rows] of Object.entries(seed)) {
      this.tables[name] = rows.map((r) => ({ ...r }));
    }
    for (const name of [
      'exam_sessions',
      'exam_timetable_entries',
      'exam_seating',
      'invigilator_assignments',
      'students',
      'staff',
      'subjects',
      'academic_years',
      'terms',
      'assessments',
      'grades',
      'classes',
      'class_sections',
      'student_enrollments',
      'tenants',
      'exam_timetable_slots',
      'organizations',
      'profiles',
      'courses',
      'practice_test_results',
    ]) {
      this.tables[name] ??= [];
    }
  }

  private matches(table: string, row: Row, where: Where): boolean {
    for (const [key, filter] of Object.entries(where)) {
      if (filter === undefined) continue;
      if (key === 'AND') {
        const parts = Array.isArray(filter) ? filter : [filter];
        if (!parts.every((p) => isObj(p) && this.matches(table, row, p)))
          return false;
        continue;
      }
      if (key === 'OR') {
        if (!Array.isArray(filter)) throw new Error('OR must be an array');
        if (!filter.some((p) => isObj(p) && this.matches(table, row, p)))
          return false;
        continue;
      }
      if (key === 'NOT') throw new Error('NOT is not evaluated');
      const rel = RELATIONS[table]?.[key];
      if (rel) {
        const [fk, target] = rel;
        const related = this.tables[target].find((r) => r.id === row[fk]);
        if (!related || !isObj(filter)) return false;
        const inner = isObj(filter.is) ? filter.is : filter;
        if (!this.matches(target, related, inner)) return false;
        continue;
      }
      if (!this.scalar(row[key], filter, `${table}.${key}`)) return false;
    }
    return true;
  }

  private scalar(value: unknown, filter: unknown, label: string): boolean {
    if (filter === null) return value === null || value === undefined;
    if (!isObj(filter)) return value === filter;
    const keys = Object.keys(filter).filter((k) => filter[k] !== undefined);
    if (keys.length === 1 && keys[0] === 'in')
      return (filter.in as unknown[]).includes(value);
    if (keys.length === 1 && keys[0] === 'equals')
      return value === filter.equals;
    if (keys.length === 1 && keys[0] === 'not') return value !== filter.not;
    throw new Error(`Double cannot evaluate filter on ${label}`);
  }

  private select(table: string, where: Where = {}): Row[] {
    return this.tables[table].filter((r) => this.matches(table, r, where));
  }

  private count_(row: Row, include?: Where): Row {
    const count = isObj(include?._count) ? include._count : {};
    const select = isObj(count.select) ? count.select : {};
    const relationCount = (target: string, foreignKey: string): number => {
      const projection = select[target];
      const where =
        isObj(projection) && isObj(projection.where) ? projection.where : {};
      return this.select(target, { ...where, [foreignKey]: row.id }).length;
    };
    return {
      ...row,
      _count: {
        exam_timetable_entries: relationCount(
          'exam_timetable_entries',
          'exam_session_id',
        ),
        exam_seating: relationCount('exam_seating', 'exam_timetable_entry_id'),
        invigilator_assignments: relationCount(
          'invigilator_assignments',
          'exam_timetable_entry_id',
        ),
      },
    };
  }

  private delegate(table: string) {
    const ok = <T>(value: T): Promise<T> => Promise.resolve(value);
    return {
      findFirst: (a: { where?: Where }) =>
        ok(this.select(table, a.where)[0] ?? null),
      findMany: (a: { where?: Where; take?: number; include?: Where }) =>
        ok(
          this.select(table, a.where)
            .slice(0, a.take)
            .map((r) => this.count_(r, a.include)),
        ),
      findUnique: (a: { where: Where }) =>
        ok(this.select(table, a.where)[0] ?? null),
      groupBy: (a: { by: string[]; where?: Where }) => {
        const seen = new Map<string, Row>();
        for (const r of this.select(table, a.where)) {
          const key = a.by.map((k) => String(r[k])).join('|');
          seen.set(key, Object.fromEntries(a.by.map((k) => [k, r[k]])));
        }
        return ok([...seen.values()]);
      },
      count: (a: { where?: Where }) => ok(this.select(table, a.where).length),
      create: (a: { data: Row }) => {
        const row = { id: `new-${(this.seq += 1)}`, ...a.data };
        this.tables[table].push(row);
        this.writes.push(`${table}.create`);
        return ok(row);
      },
      createMany: (a: { data: Row[] }) => {
        for (const d of a.data)
          this.tables[table].push({ id: `new-${(this.seq += 1)}`, ...d });
        this.writes.push(`${table}.createMany`);
        return ok({ count: a.data.length });
      },
      update: (a: { where: Where; data: Row }) => {
        const row = this.select(table, a.where)[0];
        if (!row)
          return Promise.reject(new Error('Record to update not found.'));
        Object.assign(row, a.data);
        this.writes.push(`${table}.update`);
        return ok(row);
      },
      updateMany: (a: { where: Where; data: Row }) => {
        const hit = this.select(table, a.where);
        for (const row of hit) Object.assign(row, a.data);
        this.writes.push(`${table}.updateMany`);
        return ok({ count: hit.length });
      },
      deleteMany: (a: { where: Where }) => {
        const hit = new Set(this.select(table, a.where));
        this.tables[table] = this.tables[table].filter((r) => !hit.has(r));
        this.writes.push(`${table}.deleteMany`);
        return ok({ count: hit.size });
      },
    };
  }

  /** The PrismaService stand-in handed to Test.createTestingModule. */
  build() {
    const names = Object.keys(this.tables);
    const delegates = Object.fromEntries(
      names.map((n) => [n, this.delegate(n)]),
    );
    const sqlText = (v: unknown): string =>
      isObj(v) && typeof v.sql === 'string'
        ? `${v.sql} ${JSON.stringify(v.values)}`
        : JSON.stringify(v);
    return {
      ...delegates,
      $queryRaw: (first: unknown, ...vals: unknown[]) => {
        this.raw.push(
          Array.isArray(first)
            ? `${first.join('?')} ${vals.map(sqlText).join(' ')}`
            : sqlText(first),
        );
        return Promise.resolve([]);
      },
      $transaction: async (fn: (tx: unknown) => Promise<unknown>) =>
        fn({ ...delegates, $executeRaw: () => Promise.resolve(1) }),
    };
  }
}
