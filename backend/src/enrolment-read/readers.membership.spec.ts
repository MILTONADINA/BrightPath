/**
 * The membership branch of every reader, on the recording fake store. The same
 * behaviour is proved on the whole migration chain by the repo-contract tests.
 */
import { assertLearnerOnRoster } from '../academic-publication/grade-target.helper';
import { loadRosterLearnerIds } from '../academic-publication/grade-target.helper';
import { readGradeDraftCohort } from '../academic-publication/grade-draft-cohort.helper';
import * as gradeTarget from '../academic-publication/grade-target.helper';
import { loadConfiguredRoster } from '../attendance/attendance-configured-session.helper';
import { validateStudentEnrollmentsForClass } from '../attendance/attendance-entries-enrollment.helper';
import { captureCohort } from '../finance-collection/obligations/finance-obligation-capture.helper';
import { decideBatchItem } from '../finance-collection/obligations/finance-obligation-issue.helper';
import { listStudentsPage } from '../students/students-list-page.helper';
import { DAY, fakeDb, SCHOOL } from './enrolment-read-fake.spec-helper';
import { billableMemberships, feeRoster } from './fee-roster.helper';
import { classFilter, withMembershipClasses } from './student-list.helper';

const store = {
  memberships: [
    { id: 'm1', learner: 'l1', cohort: 'linked' },
    { id: 'm2', learner: 'l2', cohort: 'unlinked' },
  ],
  links: { linked: 's1' },
};

function db() {
  const fake = fakeDb(store);
  return {
    ...fake,
    classes: {
      findFirst: jest.fn().mockResolvedValue({ organization_id: 'o1' }),
    },
    terms: {
      findFirst: jest.fn().mockResolvedValue({ end_date: DAY('2026-04-30') }),
    },
  };
}

const actor = { ...SCHOOL, actorId: 'a1' };
const assessment = { id: 'as1', classReferenceId: 's1' };

