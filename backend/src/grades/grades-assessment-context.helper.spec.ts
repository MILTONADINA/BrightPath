import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import { canonicalizeAssessmentGradeRefs } from './grades-assessment-context.helper';

const onlineOptions = {
  sectionField: 'class_id' as const,
  assessmentErrorCode: ErrorCode.AUTH_TENANT_MISMATCH,
  contextErrorCode: ErrorCode.VALIDATION_FIELD_REQUIRED,
};

describe('canonicalizeAssessmentGradeRefs', () => {
  let prisma: {
    assessments: { findMany: jest.Mock };
    student_enrollments: { findMany: jest.Mock };
  };

  beforeEach(() => {
    prisma = {
      assessments: { findMany: jest.fn() },
      student_enrollments: { findMany: jest.fn() },
    };
  });

  const call = (
    grades: Array<{
      student_id: string;
      assessment_id: string;
      subject_id: string;
      term_id: string;
      class_id?: string;
      class_section_id?: string;
    }>,
    sectionField: 'class_id' | 'class_section_id' = 'class_id',
  ) =>
    canonicalizeAssessmentGradeRefs(
      prisma as unknown as PrismaService,
      grades,
      'tenant-1',
      { ...onlineOptions, sectionField },
    );

  it('does no database work for an empty grade batch', async () => {
    await expect(call([])).resolves.toEqual(new Map());
    expect(prisma.assessments.findMany).not.toHaveBeenCalled();
    expect(prisma.student_enrollments.findMany).not.toHaveBeenCalled();
  });

  it('canonicalizes assessment refs and resolves each student section', async () => {
    prisma.assessments.findMany.mockResolvedValue([
      {
        id: 'assessment-1',
        subject_id: 'server-subject',
        term_id: 'server-term',
        class_section_id: 'parent-class',
      },
    ]);
    prisma.student_enrollments.findMany.mockResolvedValue([
      {
        student_id: 'student-1',
        class_section_id: 'section-a',
        term_id: 'server-term',
        class_sections: { class_id: 'parent-class' },
      },
      {
        student_id: 'student-2',
        class_section_id: 'section-b',
        term_id: 'server-term',
        class_sections: { class_id: 'parent-class' },
      },
    ]);
    const grades = [
      {
        student_id: 'student-1',
        assessment_id: 'assessment-1',
        subject_id: 'client-subject',
        term_id: 'client-term',
        class_id: 'parent-class',
      },
      {
        student_id: 'student-2',
        assessment_id: 'assessment-1',
        subject_id: 'client-subject',
        term_id: 'client-term',
        class_id: 'parent-class',
      },
    ];

    const contexts = await call(grades);

    expect(grades).toEqual([
      expect.objectContaining({
        subject_id: 'server-subject',
        term_id: 'server-term',
        class_id: 'section-a',
      }),
      expect.objectContaining({
        subject_id: 'server-subject',
        term_id: 'server-term',
        class_id: 'section-b',
      }),
    ]);
    expect(contexts.get('assessment-1')).toEqual({
      id: 'assessment-1',
      subject_id: 'server-subject',
      term_id: 'server-term',
      class_id: 'parent-class',
    });
    expect(prisma.student_enrollments.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: 'tenant-1',
          class_sections: expect.objectContaining({ tenant_id: 'tenant-1' }),
        }),
      }),
    );
  });

  it('writes the sync class_section_id field and deduplicates one section', async () => {
    prisma.assessments.findMany.mockResolvedValue([
      {
        id: 'assessment-1',
        subject_id: 'server-subject',
        term_id: 'server-term',
        class_section_id: 'parent-class',
      },
    ]);
    prisma.student_enrollments.findMany.mockResolvedValue([
      {
        student_id: 'student-1',
        class_section_id: 'section-a',
        term_id: 'server-term',
        class_sections: { class_id: 'parent-class' },
      },
      {
        student_id: 'student-1',
        class_section_id: 'section-a',
        term_id: 'server-term',
        class_sections: { class_id: 'parent-class' },
      },
    ]);
    const grades = [
      {
        student_id: 'student-1',
        assessment_id: 'assessment-1',
        subject_id: 'client-subject',
        term_id: 'client-term',
        class_section_id: 'parent-class',
      },
    ];

    await call(grades, 'class_section_id');

    expect(grades[0].class_section_id).toBe('section-a');
  });

  it('rejects an assessment outside the tenant', async () => {
    prisma.assessments.findMany.mockResolvedValue([]);

    await expect(
      call([
        {
          student_id: 'student-1',
          assessment_id: 'foreign-assessment',
          subject_id: 'subject',
          term_id: 'term',
          class_id: 'class',
        },
      ]),
    ).rejects.toMatchObject({
      code: ErrorCode.AUTH_TENANT_MISMATCH,
      details: { assessmentIds: ['foreign-assessment'] },
    });
  });

  it('rejects an assessment without the required grading context', async () => {
    prisma.assessments.findMany.mockResolvedValue([
      {
        id: 'assessment-1',
        subject_id: null,
        term_id: null,
        class_section_id: null,
      },
    ]);

    await expect(
      call([
        {
          student_id: 'student-1',
          assessment_id: 'assessment-1',
          subject_id: 'subject',
          term_id: 'term',
          class_id: 'class',
        },
      ]),
    ).rejects.toMatchObject({
      code: ErrorCode.VALIDATION_FIELD_REQUIRED,
      details: {
        assessmentId: 'assessment-1',
        fields: ['subject_id', 'term_id', 'class_id'],
      },
    });
  });

  it('rejects a student with no active section under the assessment class', async () => {
    prisma.assessments.findMany.mockResolvedValue([
      {
        id: 'assessment-1',
        subject_id: 'subject',
        term_id: 'term',
        class_section_id: 'parent-class',
      },
    ]);
    // The orphan row exercises the defensive nullable-parent branch but cannot
    // satisfy the requested student/parent pair.
    prisma.student_enrollments.findMany.mockResolvedValue([
      {
        student_id: 'student-1',
        class_section_id: 'orphan-section',
        term_id: 'term',
        class_sections: { class_id: null },
      },
    ]);

    await expect(
      call([
        {
          student_id: 'student-1',
          assessment_id: 'assessment-1',
          subject_id: 'subject',
          term_id: 'term',
          class_id: 'parent-class',
        },
      ]),
    ).rejects.toMatchObject({ code: ErrorCode.STUDENT_NOT_ENROLLED });
  });

  it('fails closed when a student has multiple active sections', async () => {
    prisma.assessments.findMany.mockResolvedValue([
      {
        id: 'assessment-1',
        subject_id: 'subject',
        term_id: 'term',
        class_section_id: 'parent-class',
      },
    ]);
    prisma.student_enrollments.findMany.mockResolvedValue([
      {
        student_id: 'student-1',
        class_section_id: 'section-a',
        term_id: 'term',
        class_sections: { class_id: 'parent-class' },
      },
      {
        student_id: 'student-1',
        class_section_id: 'section-b',
        term_id: 'term',
        class_sections: { class_id: 'parent-class' },
      },
    ]);

    await expect(
      call([
        {
          student_id: 'student-1',
          assessment_id: 'assessment-1',
          subject_id: 'subject',
          term_id: 'term',
          class_id: 'parent-class',
        },
      ]),
    ).rejects.toMatchObject({ code: ErrorCode.VALIDATION_FIELD_INVALID });
  });

  it('prefers the exact assessment-term enrollment over a null-term fallback', async () => {
    prisma.assessments.findMany.mockResolvedValue([
      {
        id: 'assessment-1',
        subject_id: 'server-subject',
        term_id: 'server-term',
        class_section_id: 'parent-class',
      },
    ]);
    prisma.student_enrollments.findMany.mockResolvedValue([
      {
        student_id: 'student-1',
        class_section_id: 'legacy-section',
        term_id: null,
        class_sections: { class_id: 'parent-class' },
      },
      {
        student_id: 'student-1',
        class_section_id: 'current-section',
        term_id: 'server-term',
        class_sections: { class_id: 'parent-class' },
      },
    ]);
    const grades = [
      {
        student_id: 'student-1',
        assessment_id: 'assessment-1',
        subject_id: 'client-subject',
        term_id: 'client-term',
        class_id: 'parent-class',
      },
    ];

    await call(grades);

    expect(grades[0].class_id).toBe('current-section');
  });

  it('uses one null-term enrollment when no exact-term row exists', async () => {
    prisma.assessments.findMany.mockResolvedValue([
      {
        id: 'assessment-1',
        subject_id: 'server-subject',
        term_id: 'server-term',
        class_section_id: 'parent-class',
      },
    ]);
    prisma.student_enrollments.findMany.mockResolvedValue([
      {
        student_id: 'student-1',
        class_section_id: 'year-long-section',
        term_id: null,
        class_sections: { class_id: 'parent-class' },
      },
    ]);
    const grades = [
      {
        student_id: 'student-1',
        assessment_id: 'assessment-1',
        subject_id: 'client-subject',
        term_id: 'client-term',
        class_id: 'parent-class',
      },
    ];

    await call(grades);

    expect(grades[0].class_id).toBe('year-long-section');
  });

  it('ignores an enrollment assigned only to a different term', async () => {
    prisma.assessments.findMany.mockResolvedValue([
      {
        id: 'assessment-1',
        subject_id: 'server-subject',
        term_id: 'server-term',
        class_section_id: 'parent-class',
      },
    ]);
    prisma.student_enrollments.findMany.mockResolvedValue([
      {
        student_id: 'student-1',
        class_section_id: 'old-section',
        term_id: 'old-term',
        class_sections: { class_id: 'parent-class' },
      },
    ]);

    await expect(
      call([
        {
          student_id: 'student-1',
          assessment_id: 'assessment-1',
          subject_id: 'client-subject',
          term_id: 'client-term',
          class_id: 'parent-class',
        },
      ]),
    ).rejects.toMatchObject({ code: ErrorCode.STUDENT_NOT_ENROLLED });
  });

  it('fails closed when the null-term fallback names multiple sections', async () => {
    prisma.assessments.findMany.mockResolvedValue([
      {
        id: 'assessment-1',
        subject_id: 'server-subject',
        term_id: 'server-term',
        class_section_id: 'parent-class',
      },
    ]);
    prisma.student_enrollments.findMany.mockResolvedValue([
      {
        student_id: 'student-1',
        class_section_id: 'legacy-section-a',
        term_id: null,
        class_sections: { class_id: 'parent-class' },
      },
      {
        student_id: 'student-1',
        class_section_id: 'legacy-section-b',
        term_id: null,
        class_sections: { class_id: 'parent-class' },
      },
    ]);

    await expect(
      call([
        {
          student_id: 'student-1',
          assessment_id: 'assessment-1',
          subject_id: 'client-subject',
          term_id: 'client-term',
          class_id: 'parent-class',
        },
      ]),
    ).rejects.toMatchObject({ code: ErrorCode.VALIDATION_FIELD_INVALID });
  });
});
