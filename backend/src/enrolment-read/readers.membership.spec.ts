/**
 * The membership branch of every reader, on the recording fake store. The same
 * behaviour is proved on the whole migration chain by the repo-contract tests.
 */
import { Prisma } from '@prisma/client';
import { readGradeDraftCohort } from '../academic-publication/grade-draft-cohort.helper';
import * as gradeTarget from '../academic-publication/grade-target.helper';
import type { AcademicActor } from '../academic-publication/academic-publication-actor.helper';
import { loadConfiguredRoster } from '../attendance/attendance-configured-session.helper';
import { validateStudentEnrollmentsForClass } from '../attendance/attendance-entries-enrollment.helper';
import { ACADEMIC_PUBLICATION_OPERATIONS } from '../common/capabilities/academic-publication.capabilities';
import { taughtByStaffWithMembers } from '../common/student-taught-by-staff.helper';
import {
  captureCohort,
  type PublishedVersion,
} from '../finance-collection/obligations/finance-obligation-capture.helper';
import {
  decideBatchItem,
  type IssueContext,
} from '../finance-collection/obligations/finance-obligation-issue.helper';
import { listStudentsPage } from '../students/students-list-page.helper';
import {
  DAY,
  fakeDb,
  prismaDouble,
  SCHOOL,
} from './enrolment-read-fake.spec-helper';
import { billableMemberships, feeRoster } from './fee-roster.helper';
import { classFilter, withMembershipClasses } from './student-list.helper';

const store = {
  memberships: [
    { id: 'm1', learner: 'l1', cohort: 'linked' },
    { id: 'm2', learner: 'l2', cohort: 'unlinked' },
  ],
  links: { linked: 's1' },
};

function fakes() {
  return {
    ...fakeDb(store),
    classes: {
      findFirst: jest.fn().mockResolvedValue({ organization_id: 'o1' }),
    },
    terms: {
      findFirst: jest.fn().mockResolvedValue({ end_date: DAY('2026-04-30') }),
    },
    academic_years: { findMany: jest.fn().mockResolvedValue([{ id: 'y1' }]) },
    grade_versions: { findMany: jest.fn().mockResolvedValue([]) },
  };
}

const actor: AcademicActor = {
  ...SCHOOL,
  actorId: 'a1',
  roles: [],
  operation: ACADEMIC_PUBLICATION_OPERATIONS.GRADE_DRAFT_SAVE,
};
const assessment: gradeTarget.GradeAssessmentTarget = {
  id: 'as1',
  classReferenceId: 's1',
  subjectId: 'sub1',
  maxValue: new Prisma.Decimal(10),
};
const version: PublishedVersion = {
  id: 'v1',
  organizationId: 'o1',
  academicYearId: 'y1',
  cohortAllGrades: false,
  cohortGradeLevelId: 'g4',
  currency: 'KES',
  dueRule: null,
  dueOffset: null,
  lines: [],
};

afterEach(() => jest.restoreAllMocks());

