import { Prisma } from '@prisma/client';

/**
 * In-memory stand-in for the tables of the LMS assignment model. It enforces what the
 * migration enforces at SQL level (unique keys answer P2002; append-only tables refuse
 * UPDATE) so service specs exercise real replay, race and retention behaviour. It is a
 * spec helper only; the SQL itself is proved by supabase/migrations/tests.
 */
type Row = Record<string, unknown>;
type Where = Record<string, unknown>;

/** Range filters in the model tables compare numbers, strings or dates. */
const ordered = (value: unknown) => value as number | string | Date;

function matches(row: Row, where: Where | undefined): boolean {
  if (!where) return true;
  return Object.entries(where).every(([key, want]) => {
    if (key === 'OR') {
      return (want as Where[]).some((w) => matches(row, w));
    }
    const have = row[key];
    if (want === null) return have === null || have === undefined;
    if (typeof want === 'object' && !(want instanceof Date)) {
      if ('in' in want) return (want.in as unknown[]).includes(have);
      if ('gt' in want) return ordered(have) > ordered(want.gt);
      if ('gte' in want) return ordered(have) >= ordered(want.gte);
      if ('lt' in want) return ordered(have) < ordered(want.lt);
      if ('not' in want) return have !== want.not;
      // A relation filter (for example class_sections): the fake does not model it.
      return true;
    }
    if (want instanceof Date) return have instanceof Date && +have === +want;
    return have === want;
  });
}

const p2002 = () =>
  new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
    code: 'P2002',
    clientVersion: 'test',
  });

type Undo = () => void;

export class FakeTable {
  rows: Row[] = [];
  private serial = 0;
  constructor(
    private readonly name: string,
    private readonly uniques: string[][] = [],
    private readonly appendOnly = false,
  ) {}

  private clone(row: Row): Row {
    return { ...row };
  }

  create = jest.fn(({ data }: { data: Row }, journal?: Undo[]) => {
    const row: Row = {
      id: `${this.name}-${++this.serial}`,
      created_at: new Date(),
      updated_at: new Date(),
      derived_at: new Date(),
      decided_at: new Date(),
      occurred_at: new Date(),
      ...data,
    };
    for (const [k, v] of Object.entries(row)) {
      if (v === Prisma.DbNull) row[k] = null;
    }
    for (const key of this.uniques) {
      if (
        this.rows.some((r) =>
          key.every((k) => r[k] !== undefined && r[k] === row[k]),
        )
      ) {
        return Promise.reject(p2002());
      }
    }
    this.rows.push(row);
    journal?.push(() => {
      this.rows = this.rows.filter((r) => r !== row);
    });
    return Promise.resolve(this.clone(row));
  });

  findFirst = jest.fn((args: { where?: Where; orderBy?: Row } = {}) => {
    const found = this.sorted(args).find((r) => matches(r, args.where));
    return Promise.resolve(found ? this.clone(found) : null);
  });

  findFirstOrThrow = jest.fn(async (args: { where?: Where } = {}) => {
    const found = await this.findFirst(args);
    if (!found) throw new Error(`${this.name}: not found`);
    return found;
  });

  findUnique = jest.fn(async (args: { where: Where }) => this.findFirst(args));

  findMany = jest.fn(
    (args: { where?: Where; orderBy?: Row; take?: number } = {}) => {
      const out = this.sorted(args).filter((r) => matches(r, args.where));
      return Promise.resolve(
        out.slice(0, args.take ?? out.length).map((r) => this.clone(r)),
      );
    },
  );

  updateMany = jest.fn(
    ({ where, data }: { where: Where; data: Row }, journal?: Undo[]) => {
      if (this.appendOnly) return Promise.reject(new Error('lms.append_only'));
      const hit = this.rows.filter((r) => matches(r, where));
      for (const row of hit) {
        const before = { ...row };
        journal?.push(() => Object.assign(row, before));
        for (const [k, v] of Object.entries(data)) {
          row[k] =
            v && typeof v === 'object' && 'increment' in v
              ? (row[k] as number) + (v.increment as number)
              : v;
        }
      }
      return Promise.resolve({ count: hit.length });
    },
  );

  private sorted(args: { orderBy?: Row }): Row[] {
    const entry = Object.entries(args.orderBy ?? {})[0];
    if (!entry) return this.rows;
    const [key, dir] = entry;
    return [...this.rows].sort(
      (a, b) =>
        (ordered(a[key]) > ordered(b[key])
          ? 1
          : ordered(a[key]) < ordered(b[key])
            ? -1
            : 0) * (dir === 'desc' ? -1 : 1),
    );
  }
}

