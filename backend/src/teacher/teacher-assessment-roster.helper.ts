import { PrismaService } from '../prisma/prisma.service';
import { ENROLLED_STATUSES } from '../students/enrollment-status';
import { ROSTER_STUDENT_INCLUDE } from './teacher-grade-refs.guard';

const MAX_ROSTER_PAGE_SIZE = 100;
const ROSTER_SCAN_BATCH_SIZE = 100;

export interface AssessmentRosterPageQuery {
  after?: string;
  limit?: number;
}

interface EnrollmentRef {
  id: string;
  student_id: string;
  term_id: string | null;
}

interface EnrollmentGroup {
  studentId: string;
  exact?: EnrollmentRef;
  exactCount: number;
  legacy?: EnrollmentRef;
  legacyCount: number;
}

function addEnrollment(
  group: EnrollmentGroup,
  row: EnrollmentRef,
  termId: string,
): void {
  if (row.term_id === termId) {
    group.exactCount += 1;
    group.exact ??= row;
  }
  if (row.term_id === null) {
    group.legacyCount += 1;
    group.legacy ??= row;
  }
}

function resolveEnrollment(group: EnrollmentGroup): EnrollmentRef | undefined {
  if (group.exactCount === 1) return group.exact;
  if (group.exactCount > 1) return undefined;
  return group.legacyCount === 1 ? group.legacy : undefined;
}

async function scanResolvedEnrollments(
  prisma: PrismaService,
  context: {
    tenantId: string;
    classId: string;
    termId: string;
    after?: string;
    classSectionIds?: string[] | null;
  },
  wanted: number,
): Promise<EnrollmentRef[]> {
  const resolved: EnrollmentRef[] = [];
  let rowCursor: string | undefined;
  let group: EnrollmentGroup | undefined;

  const flush = () => {
    if (!group) return;
    const enrollment = resolveEnrollment(group);
    if (enrollment) resolved.push(enrollment);
  };

  while (resolved.length < wanted) {
    const rows = await prisma.student_enrollments.findMany({
      where: {
        tenant_id: context.tenantId,
        deleted_at: null,
        status: { in: ENROLLED_STATUSES },
        student_id: context.after ? { gt: context.after } : undefined,
        OR: [{ term_id: context.termId }, { term_id: null }],
        class_sections: {
          tenant_id: context.tenantId,
          class_id: context.classId,
        },
        class_section_id: context.classSectionIds
          ? { in: context.classSectionIds }
          : undefined,
        students: { deleted_at: null },
      },
      select: { id: true, student_id: true, term_id: true },
      orderBy: [{ student_id: 'asc' }, { id: 'asc' }],
      take: ROSTER_SCAN_BATCH_SIZE,
      ...(rowCursor ? { cursor: { id: rowCursor }, skip: 1 } : {}),
    });

    if (rows.length === 0) {
      flush();
      break;
    }

    for (const row of rows) {
      if (group?.studentId !== row.student_id) {
        flush();
        if (resolved.length >= wanted) return resolved;
        group = {
          studentId: row.student_id,
          exactCount: 0,
          legacyCount: 0,
        };
      }
      addEnrollment(group, row, context.termId);
    }

    rowCursor = rows[rows.length - 1].id;
    if (rows.length < ROSTER_SCAN_BATCH_SIZE) {
      flush();
      break;
    }
  }

  return resolved;
}

export async function loadAssessmentRosterPage(
  prisma: PrismaService,
  context: {
    assessmentId: string;
    tenantId: string;
    classId: string;
    termId: string;
    classSectionIds?: string[] | null;
  },
  query: AssessmentRosterPageQuery = {},
) {
  const limit = Math.max(
    1,
    Math.min(query.limit ?? MAX_ROSTER_PAGE_SIZE, MAX_ROSTER_PAGE_SIZE),
  );
  const refs = await scanResolvedEnrollments(
    prisma,
    { ...context, after: query.after },
    limit + 1,
  );
  const hasMore = refs.length > limit;
  const pageRefs = hasMore ? refs.slice(0, limit) : refs;
  const enrollmentIds = pageRefs.map((row) => row.id);
  const studentIds = pageRefs.map((row) => row.student_id);

  if (pageRefs.length === 0) {
    return { students: [], hasMore: false, nextCursor: null };
  }

  const [enrollments, grades] = await Promise.all([
    prisma.student_enrollments.findMany({
      where: {
        id: { in: enrollmentIds },
        tenant_id: context.tenantId,
        deleted_at: null,
        students: { deleted_at: null },
      },
      include: ROSTER_STUDENT_INCLUDE,
      take: limit,
    }),
    prisma.grades.findMany({
      where: {
        assessment_id: context.assessmentId,
        tenant_id: context.tenantId,
        term_id: context.termId,
        student_id: { in: studentIds },
        deleted_at: null,
        students: { deleted_at: null },
      },
      take: limit,
    }),
  ]);
  const enrollmentMap = new Map(enrollments.map((row) => [row.id, row]));
  const gradeMap = new Map(grades.map((row) => [row.student_id, row]));

  return {
    students: pageRefs.flatMap((ref) => {
      const enrollment = enrollmentMap.get(ref.id);
      if (!enrollment) return [];
      const grade = gradeMap.get(ref.student_id);
      return [
        {
          id: enrollment.id,
          student_id: enrollment.student_id,
          class_section_id: enrollment.class_section_id,
          name: enrollment.students?.profiles?.full_name ?? '',
          admission_number: enrollment.students?.admission_number,
          marks: grade?.marks_obtained?.toNumber(),
          grade: grade?.letter_grade,
        },
      ];
    }),
    hasMore,
    nextCursor: hasMore ? pageRefs[pageRefs.length - 1].student_id : null,
  };
}