describe('FR-016 readers with memberships', () => {
  it('AC5 attendance adds placed members to the roster and the entry guard', async () => {
    await expect(
      loadConfiguredRoster(
        prismaDouble(fakes()),
        't1',
        'o1',
        'class-1',
        DAY('2026-04-01'),
      ),
    ).resolves.toEqual(['l1']);
    const check = (ids: string[], client = fakes()) =>
      validateStudentEnrollmentsForClass(
        prismaDouble(client),
        ids,
        'class-1',
        't1',
        DAY('2026-04-01'),
      );
    await expect(check(['l1'])).resolves.toBeUndefined();
    await expect(check(['l2'])).rejects.toThrow('not enrolled');
    const noClass = fakes();
    noClass.classes.findFirst.mockResolvedValue(null);
    await expect(check(['l1'], noClass)).rejects.toThrow('not enrolled');
  });

  it('AC5 grades add placed members and keep the sheet bounded and labelled', async () => {
    const client = fakes();
    client.students.findMany.mockResolvedValue([
      { id: 'l1', admission_number: 'ADM-1', profiles: null },
    ]);
    const db = prismaDouble(client);
    await expect(
      gradeTarget.loadRosterLearnerIds(db, actor, assessment),
    ).resolves.toEqual(['l1']);
    await expect(
      gradeTarget.assertLearnerOnRoster(db, actor, assessment, 'l1'),
    ).resolves.toBeUndefined();
    jest
      .spyOn(gradeTarget, 'loadScopedAssessment')
      .mockResolvedValue(assessment);
    jest.spyOn(gradeTarget, 'assertLiveAssignment').mockResolvedValue();
    const sheet = await readGradeDraftCohort(db, actor, 'as1');
    expect(sheet.learners).toEqual([{ learner_id: 'l1', label: 'ADM-1' }]);
    client.student_enrollments.findMany.mockImplementation(() =>
      Promise.resolve([
        {
          id: 'e9',
          student_id: 'l9',
          academic_year_id: 'y1',
          class_section_id: 's1',
          grade_level_id: 'g4',
        },
      ]),
    );
    const both = await readGradeDraftCohort(db, actor, 'as1');
    expect(both.learners.map((l) => l.learner_id)).toEqual(['l1', 'l9']);
  });

  it('AC6 fee capture takes a member once and lists the one it cannot place', async () => {
    await expect(
      captureCohort(prismaDouble(fakes()), 't1', version, 'term-1'),
    ).resolves.toEqual([
      { student_id: 'l1', enrollment_id: 'm1', grade_level_id: 'g4' },
      { student_id: 'l2', enrollment_id: null, grade_level_id: null },
    ]);
    const spoken = fakes();
    spoken.student_enrollments.findMany
      .mockImplementationOnce(() => Promise.resolve([]))
      .mockImplementationOnce(() =>
        Promise.resolve([
          {
            id: 'e2',
            student_id: 'l2',
            academic_year_id: 'y1',
            class_section_id: 's1',
            grade_level_id: 'g4',
          },
        ]),
      );
    await expect(
      captureCohort(prismaDouble(spoken), 't1', version, null),
    ).resolves.toEqual([
      { student_id: 'l1', enrollment_id: 'm1', grade_level_id: 'g4' },
    ]);
  });

  it('AC6 the fee roster honours year, grade and term', async () => {
    const scope = {
      ...SCHOOL,
      academicYearId: 'y1',
      gradeLevelId: null,
      termId: 'term-1',
    };
    const early = fakes();
    early.terms.findFirst.mockResolvedValue({ end_date: DAY('2026-01-01') });
    const before = await feeRoster(prismaDouble(early), scope);
    expect([before.placed, before.unplaced]).toEqual([[], []]);
    early.terms.findFirst.mockResolvedValue(null);
    expect((await feeRoster(prismaDouble(early), scope)).placed).toEqual([]);
    expect(
      (
        await feeRoster(prismaDouble(fakes()), {
          ...scope,
          gradeLevelId: 'g5',
        })
      ).placed,
    ).toEqual([]);
  });

  it('AC6 one billable membership per section; two sections are ambiguous', () => {
    const row = (learnerId: string, membershipId: string, section: string) => ({
      learnerId,
      membershipId,
      classSectionId: section,
    });
    expect([
      ...billableMemberships([
        row('a', 'm2', 's1'),
        row('a', 'm1', 's1'),
        row('b', 'm3', 's1'),
        row('b', 'm4', 's2'),
      ]),
    ]).toEqual([
      ['a', 'm1'],
      ['b', null],
    ]);
  });

  it('AC10 a withdrawn member with an enrolled legacy row is captured and scoped', async () => {
    const client = {
      ...fakes(),
      ...fakeDb({
        memberships: [
          { id: 'm9', learner: 'l9', cohort: 'linked', endedOn: '2026-03-01' },
        ],
        links: { linked: 's1' },
      }),
      terms: fakes().terms,
    };
    // Superseded for the billed rows; matched again for the withdrawn list.
    client.student_enrollments.findMany
      .mockImplementationOnce(() => Promise.resolve([]))
      .mockImplementationOnce(() =>
        Promise.resolve([
          {
            id: 'e9',
            student_id: 'l9',
            academic_year_id: 'y1',
            class_section_id: 's1',
            grade_level_id: 'g4',
          },
        ]),
      );
    await expect(
      captureCohort(prismaDouble(client), 't1', version, null),
    ).resolves.toEqual([
      { student_id: 'l9', enrollment_id: 'e9', grade_level_id: null },
    ]);
    const [, [second]] = client.student_enrollments.findMany.mock.calls;
    expect(JSON.stringify(second.where)).toContain(
      '"students":{"tenant_id":"t1","organization_id":"o1","deleted_at":null}',
    );
    expect(JSON.stringify(second.where)).toContain('"tenant_id":"t1"');
  });

  it('AC6 issue revalidates a membership item and refuses an unknown one', async () => {
    const tx = {
      ...fakes(),
      $queryRaw: jest.fn(),
      finance_obligation_batch_items: {
        findFirst: jest.fn(),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      invoices: { findFirst: jest.fn().mockResolvedValue({ id: 'already' }) },
      audit_logs: { create: jest.fn().mockResolvedValue({ id: 'audit' }) },
      student_enrollments: { findFirst: jest.fn().mockResolvedValue(null) },
    };
    Object.assign(tx.students, {
      findFirst: jest.fn().mockResolvedValue({ id: 'l1' }),
    });
    const ctx: IssueContext = {
      tenantId: 't1',
      actorId: 'a1',
      batch: {
        id: 'b1',
        organization_id: 'o1',
        academic_year_id: 'y1',
        term_id: null,
        currency: 'KES',
        issue_date: DAY('2026-01-05'),
        due_date: DAY('2026-02-05'),
      },
      version: { ...version, cohortAllGrades: true },
    };
    const reasonFor = async (enrollment_id: string | null) => {
      tx.finance_obligation_batch_items.findFirst.mockResolvedValue({
        id: 'i1',
        student_id: 'l1',
        enrollment_id,
        outcome: 'pending',
      });
      tx.finance_obligation_batch_items.updateMany.mockClear();
      await decideBatchItem(prismaDouble(tx), ctx, 'i1');
      const [[{ data }]] =
        tx.finance_obligation_batch_items.updateMany.mock.calls;
      return data.refusal_reason;
    };
    await expect(reasonFor('m1')).resolves.toBe('existing_obligation');
    await expect(reasonFor('gone')).resolves.toBe('stale_enrollment');
    await expect(reasonFor(null)).resolves.toBe('stale_enrollment');
  });

  it('AC7 the student list swaps superseded classes for the linked class', async () => {
    const client = fakes();
    client.students.findMany.mockResolvedValue([
      { id: 'l1', organization_id: 'o1' },
    ]);
    client.student_enrollments.findMany.mockImplementation(() =>
      Promise.resolve([
        {
          id: 'old',
          student_id: 'l1',
          academic_year_id: 'y1',
          class_section_id: 's0',
          grade_level_id: 'g4',
        },
      ]),
    );
    const rows = await withMembershipClasses(prismaDouble(client), 't1', [
      { id: 'l1', student_enrollments: [{ id: 'old' }, { id: 'kept' }] },
      { id: 'identity-only' },
    ]);
    expect(rows[0]).toMatchObject({
      student_enrollments: [{ id: 'kept' }, { id: 'm1', term_id: null }],
    });
    expect(rows[1]).toEqual({ id: 'identity-only' });
    await expect(withMembershipClasses({}, 't1', rows)).resolves.toBe(rows);
    const { student_enrollments: _legacy, ...partial } = fakes();
    await expect(
      withMembershipClasses(prismaDouble(partial), 't1', rows),
    ).resolves.toBe(rows);
  });

  it('AC7 the class filter keeps the scope and search, and is unchanged without memberships', async () => {
    const legacy = { tenant_id: 't1' };
    const where = { tenant_id: 't1', AND: { organization_id: 'o1' } };
    await expect(
      classFilter({}, 't1', 'class-1', where, legacy),
    ).resolves.toEqual({ ...where, student_enrollments: { some: legacy } });
    await expect(
      classFilter(prismaDouble(fakes()), 't1', 'class-1', where, legacy),
    ).resolves.toMatchObject({
      AND: [
        { organization_id: 'o1' },
        { OR: [expect.anything(), { id: { in: ['l1'] } }] },
      ],
    });
    const client = fakes();
    Object.assign(client.students, {
      count: jest.fn().mockResolvedValue(0),
      findFirst: jest.fn().mockResolvedValue(null),
    });
    client.students.findMany.mockResolvedValue([]);
    const paged = prismaDouble({
      ...client,
      $transaction: (work: (tx: unknown) => unknown) => work(client),
    });
    await expect(
      listStudentsPage(paged, 't1', { classId: 'class-1' }, {}),
    ).resolves.toMatchObject({ data: [] });
  });

  it('AC9 the teaching predicate adds members of a held section and drops superseded rows', async () => {
    const client = fakes();
    const where = await taughtByStaffWithMembers(
      prismaDouble(client),
      't1',
      'staff-1',
      'o1',
    );
    expect(where).toMatchObject({
      OR: [
        { AND: [expect.anything(), { id: { notIn: ['l1'] } }] },
        { organization_id: 'o1', id: { in: ['l1'] } },
      ],
    });
    client.academic_years.findMany.mockResolvedValue([]);
    await expect(
      taughtByStaffWithMembers(prismaDouble(client), 't1', 'staff-1', 'o1'),
    ).resolves.toHaveProperty('student_enrollments');
    await expect(
      taughtByStaffWithMembers({}, 't1', 'staff-1', 'o1'),
    ).resolves.toHaveProperty('student_enrollments');
  });
});