export function buildFakePrisma(seed: { timezone?: string } = {}) {
  const t = {
    profiles: new FakeTable('profiles'),
    students: new FakeTable('students'),
    tenants: new FakeTable('tenants'),
    lms_assignments: new FakeTable('lms_assignments'),
    lms_assignment_policy_versions: new FakeTable(
      'policy',
      [['tenant_id', 'assignment_id', 'version']],
      true,
    ),
    lms_assignment_transitions: new FakeTable(
      'transition',
      [['tenant_id', 'intent_id']],
      true,
    ),
    lms_assignment_attempts: new FakeTable('attempt', [
      ['tenant_id', 'assignment_id', 'student_id', 'attempt_no'],
      ['tenant_id', 'intent_id'],
    ]),
    lms_attempt_versions: new FakeTable(
      'version',
      [
        ['attempt_id', 'version_no'],
        ['tenant_id', 'intent_id'],
      ],
      true,
    ),
    lms_submission_receipts: new FakeTable(
      'receipt',
      [['attempt_version_id']],
      true,
    ),
    lms_lateness_facts: new FakeTable(
      'fact',
      [['receipt_id', 'policy_version']],
      true,
    ),
    lms_lateness_consequences: new FakeTable(
      'consequence',
      [
        ['tenant_id', 'lateness_fact_id'],
        ['tenant_id', 'intent_id'],
      ],
      true,
    ),
    audit_logs: new FakeTable('audit'),
    student_enrollments: new FakeTable('enrolment'),
    student_course_enrollments: new FakeTable('course-enrolment'),
    course_offerings: new FakeTable('offering'),
    class_subjects: new FakeTable('class-subject'),
    user_roles: new FakeTable('role'),
    assessment_definition_versions: new FakeTable('component'),
    lms_accommodation_partitions: new FakeTable('accommodation'),
  };
  // FR-004: the accommodation partition rows the fixtures' policy pointers name.
  for (const organization_id of ['school-x', 'school-y', 'school-b', 'o1']) {
    t.lms_accommodation_partitions.rows.push({
      id: 'a0000000-0000-4000-8000-0000000acc01',
      tenant_id: 'tenant-1',
      organization_id,
    });
  }
  t.tenants.rows.push({
    id: 'tenant-1',
    timezone: seed.timezone ?? 'Africa/Nairobi',
  });
  const prisma: Record<string, unknown> = { ...t };
  // A failed transaction undoes only its own writes, so interleaved requests stay isolated.
  prisma.$transaction = jest.fn(
    async (fn: (tx: unknown) => Promise<unknown>) => {
      const journal: Undo[] = [];
      const tx: Record<string, unknown> = {
        $queryRaw: (
          _parts: TemplateStringsArray,
          tenant: string,
          school: string,
          id: string,
        ) =>
          t.lms_accommodation_partitions.rows.filter(
            (row) =>
              row.tenant_id === tenant &&
              row.organization_id === school &&
              row.id === id,
          ),
      };
      for (const [name, table] of Object.entries(t)) {
        tx[name] = {
          findFirst: table.findFirst,
          findFirstOrThrow: table.findFirstOrThrow,
          findUnique: table.findUnique,
          findMany: table.findMany,
          create: (args: { data: Row }) => table.create(args, journal),
          updateMany: (args: { where: Where; data: Row }) =>
            table.updateMany(args, journal),
        };
      }
      try {
        return await fn(tx);
      } catch (error) {
        for (const undo of journal.reverse()) undo();
        throw error;
      }
    },
  );
  return { prisma, tables: t };
}

/** One published class-subject assignment with a bound policy and one enrolled learner. */
export function seedPublishedAssignment(
  tables: ReturnType<typeof buildFakePrisma>['tables'],
  policy: Record<string, unknown> = {},
) {
  tables.profiles.rows.push(
    { id: 'u-student', tenant_id: 'tenant-1' },
    { id: 'u-teacher', tenant_id: 'tenant-1' },
  );
  tables.students.rows.push({
    id: 'stu-1',
    profile_id: 'u-student',
    tenant_id: 'tenant-1',
    organization_id: 'school-x',
    deleted_at: null,
  });
  tables.student_enrollments.rows.push({
    id: 'en-1',
    tenant_id: 'tenant-1',
    student_id: 'stu-1',
    status: 'enrolled',
    deleted_at: null,
    updated_at: new Date('2026-09-01T00:00:00Z'),
  });
  tables.lms_assignments.rows.push({
    id: 'asg-1',
    tenant_id: 'tenant-1',
    organization_id: 'school-x',
    anchor_kind: 'class_subject',
    class_id: 'cl1',
    subject_id: 's1',
    course_offering_id: null,
    course_id: null,
    lifecycle_state: 'published',
    policy_version: 1,
    assignment_version: 2,
    created_by: 'u-teacher',
    creator_assignment_version: 'roles:admin',
    submission_format: 'text_entry',
    title: 'HW',
    description: 'd',
    instructions: null,
    max_score: null,
    due_date: null,
    allow_late_submission: false,
    late_penalty_percent: null,
    is_published: false,
  });
  tables.lms_assignment_policy_versions.rows.push({
    id: 'pol-1',
    tenant_id: 'tenant-1',
    assignment_id: 'asg-1',
    version: 1,
    kind: 'publish',
    due_instant: new Date('2026-11-20T11:00:00Z'),
    tz_name: 'Africa/Nairobi',
    tz_calendar_version: 'tzdata-test/gregory',
    submission_format: 'text_entry',
    text_max_chars: 100,
    attempts_allowed: 1,
    ...policy,
  });
}
