import { NotFoundException, PayloadTooLargeException } from '@nestjs/common';
import {
  assertMaterializationWithinLimit,
  materializedPageWeight,
} from '../common/materialization-limit.helper';
import { PrismaService } from '../prisma/prisma.service';
import { AnalyticsAccessContext } from './analytics-access-scope.helper';
import { ClassPerformanceReportQueryDto } from './dto/report-dataset-query.dto';
import {
  ClassPerformanceGradeDto,
  ClassPerformanceReportResponseDto,
} from './dto/report-dataset-response.dto';
import { resolveAuthorizedReportSection } from './report-dataset-access.helper';

function finite(value: unknown): number | null {
  if (value === null || value === undefined) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

export async function buildClassPerformanceReportDataset(
  prisma: PrismaService,
  context: AnalyticsAccessContext,
  query: ClassPerformanceReportQueryDto,
): Promise<ClassPerformanceReportResponseDto> {
  const section = await resolveAuthorizedReportSection(
    prisma,
    context,
    query.classSectionId,
  );
  const year = await prisma.academic_years.findFirst({
    where: { id: query.academicYearId, tenant_id: context.tenantId },
    select: { id: true },
  });
  if (!year) throw new NotFoundException('Academic year not found');

  // Academic reports retain historical learners by design. Do not filter the
  // enrollment status or student soft-delete state here; only the enrollment
  // row itself and every joined tenant/organization boundary are constrained.
  const enrollments = await prisma.student_enrollments.findMany({
    where: {
      tenant_id: context.tenantId,
      class_section_id: query.classSectionId,
      academic_year_id: query.academicYearId,
      deleted_at: null,
      students: {
        tenant_id: context.tenantId,
        organization_id: section.organizationId,
      },
    },
    select: {
      id: true,
      student_id: true,
      students: {
        select: {
          id: true,
          tenant_id: true,
          profile_id: true,
          profiles: {
            select: { id: true, tenant_id: true, full_name: true },
          },
        },
      },
    },
    orderBy: { id: 'asc' },
    take: 200001,
  });
  if (enrollments.length >= 200001) {
    throw new PayloadTooLargeException(
      'Class performance roster exceeded the 200,000-row materialisation ceiling; narrow the request',
    );
  }
  const enrollmentWeight = materializedPageWeight(
    enrollments,
    (row) => 1 + (row.students.profiles ? 1 : 0),
  );
  assertMaterializationWithinLimit(
    0,
    enrollmentWeight,
    'Class performance roster',
  );

  // Multiple term-level enrollment rows can describe the same learner/year.
  // Keep one stable row so totalStudents and export identity remain truthful.
  const roster = new Map<string, (typeof enrollments)[number]>();
  for (const enrollment of enrollments) {
    if (!roster.has(enrollment.student_id)) {
      roster.set(enrollment.student_id, enrollment);
    }
  }

  const grades = await prisma.grades.findMany({
    where: {
      tenant_id: context.tenantId,
      class_section_id: query.classSectionId,
      deleted_at: null,
      terms: {
        tenant_id: context.tenantId,
        academic_year_id: query.academicYearId,
      },
      assessments: { tenant_id: context.tenantId, deleted_at: null },
      students: {
        tenant_id: context.tenantId,
        organization_id: section.organizationId,
        student_enrollments: {
          some: {
            tenant_id: context.tenantId,
            class_section_id: query.classSectionId,
            academic_year_id: query.academicYearId,
            deleted_at: null,
          },
        },
      },
    },
    select: {
      id: true,
      percentage: true,
      marks_obtained: true,
      max_marks: true,
      student_id: true,
      assessment_id: true,
      term_id: true,
      assessments: {
        select: {
          id: true,
          tenant_id: true,
          name: true,
          term_id: true,
          max_marks: true,
        },
      },
    },
    orderBy: { id: 'asc' },
    take: 200001,
  });
  if (grades.length >= 200001) {
    throw new PayloadTooLargeException(
      'Class performance grades exceeded the 200,000-row materialisation ceiling; narrow the request',
    );
  }
  const gradeWeight = materializedPageWeight(grades, () => 1);
  assertMaterializationWithinLimit(
    enrollmentWeight,
    gradeWeight,
    'Class performance report',
  );

  let scoreTotal = 0;
  let scoredGrades = 0;
  let passingGrades = 0;
  let passJudgments = 0;
  let highestScore: number | null = null;
  let lowestScore: number | null = null;
  const enrichedGrades: ClassPerformanceGradeDto[] = grades.map((grade) => {
    const score = finite(grade.percentage);
    const assessment =
      grade.assessments.tenant_id === context.tenantId &&
      grade.assessments.term_id === grade.term_id
        ? {
            id: grade.assessments.id,
            name: grade.assessments.name,
            term_id: grade.assessments.term_id,
            max_marks: grade.assessments.max_marks,
          }
        : null;
    if (score !== null) {
      scoreTotal += score;
      scoredGrades += 1;
      highestScore =
        highestScore === null ? score : Math.max(highestScore, score);
      lowestScore = lowestScore === null ? score : Math.min(lowestScore, score);
      const marks = finite(grade.marks_obtained);
      const assessmentMaximum = finite(assessment?.max_marks);
      const fallbackMaximum = finite(grade.max_marks);
      const maximum =
        assessmentMaximum !== null && assessmentMaximum > 0
          ? assessmentMaximum
          : fallbackMaximum;
      if (marks !== null && maximum !== null && maximum > 0) {
        passJudgments += 1;
        if (marks >= maximum * 0.5) passingGrades += 1;
      }
    }
    return {
      id: grade.id,
      percentage: grade.percentage?.toString() ?? null,
      marks_obtained: grade.marks_obtained.toString(),
      max_marks: grade.max_marks,
      student_id: grade.student_id,
      assessment_id: grade.assessment_id,
      score,
      assessments: assessment,
    };
  });

  const profileMap: Record<string, string> = {};
  const students = [...roster.values()].map((enrollment) => {
    const profile = enrollment.students.profiles;
    if (
      profile?.tenant_id === context.tenantId &&
      profile.id === enrollment.students.profile_id &&
      profile.full_name != null
    ) {
      profileMap[profile.id] = profile.full_name;
    }
    return {
      id: enrollment.id,
      student_id: enrollment.student_id,
      students: {
        id: enrollment.students.id,
        profile_id: enrollment.students.profile_id,
      },
    };
  });

  return {
    totalStudents: roster.size,
    avgScore: scoredGrades > 0 ? (scoreTotal / scoredGrades).toFixed(1) : '0.0',
    passRate:
      passJudgments > 0
        ? ((passingGrades / passJudgments) * 100).toFixed(1)
        : '0.0',
    highestScore,
    lowestScore,
    grades: enrichedGrades,
    students,
    profileMap,
  };
}
