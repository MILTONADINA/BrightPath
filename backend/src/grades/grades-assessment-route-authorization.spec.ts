import { ForbiddenException } from '@nestjs/common';
import { GradesAssessmentsService } from './grades-assessments.service';
import { GradesAssessmentsListService } from './grades-assessments-list.service';
import { GradesAssessmentsWorkflowService } from './grades-assessments-workflow.service';
import { GradesAssessmentDetailService } from './grades-assessment-detail.service';
import { assertAssessmentPublishBatch } from './grades-assessment-publish-authz.helper';
import { staffedAt } from '../teacher/teaching-assignee.spec-helper';

/**
 * Grade review capability (BP-GRADE-APPROVE-001 in the assessment's school,
 * FR-014 separation) is stubbed as held here; it is proven against a
 * predicate-applying fake in hod/grade-review-target.FR-014.spec.ts. This
 * suite pins the legacy graph / ownership / HOD-binding behaviour after it.
 */
jest.mock('../hod/grade-review-target.helper', () => ({
  ...jest.requireActual<object>('../hod/grade-review-target.helper'),
  assertAssessmentReviewable: jest.fn().mockResolvedValue(undefined),
  // The import's BP-GRADE-DRAFT-001 grant is held here; it is proven in
  // grades-write-authority.FR-004.spec.ts. This suite pins the narrowing.
  assertAssessmentsReviewable: jest.fn().mockResolvedValue(undefined),
}));

const TENANT = 'tenant-1';
const ASSESSMENT = 'assessment-b';
const MIXED_CALLER = {
  userId: 'admin-a-teacher-b',
  roles: ['admin', 'teacher'],
};
const ROLE_ROWS = [
  { role: 'admin', organization_id: 'school-a' },
  { role: 'teacher', organization_id: 'school-b' },
];
const TARGET = {
  id: ASSESSMENT,
  class_section_id: 'class-b-untaught',
  subject_id: 'subject-b-untaught',
  max_marks: 100,
  status: 'verified',
};

function prismaMock() {
  return staffedAt(
    {
      user_roles: { findMany: jest.fn().mockResolvedValue(ROLE_ROWS) },
      classes: {
        findFirst: jest.fn().mockResolvedValue({ organization_id: 'school-b' }),
      },
      class_subjects: {
        findMany: jest.fn().mockResolvedValue([
          {
            class_section_id: 'section-b-taught',
            subject_id: 'subject-b-taught',
            class_sections: {
              id: 'section-b-taught',
              class_id: 'class-b-taught',
              classes: { organization_id: 'school-b' },
            },
            subjects: { id: 'subject-b-taught' },
          },
        ]),
        findFirst: jest.fn().mockResolvedValue(null),
      },
      staff: { findFirst: jest.fn().mockResolvedValue(null) },
      tenants: {
        findUnique: jest.fn().mockResolvedValue({ timezone: 'Africa/Nairobi' }),
      },
      timetable_entries: { findMany: jest.fn().mockResolvedValue([]) },
      assessments: {
        findFirst: jest.fn().mockResolvedValue(TARGET),
        findMany: jest.fn().mockResolvedValue([]),
        count: jest.fn().mockResolvedValue(0),
        groupBy: jest.fn().mockResolvedValue([]),
        updateMany: jest.fn(),
      },
      grades: {
        findMany: jest.fn().mockResolvedValue([]),
        aggregate: jest.fn().mockResolvedValue({
          _count: 0,
          _avg: { marks_obtained: null },
          _max: { marks_obtained: null },
          _min: { marks_obtained: null },
        }),
        count: jest.fn(),
        groupBy: jest.fn(),
        updateMany: jest.fn(),
      },
      $queryRaw: jest
        .fn()
        .mockResolvedValue([{ id: ASSESSMENT, status: 'verified' }]),
      $transaction: jest.fn(),
    },
    'school-a',
    'school-b',
  ) as any;
}

const expectedMixedReadScope = () => ({
  tenant_id: TENANT,
  OR: [
    {
      AND: [
        {
          classes: {
            is: { organization_id: { in: ['school-a'] } },
          },
        },
      ],
    },
    {
      AND: [
        {
          classes: {
            is: { organization_id: { in: ['school-b'] } },
          },
        },
      ],
      class_section_id: 'class-b-taught',
      subject_id: 'subject-b-taught',
    },
  ],
});

function services(prisma: ReturnType<typeof prismaMock>) {
  const assessments = new GradesAssessmentsService(
    prisma,
    {} as any,
    {
      assertCanImport: jest.fn(),
    } as any,
  );
  return {
    assessments,
    lists: new GradesAssessmentsListService(prisma),
    workflow: new GradesAssessmentsWorkflowService(prisma, {
      record: jest.fn(),
    } as any),
    detail: new GradesAssessmentDetailService(prisma, assessments),
  };
}

