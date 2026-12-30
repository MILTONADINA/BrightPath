import { PrismaService } from '../prisma/prisma.service';
import { calculateWeightedAverage } from './grades-average.helper';
import { exhaustIdCursorPages } from './grades-complete-read.helper';
import { GradesCrudService } from './grades-crud.service';
import { learnerGradeVisibilityWhere } from './grades-learner-visibility.helper';
import { learnerOrganizationId } from './grades-scale.helper';
import {
  assertStudentGradeAccess,
  type GradeReadCaller,
} from './grades-read-authorization.helper';

interface StudentAverageInput {
  studentId: string;
  subjectId: string;
  termId: string;
  tenantId: string;
  learnerOnly: boolean;
  caller?: GradeReadCaller;
}

/** Complete, authorization-bound weighted average for one student/term. */
export async function calculateStudentGradeAverage(
  prisma: PrismaService,
  gradesCrud: GradesCrudService,
  input: StudentAverageInput,
) {
  const { studentId, subjectId, termId, tenantId, learnerOnly, caller } = input;
  if (caller) {
    await assertStudentGradeAccess(prisma, tenantId, studentId, caller);
  }
  // INV-TRUTH-004: exhaust every stable page before computing an aggregate.
  const grades = await exhaustIdCursorPages((page) =>
    prisma.grades.findMany({
      // prisma-scan-allow-unbounded: page always supplies take:500 + id cursor.
      where: {
        deleted_at: null,
        student_id: studentId,
        subject_id: subjectId,
        term_id: termId,
        tenant_id: tenantId,
        ...learnerGradeVisibilityWhere(learnerOnly),
      },
      ...page,
    }),
  );
  if (grades.length === 0) {
    return { average: 0, totalWeight: 0, letterGrade: 'N/A' };
  }
  const assessmentIds = [
    ...new Set(
      grades
        .map((grade) => grade.assessment_id)
        .filter((id): id is string => id != null),
    ),
  ];
  const assessments = assessmentIds.length
    ? ((await prisma.assessments.findMany({
        where: { id: { in: assessmentIds }, tenant_id: tenantId },
        select: { id: true, name: true, weight: true },
        // Complete and bounded by the de-duplicated grade assessment ids.
        take: assessmentIds.length,
      })) ?? [])
    : [];
  const weightMap = new Map(assessments.map((row) => [row.id, row.weight]));
  const names = new Map(assessments.map((row) => [row.id, row.name]));
  const result = calculateWeightedAverage(grades, weightMap, names);
  const ranges = await gradesCrud.loadGradeRanges(
    tenantId,
    await learnerOrganizationId(prisma, tenantId, studentId),
  );
  return {
    average: result.average,
    totalWeight: result.totalWeight,
    letterGrade: gradesCrud.calculateLetterGrade(result.exactAverage, ranges),
  };
}
