/**
 * FR-023 (BP-GRADE-DRAFT-001): a teacher reads the assessments of their own
 * current assignments in their own school, and no one else's.
 */
import { Prisma } from '@prisma/client';
import {
  ACADEMIC_PUBLICATION_LIST_A,
  academicPublicationListACapabilities,
} from '../auth/role-grants/role-grant-module-adapters';
import { ACADEMIC_PUBLICATION_OPERATIONS as OPS } from '../common/capabilities/academic-publication.capabilities';
import { admitAcademicOperation } from './academic-publication-actor.helper';
import {
  FakeAcademicDb,
  SCHOOL,
  TEACHER,
  TENANT,
  actorFor,
} from './academic-publication.spec-helper';
import { readGradeDraftAssessments } from './grade-draft-assessments.helper';

const READ = OPS.GRADE_DRAFT_ASSESSMENTS_READ;
const OTHER_SCHOOL = '22222222-2222-4222-8222-222222222299';
const COLLEAGUE = '77777777-7777-4777-8777-777777777779';
const SECTION = '44444444-4444-4444-8444-444444444441';
const COHORT = '44444444-4444-4444-8444-444444444442';
const MATHS = '55555555-5555-4555-8555-555555555551';
const id = (n: number) =>
  `aaaaaaaa-aaaa-4aaa-8aaa-${String(n).padStart(12, '0')}`;

type Where = Record<string, unknown>;

/** The Prisma filters these reads use: equality, null, gt, in, OR and nesting. */
function matches(row: unknown, where: Where): boolean {
  const record = row as Where;
  return Object.entries(where).every(([key, cond]) => {
    if (cond === undefined) return true;
    if (key === 'OR') return (cond as Where[]).some((w) => matches(record, w));
    if (key === 'AND')
      return (cond as Where[]).every((w) => matches(record, w));
    const value = record[key];
    if (cond === null || typeof cond !== 'object' || cond instanceof Date)
      return value === cond;
    const test = cond as Where;
    if ('gt' in test) return String(value) > String(test.gt);
    if ('gte' in test)
      return value !== null && (value as Date) >= (test.gte as Date);
    if ('in' in test) return (test.in as unknown[]).includes(value);
    if ('some' in test) return (value as unknown[]).length > 0;
    return value !== null && value !== undefined && matches(value, test);
  });
}

const table = <T>(rows: T[]) => ({
  findFirst: ({ where }: { where: Where }) =>
    Promise.resolve(rows.find((r) => matches(r, where)) ?? null),
  findUnique: ({ where }: { where: Where }) =>
    Promise.resolve(rows.find((r) => matches(r, where)) ?? null),
  findMany: ({ where, take }: { where: Where; take?: number }) =>
    Promise.resolve(
      rows
        .filter((r) => matches(r, where))
        .sort((a, b) =>
          String((a as Where).id).localeCompare(String((b as Where).id)),
        )
        .slice(0, take),
    ),
});

const legacy = (n: number, extra: Where = {}) => ({
  id: id(n),
  tenant_id: TENANT,
  organization_id: SCHOOL,
  deleted_at: null,
  name: `Legacy ${n}`,
  class_section_id: SECTION,
  subject_id: MATHS,
  max_marks_exact: new Prisma.Decimal(100),
  ...extra,
});

const definition = (n: number, extra: Where = {}) => ({
  id: id(n),
  tenant_id: TENANT,
  organization_id: SCHOOL,
  cohort_id: COHORT,
  subject_id: MATHS,
  component_key: `Defined ${n}`,
  assessment_definition_versions: [{ max_score: new Prisma.Decimal(40) }],
  ...extra,
});

const assignment = (teacher: string, school = SCHOOL) => ({
  tenant_id: TENANT,
  teacher_id: teacher,
  class_section_id: SECTION,
  subject_id: MATHS,
  effective_to: null,
  class_sections: {
    id: SECTION,
    class_id: COHORT,
    name: 'Form 2 East',
    classes: { organization_id: school },
    programs: null,
  },
  subjects: { id: MATHS, name: 'Mathematics', code: 'MATH', category: null },
});

function school(
  assignments: unknown[],
  assessments: unknown[] = [legacy(1)],
  definitions: unknown[] = [definition(2)],
) {
  return {
    // Dev's rule: an assignment counts only with a live record at its school.
    staff: table([
      {
        tenant_id: TENANT,
        organization_id: SCHOOL,
        user_id: TEACHER,
        deleted_at: null,
        employment_status: 'active',
        termination_date: null,
        resignation_date: null,
        contract_end_date: null,
      },
    ]),
    access_grants: table([]),
    tenants: table([{ id: TENANT, timezone: 'UTC' }]),
    class_subjects: table(assignments),
    timetable_entries: table([]),
    assessments: table(assessments),
    assessment_definitions: table(definitions),
  } as never;
}