describe('FR-016 readers with memberships', () => {
  it('AC5 attendance adds placed members to the roster and the entry guard', async () => {
    await expect(
      loadConfiguredRoster(
        db() as never,
        't1',
        'o1',
        'class-1',
        DAY('2026-04-01'),
      ),
    ).resolves.toEqual(['l1']);
    const check = (ids: string[], client = db()) =>
      validateStudentEnrollmentsForClass(
        client as never,
        ids,
        'class-1',
        't1',
        DAY('2026-04-01'),
      );
    await expect(check(['l1'])).resolves.toBeUndefined();
    await expect(check(['l2'])).rejects.toThrow('not enrolled');
    const noClass = db();
    noClass.classes.findFirst.mockResolvedValue(null);
    await expect(check(['l1'], noClass)).rejects.toThrow('not enrolled');
  });

  it('AC5 grades add placed members and keep the sheet bounded and labelled', async () => {
    const client = db();
    client.students.findMany.mockResolvedValue([
      {
        id: 'l1',
        admission_number: 'ADM-1',
        profiles: null,
      },
    ] as never);
    client.student_enrollments.findMany.mockResolvedValue([]);
    await expect(
      loadRosterLearnerIds(
        client as never,
        actor as never,
        assessment as never,
      ),
    ).resolves.toEqual(['l1']);
    await expect(
      assertLearnerOnRoster(
        client as never,
        actor as never,
        assessment as never,
        'l1',
      ),
    ).resolves.toBeUndefined();
    jest
      .spyOn(gradeTarget, 'loadScopedAssessment')
      .mockResolvedValue({ ...assessment, maxValue: '10' } as never);
    jest.spyOn(gradeTarget, 'assertLiveAssignment').mockResolvedValue();
    const sheet = await readGradeDraftCohort(
      Object.assign(client, {
        grade_versions: { findMany: jest.fn().mockResolvedValue([]) },
      }) as never,
      actor as never,
      'as1',
    );
    expect(sheet.learners).toEqual([{ learner_id: 'l1', label: 'ADM-1' }]);
    client.student_enrollments.findMany.mockResolvedValue([
      {
        student_id: 'l9',
        students: { admission_number: 'ADM-9', profiles: null },
      },
    ] as never);
    const both = await readGradeDraftCohort(
      client as never,
      actor as never,
      'as1',
    );
    expect(both.learners.map((l) => l.learner_id)).toEqual(['l1', 'l9']);
    jest.restoreAllMocks();
  });

  it('AC6 issue revalidates a membership item and refuses an unknown one', async () => {
    const tx = Object.assign(db(), {
      $queryRaw: jest.fn(),
      finance_obligation_batch_items: {
        findFirst: jest.fn(),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      invoices: {
        findFirst: jest.fn().mockResolvedValue({ id: 'already' }),
      },
      audit_logs: { create: jest.fn().mockResolvedValue({ id: 'audit' }) },
      student_enrollments: { findFirst: jest.fn().mockResolvedValue(null) },
    });
    Object.assign(tx.students, {
      findFirst: jest.fn().mockResolvedValue({ id: 'l1' }),
    });
    const ctx = {
      tenantId: 't1',
      actorId: 'a1',
      batch: {
        id: 'b1',
        organization_id: 'o1',
        academic_year_id: 'y1',
        term_id: null,
        currency: 'KES',
      },
      version: { id: 'v1', cohortAllGrades: true },
    };
    const reasonFor = async (enrollment_id: string | null) => {
      tx.finance_obligation_batch_items.findFirst.mockResolvedValue({
        id: 'i1',
        student_id: 'l1',
        enrollment_id,
        outcome: 'pending',
      });
      tx.finance_obligation_batch_items.updateMany.mockClear();
      await decideBatchItem(tx as never, ctx as never, 'i1');
      const [[{ data }]] =
        tx.finance_obligation_batch_items.updateMany.mock.calls;
      return data.refusal_reason;
    };
    await expect(reasonFor('m1')).resolves.toBe('existing_obligation');
    await expect(reasonFor('gone')).resolves.toBe('stale_enrollment');
    await expect(reasonFor(null)).resolves.toBe('stale_enrollment');
  });

  it('AC6 fee capture takes a member once and honours year, grade and term', async () => {
    const version = {
      organizationId: 'o1',
      academicYearId: 'y1',
      cohortAllGrades: false,
      cohortGradeLevelId: 'g4',
    };
    await expect(
      captureCohort(db() as never, 't1', version as never, 'term-1'),
    ).resolves.toEqual([{ student_id: 'l1', enrollment_id: 'm1' }]);
    const scope = {
      ...SCHOOL,
      academicYearId: 'y1',
      gradeLevelId: null,
      termId: 'term-1',
    };
    const early = db();
    early.terms.findFirst.mockResolvedValue({ end_date: DAY('2026-01-01') });
    expect((await feeRoster(early as never, scope)).placed).toEqual([]);
    early.terms.findFirst.mockResolvedValue(null);
    expect((await feeRoster(early as never, scope)).placed).toEqual([]);
    expect(
      (await feeRoster(db() as never, { ...scope, gradeLevelId: 'g5' })).placed,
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

  it('AC7 the student list swaps superseded classes for the linked class', async () => {
    const client = db();
    client.students.findMany.mockResolvedValue([
      { id: 'l1', organization_id: 'o1' },
    ] as never);
    client.student_enrollments.findMany.mockResolvedValue([
      { id: 'old' },
    ] as never);
    const rows = await withMembershipClasses(client as never, 't1', [
      { id: 'l1', student_enrollments: [{ id: 'old' }, { id: 'kept' }] },
      { id: 'identity-only' },
    ]);
    expect(rows[0]).toMatchObject({
      student_enrollments: [{ id: 'kept' }, { id: 'm1', term_id: null }],
    });
    expect(rows[1]).toEqual({ id: 'identity-only' });
    await expect(withMembershipClasses({}, 't1', rows)).resolves.toBe(rows);
    const storeOnly = db();
    const { student_enrollments: _legacy, ...partial } = storeOnly;
    await expect(
      withMembershipClasses(partial as never, 't1', rows),
    ).resolves.toBe(rows);
  });

  it('AC7 the class filter keeps the scope and search, and is unchanged without memberships', async () => {
    const legacy = { tenant_id: 't1' };
    const where = { tenant_id: 't1', AND: { organization_id: 'o1' } };
    await expect(
      classFilter({}, 't1', 'class-1', where, legacy),
    ).resolves.toEqual({ ...where, student_enrollments: { some: legacy } });
    await expect(
      classFilter(db() as never, 't1', 'class-1', where, legacy),
    ).resolves.toMatchObject({
      AND: [
        { organization_id: 'o1' },
        { OR: [expect.anything(), { id: { in: ['l1'] } }] },
      ],
    });
    const client = db();
    Object.assign(client.students, {
      count: jest.fn().mockResolvedValue(0),
      findFirst: jest.fn().mockResolvedValue(null),
    });
    client.students.findMany.mockResolvedValue([]);
    await expect(
      listStudentsPage(
        Object.assign(client, {
          $transaction: jest.fn(async (work: (tx: unknown) => unknown) =>
            work(client),
          ),
        }) as never,
        't1',
        { classId: 'class-1' },
        {},
      ),
    ).resolves.toMatchObject({ data: [] });
  });
});
