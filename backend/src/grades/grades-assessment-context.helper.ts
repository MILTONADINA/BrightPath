import { JoinableDbClient } from '../common/joined-transaction.helper';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { ENROLLED_STATUSES } from '../students/enrollment-status';

export type GradeSectionField = 'class_id' | 'class_section_id';

type AssessmentLinkedGrade = {
  student_id: string;
  assessment_id: string;
  subject_id: string;
  term_id: string;
  class_id?: string;
  class_section_id?: string;
};

export type GradeAssessmentContext = {
  id: string;
  subject_id: string;
  term_id: string;
  class_id: string;
};

type CanonicalizeOptions = {
  sectionField: GradeSectionField;
  assessmentErrorCode: ErrorCode;
  contextErrorCode: ErrorCode;
};

const pairKey = (studentId: string, classId: string) =>
  `${studentId}\u0000${classId}`;

/**
 * Replace redundant client grade references with the assessment/enrolment
 * truth before authorization or persistence.
 *
 * assessments.class_section_id is a legacy, misleading column whose FK points
 * to classes.id (the parent class). grades.class_section_id points to the real
 * class_sections.id. A parent class may contain multiple sections, so an
 * assessment cannot truthfully expose one section id. The only correct section
 * is the active section in which each individual student is enrolled.
 *
 * The assessment is authoritative for subject + term + parent class; the
 * student's active enrollment under that parent is authoritative for section.
 * This also prevents callers from mixing otherwise in-tenant FKs from unrelated
 * assessments, subjects, terms, and sections.
 */
export async function canonicalizeAssessmentGradeRefs<
  T extends AssessmentLinkedGrade,
>(
  prisma: JoinableDbClient,
  grades: T[],
  tenantId: string,
  options: CanonicalizeOptions,
): Promise<Map<string, GradeAssessmentContext>> {
  if (grades.length === 0) return new Map();

  const assessmentIds = [...new Set(grades.map((g) => g.assessment_id))];
  const assessments = await prisma.assessments.findMany({
    where: { id: { in: assessmentIds }, tenant_id: tenantId },
    select: {
      id: true,
      subject_id: true,
      term_id: true,
      // Despite its name, this is classes.id (schema FK), not a section id.
      class_section_id: true,
    },
    take: assessmentIds.length,
  });
  const rawById = new Map(assessments.map((a) => [a.id, a]));
  const missingAssessmentIds = assessmentIds.filter((id) => !rawById.has(id));
  if (missingAssessmentIds.length > 0) {
    throw new DomainException(
      options.assessmentErrorCode,
      'One or more assessments are not available in your tenant',
      { assessmentIds: missingAssessmentIds },
    );
  }

  const contextById = new Map<string, GradeAssessmentContext>();
  for (const assessment of assessments) {
    const missingFields = [
      !assessment.subject_id && 'subject_id',
      !assessment.term_id && 'term_id',
      !assessment.class_section_id && 'class_id',
    ].filter((field): field is string => Boolean(field));
    if (missingFields.length > 0) {
      throw new DomainException(
        options.contextErrorCode,
        `Assessment ${assessment.id} is missing required grade context`,
        { assessmentId: assessment.id, fields: missingFields },
      );
    }
    contextById.set(assessment.id, {
      id: assessment.id,
      subject_id: assessment.subject_id!,
      term_id: assessment.term_id!,
      class_id: assessment.class_section_id!,
    });
  }

  const sections = await resolveAssessmentGradeSections(
    prisma,
    grades,
    contextById,
    tenantId,
  );
  grades.forEach((grade, index) => {
    const context = contextById.get(grade.assessment_id)!;
    grade.subject_id = context.subject_id;
    grade.term_id = context.term_id;
    grade[options.sectionField] = sections[index];
  });

  return contextById;
}

/**
 * Resolve each grade row to the student's one authoritative section under the
 * assessment's parent class. Callers must supply server-loaded assessment
 * contexts for every assessment_id.
 *
 * Kept separate from assessment loading so the teacher save path, which has
 * already loaded the full assessment for authorization and max-marks checks,
 * shares the same term-aware enrollment rules without a second assessment read.
 */
export async function resolveAssessmentGradeSections(
  prisma: JoinableDbClient,
  grades: readonly Pick<
    AssessmentLinkedGrade,
    'student_id' | 'assessment_id'
  >[],
  contextById: ReadonlyMap<string, GradeAssessmentContext>,
  tenantId: string,
): Promise<string[]> {
  if (grades.length === 0) return [];

  const studentIds = [...new Set(grades.map((g) => g.student_id))];
  const classIds = [
    ...new Set([...contextById.values()].map((context) => context.class_id)),
  ];
  const termIds = [
    ...new Set([...contextById.values()].map((context) => context.term_id)),
  ];
  const enrollments = await prisma.student_enrollments.findMany({
    // prisma-scan-allow-unbounded: bounded by the <=100 grade request and its
    // exact student/parent-class sets; a take cap could hide a required student.
    where: {
      tenant_id: tenantId,
      student_id: { in: studentIds },
      deleted_at: null,
      status: { in: ENROLLED_STATUSES },
      OR: [{ term_id: { in: termIds } }, { term_id: null }],
      class_sections: {
        tenant_id: tenantId,
        class_id: { in: classIds },
      },
    },
    select: {
      student_id: true,
      class_section_id: true,
      term_id: true,
      class_sections: { select: { class_id: true } },
    },
  });
  const enrollmentsByPair = new Map<
    string,
    Array<{ sectionId: string; termId: string | null }>
  >();
  for (const enrollment of enrollments) {
    const parentClassId = enrollment.class_sections.class_id;
    if (!parentClassId) continue;
    const key = pairKey(enrollment.student_id, parentClassId);
    const matches = enrollmentsByPair.get(key) ?? [];
    matches.push({
      sectionId: enrollment.class_section_id,
      termId: enrollment.term_id,
    });
    enrollmentsByPair.set(key, matches);
  }

  const resolvedSections: string[] = [];
  for (const grade of grades) {
    const context = contextById.get(grade.assessment_id)!;
    const candidates =
      enrollmentsByPair.get(pairKey(grade.student_id, context.class_id)) ?? [];
    const exactTermSections = new Set(
      candidates
        .filter((candidate) => candidate.termId === context.term_id)
        .map((candidate) => candidate.sectionId),
    );
    // Some year-long enrollment rows predate term scoping and legitimately
    // carry term_id NULL. Use that legacy fallback only when there is no exact
    // term row; it still must identify exactly one section.
    const sections =
      exactTermSections.size > 0
        ? exactTermSections
        : new Set(
            candidates
              .filter((candidate) => candidate.termId === null)
              .map((candidate) => candidate.sectionId),
          );
    if (sections.size === 0) {
      throw new DomainException(
        ErrorCode.STUDENT_NOT_ENROLLED,
        'Student is not actively enrolled under the assessment class',
        {
          studentId: grade.student_id,
          assessmentId: grade.assessment_id,
          classId: context.class_id,
        },
      );
    }
    if (sections.size > 1) {
      throw new DomainException(
        ErrorCode.VALIDATION_FIELD_INVALID,
        'Student has multiple active sections under the assessment class',
        {
          studentId: grade.student_id,
          assessmentId: grade.assessment_id,
          classSectionIds: [...sections],
        },
      );
    }

    resolvedSections.push(sections.values().next().value!);
  }

  return resolvedSections;
}
