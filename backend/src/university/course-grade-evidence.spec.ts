/**
 * J072: the published final exam result is the course grade. Publication and
 * correction write the next achievement version in the caller's transaction.
 */
import { Prisma } from '@prisma/client';
import { writeCourseGradeEvidence } from './course-grade-evidence.helper';

type Row = Record<string, unknown>;

const TENANT = 't1';
const SCHOOL = 's1';

function world() {
  const tables: Record<string, Row[]> = {
    university_exam_registrations: [
      {
        id: 'exam-1',
        tenant_id: TENANT,
        student_id: 'learner',
        course_registration_id: 'enrolment-1',
      },
    ],
    tertiary_course_enrolments: [
      {
        id: 'enrolment-1',
        tenant_id: TENANT,
        organization_id: SCHOOL,
        student_id: 'learner',
        offering_id: 'offering-1',
      },
    ],
    tertiary_course_enrolment_ends: [],
    students: [{ id: 'learner', tenant_id: TENANT, profile_id: 'account-1' }],
    course_offerings: [
      {
        id: 'offering-1',
        tenant_id: TENANT,
        organization_id: SCHOOL,
        courses: { course_code: 'MTH101' },
      },
    ],
    university_exam_mark_entries: [
      { id: 'mark-1', tenant_id: TENANT, mark: new Prisma.Decimal('72.50') },
      { id: 'mark-2', tenant_id: TENANT, mark: new Prisma.Decimal('30.00') },
    ],
    tertiary_achievement_evidence: [],
    university_exam_grading_policies: [],
  };
  const matching = (name: string, where: Row) =>
    tables[name].filter((r) =>
      Object.entries(where).every(([k, v]) => r[k] === v),
    );
  const model = (name: string) => ({
    findFirst: ({ where, orderBy }: { where: Row; orderBy?: Row }) => {
      const rows = matching(name, where);
      if (orderBy) {
        rows.sort(
          (a, b) =>
            (b.achievement_version as number) -
            (a.achievement_version as number),
        );
      }
      return Promise.resolve(rows[0] ?? null);
    },
    create: ({ data }: { data: Row }) => {
      tables[name].push(data);
      return Promise.resolve(data);
    },
  });
  const tx = Object.fromEntries(
    Object.keys(tables).map((name) => [name, model(name)]),
  ) as unknown as Prisma.TransactionClient;
  const publish = (markId = 'mark-1', passMark: string | null = '50.00') => {
    tables.university_exam_grading_policies = [
      {
        tenant_id: TENANT,
        pass_mark: passMark === null ? null : new Prisma.Decimal(passMark),
      },
    ];
    return writeCourseGradeEvidence(tx, {
      tenantId: TENANT,
      publisherId: 'publisher',
      registrationId: 'exam-1',
      markId,
    });
  };
  return { tables, publish };
}

describe('J072 course grade evidence from a published exam result', () => {
  it('writes the course of the enrolment, passed by the configured mark', async () => {
    const w = world();
    await w.publish();
    expect(w.tables.tertiary_achievement_evidence).toEqual([
      {
        tenant_id: TENANT,
        organization_id: SCHOOL,
        student_id: 'learner',
        course_key: 'MTH101',
        achievement_version: 1,
        grade_state: 'published',
        enrolment_id: 'enrolment-1',
        mark: new Prisma.Decimal('72.50'),
        passed: true,
      },
    ]);
  });

  it('a correction adds the next version and decides anew', async () => {
    const w = world();
    await w.publish();
    await w.publish('mark-2');
    expect(
      w.tables.tertiary_achievement_evidence.map((e) => [
        e.achievement_version,
        e.passed,
      ]),
    ).toEqual([
      [1, true],
      [2, false],
    ]);
  });

  it('records not passed when no pass mark is configured', async () => {
    const w = world();
    await w.publish('mark-1', null);
    expect(w.tables.tertiary_achievement_evidence[0].passed).toBe(false);
  });

  it.each([
    ['names no enrolment of that learner', 'tertiary_course_enrolments'],
    ['is of another learner', 'university_exam_registrations'],
  ])('grades nothing when the result %s', async (_name, table) => {
    const w = world();
    w.tables[table][0].student_id = 'someone-else';
    await w.publish();
    expect(w.tables.tertiary_achievement_evidence).toHaveLength(0);
  });

  it('grades nothing for an ended enrolment', async () => {
    const w = world();
    w.tables.tertiary_course_enrolment_ends.push({
      tenant_id: TENANT,
      organization_id: SCHOOL,
      enrolment_id: 'enrolment-1',
    });
    await w.publish();
    expect(w.tables.tertiary_achievement_evidence).toHaveLength(0);
  });

  it('nobody publishes their own grade', async () => {
    const w = world();
    w.tables.students[0].profile_id = 'publisher';
    await expect(w.publish()).rejects.toMatchObject({ status: 403 });
    expect(w.tables.tertiary_achievement_evidence).toHaveLength(0);
  });
});