const read = (prisma: never, query: { cursor?: string; limit?: number } = {}) =>
  readGradeDraftAssessments(prisma, actorFor(TEACHER, READ), query);

function granted(role: string | null) {
  const db = new FakeAcademicDb();
  db.tables.profiles = [
    {
      id: TEACHER,
      tenant_id: TENANT,
      organization_id: SCHOOL,
      school_id: null,
    },
  ];
  db.tables.organizations = [
    {
      id: SCHOOL,
      tenant_id: TENANT,
      type: 'school',
      is_active: true,
      archived_at: null,
    },
  ];
  db.tables.access_grants = role
    ? [
        {
          id: '88888888-8888-4888-8888-888888888881',
          tenant_id: TENANT,
          scope_kind: 'SCHOOL',
          organization_id: SCHOOL,
          principal_id: TEACHER,
          role,
          status: 'ACTIVE',
          effective_from: new Date(Date.now() - 86_400_000),
          effective_to: null,
        },
      ]
    : [];
  return db.asPrisma();
}

const request = (roles: string[] = []) =>
  ({
    user: { sub: TEACHER, tenant_id: TENANT },
    authorizedRoles: roles,
    organizationScope: { tenantWide: false, organizationIds: [SCHOOL] },
  }) as never;

describe('BP-GRADE-DRAFT-001 FR-023 teacher assessment list: admission', () => {
  it('BP-GRADE-DRAFT-001 FR-023 is bound to the draft duty alone', () => {
    expect(ACADEMIC_PUBLICATION_LIST_A[READ]).toBe('BP-GRADE-DRAFT-001');
    expect(
      academicPublicationListACapabilities(OPS.GRADE_PUBLISHED_READ),
    ).not.toContain('BP-GRADE-DRAFT-001');
  });

  it('BP-GRADE-DRAFT-001 FR-023 admits a stored teacher grant and refuses a role label alone', async () => {
    await expect(
      admitAcademicOperation(granted('teacher'), request(), READ),
    ).resolves.toMatchObject({
      organizationId: SCHOOL,
      actorId: TEACHER,
    });
    await expect(
      admitAcademicOperation(granted(null), request(['teacher']), READ),
    ).rejects.toMatchObject({
      code: 'ACADEMIC.CAPABILITY.NOT_GRANTED',
    });
  });
});

describe('BP-GRADE-DRAFT-001 FR-023 teacher assessment list: rows', () => {
  it('BP-GRADE-DRAFT-001 FR-023 lists both kinds of assessment for the assigned class and subject', async () => {
    const page = await read(
      school(
        [assignment(TEACHER)],
        [
          legacy(1),
          legacy(3, { subject_id: '55555555-5555-4555-8555-555555555559' }),
          legacy(4, { organization_id: OTHER_SCHOOL }),
          legacy(5, { deleted_at: new Date() }),
        ],
      ),
    );
    expect(page).toEqual({
      items: [
        {
          id: id(1),
          name: 'Legacy 1',
          subject_name: 'Mathematics',
          class_name: 'Form 2 East',
          max_value: '100',
        },
        {
          id: id(2),
          name: 'Defined 2',
          subject_name: 'Mathematics',
          class_name: 'Form 2 East',
          max_value: '40',
        },
      ],
      pagination: 'LIVE_KEYSET',
      next_cursor: null,
    });
  });

  it('BP-GRADE-DRAFT-001 FR-023 shows nothing without the assignment, or to a teacher of another school', async () => {
    await expect(read(school([assignment(COLLEAGUE)]))).resolves.toMatchObject({
      items: [],
    });
    await expect(
      read(school([assignment(TEACHER, OTHER_SCHOOL)])),
    ).resolves.toMatchObject({ items: [] });
  });

  it('BP-GRADE-DRAFT-001 FR-023 a cursor naming a row of another school pages like one naming no row', async () => {
    const own = [legacy(1), legacy(3)];
    const foreign = legacy(2, { organization_id: OTHER_SCHOOL });
    const cursor = foreign.id;
    await expect(
      read(school([assignment(TEACHER)], [...own, foreign], []), { cursor }),
    ).resolves.toEqual(
      await read(school([assignment(TEACHER)], own, []), { cursor }),
    );
  });

  it('BP-GRADE-DRAFT-001 FR-023 pages both kinds by one keyset of at most 100', async () => {
    const assessments = Array.from({ length: 60 }, (_, i) => legacy(2 * i + 1));
    const definitions = Array.from({ length: 41 }, (_, i) =>
      definition(2 * i + 2),
    );
    const prisma = school([assignment(TEACHER)], assessments, definitions);
    const first = await read(prisma, { limit: 1000 });
    expect(first.items).toHaveLength(100);
    expect(first.next_cursor).toBe(first.items[99].id);
    const second = await read(prisma, { cursor: first.next_cursor! });
    expect(second.items).toHaveLength(1);
    expect(second.next_cursor).toBeNull();
  });
});