describe('grade assessment route parity (INV-TENANCY-002 / INV-AUTHZ-007)', () => {
  it('keeps ADMIN@A broad only in A and TEACHER@B bound to taught B pairs on every list/aggregate', async () => {
    const prisma = prismaMock();
    const { assessments, lists } = services(prisma);

    await assessments.findAllAssessments(TENANT, undefined, MIXED_CALLER);
    expect(prisma.assessments.findMany.mock.calls.at(-1)[0].where).toEqual(
      expectedMixedReadScope(),
    );

    await lists.listForPortal(
      TENANT,
      undefined,
      undefined,
      1,
      25,
      undefined,
      MIXED_CALLER,
    );
    expect(prisma.assessments.findMany.mock.calls.at(-1)[0].where).toEqual(
      expectedMixedReadScope(),
    );

    await lists.workflowList(TENANT, MIXED_CALLER);
    expect(prisma.assessments.findMany.mock.calls.at(-1)[0].where).toEqual(
      expectedMixedReadScope(),
    );

    await lists.workflowStats(TENANT, MIXED_CALLER);
    expect(prisma.assessments.groupBy.mock.calls.at(-1)[0].where).toEqual(
      expectedMixedReadScope(),
    );

    await lists.gradeStatsByTerm(TENANT, 'term-1', MIXED_CALLER);
    expect(prisma.assessments.findMany.mock.calls.at(-1)[0].where).toEqual({
      ...expectedMixedReadScope(),
      term_id: 'term-1',
    });
  });

  it.each([
    [
      'detail',
      (s: ReturnType<typeof services>) =>
        s.assessments.findAssessmentById(ASSESSMENT, TENANT, MIXED_CALLER),
    ],
    [
      'statistics',
      (s: ReturnType<typeof services>) =>
        s.assessments.getAssessmentStatistics(ASSESSMENT, TENANT, MIXED_CALLER),
    ],
    [
      'grades',
      (s: ReturnType<typeof services>) =>
        s.assessments.getAssessmentGrades(ASSESSMENT, TENANT, MIXED_CALLER),
    ],
    [
      'scores',
      (s: ReturnType<typeof services>) =>
        s.assessments.getAssessmentScores(ASSESSMENT, TENANT, MIXED_CALLER),
    ],
    [
      'enriched detail',
      (s: ReturnType<typeof services>) =>
        s.detail.getAssessmentDetailWithStats(ASSESSMENT, TENANT, MIXED_CALLER),
    ],
    [
      'delete',
      (s: ReturnType<typeof services>) =>
        s.assessments.deleteAssessment(ASSESSMENT, TENANT, MIXED_CALLER),
    ],
    [
      'import',
      (s: ReturnType<typeof services>) =>
        s.assessments.importGrades(
          ASSESSMENT,
          [],
          TENANT,
          MIXED_CALLER.userId,
          MIXED_CALLER.roles,
        ),
    ],
  ])(
    'denies an untaught school-B target through the %s alias',
    async (_name, invoke) => {
      const prisma = prismaMock();
      const scoped = services(prisma);

      await expect(invoke(scoped)).rejects.toBeInstanceOf(ForbiddenException);
      expect(prisma.grades.findMany).not.toHaveBeenCalled();
      expect(prisma.grades.aggregate).not.toHaveBeenCalled();
      expect(prisma.$transaction).not.toHaveBeenCalled();
    },
  );

  it.each([
    [
      'generic status',
      (s: ReturnType<typeof services>) =>
        s.workflow.updateAssessmentStatus(
          ASSESSMENT,
          TENANT,
          'released',
          MIXED_CALLER,
        ),
    ],
    [
      'HOD verify',
      (s: ReturnType<typeof services>) =>
        s.workflow.verifyAssessmentAsHOD(
          ASSESSMENT,
          true,
          '',
          MIXED_CALLER.userId,
          TENANT,
          MIXED_CALLER.roles,
        ),
    ],
    [
      'exam verify',
      (s: ReturnType<typeof services>) =>
        s.workflow.verifyAssessmentAsExamOfficer(
          ASSESSMENT,
          true,
          '',
          MIXED_CALLER.userId,
          TENANT,
          MIXED_CALLER.roles,
        ),
    ],
    [
      'release',
      (s: ReturnType<typeof services>) =>
        s.workflow.releaseGrades(
          ASSESSMENT,
          TENANT,
          MIXED_CALLER.userId,
          MIXED_CALLER.roles,
        ),
    ],
    [
      'reject',
      (s: ReturnType<typeof services>) =>
        s.workflow.rejectAssessment(
          ASSESSMENT,
          '',
          TENANT,
          MIXED_CALLER.userId,
          MIXED_CALLER.roles,
        ),
    ],
  ])(
    'denies an untaught target through the %s workflow alias',
    async (_name, invoke) => {
      const prisma = prismaMock();
      await expect(invoke(services(prisma))).rejects.toBeInstanceOf(
        ForbiddenException,
      );
      expect(prisma.$transaction).not.toHaveBeenCalled();
    },
  );

  it('denies the bulk assessment publish alias before its first write', async () => {
    const prisma = prismaMock();
    await expect(
      assertAssessmentPublishBatch(
        prisma,
        { record: jest.fn() },
        {
          assessmentIds: [ASSESSMENT],
          tenantId: TENANT,
          userId: MIXED_CALLER.userId,
          roles: MIXED_CALLER.roles,
        },
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.assessments.updateMany).not.toHaveBeenCalled();
    expect(prisma.grades.updateMany).not.toHaveBeenCalled();
  });

  it('preserves a genuinely taught school-B target for reads and zero statistics', async () => {
    const prisma = prismaMock();
    prisma.class_subjects.findMany.mockResolvedValue([
      {
        class_section_id: 'section-b-taught',
        subject_id: TARGET.subject_id,
        class_sections: {
          id: 'section-b-taught',
          class_id: TARGET.class_section_id,
          classes: { organization_id: 'school-b' },
        },
        subjects: { id: TARGET.subject_id },
      },
    ]);
    const { assessments } = services(prisma);

    await expect(
      assessments.findAssessmentById(ASSESSMENT, TENANT, MIXED_CALLER),
    ).resolves.toMatchObject({ id: ASSESSMENT });
    await expect(
      assessments.getAssessmentStatistics(ASSESSMENT, TENANT, MIXED_CALLER),
    ).resolves.toEqual({
      count: 0,
      average: 0,
      highest: 0,
      lowest: 0,
      passRate: 0,
    });
  });
});
