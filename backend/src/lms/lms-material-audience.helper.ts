import type { PrismaService } from '../prisma/prisma.service';
import { ENROLLED_STATUSES } from '../students/enrollment-status';

export async function enrolledClassIds(
  prisma: PrismaService,
  tenantId: string,
  studentIds: string[],
): Promise<string[]> {
  if (studentIds.length === 0) return [];
  const enrollments = await prisma.student_enrollments.findMany({
    // prisma-scan-allow-unbounded: INV-TRUTH-004 requires every active
    // enrolment before class-id filtering/de-duplication; the caller's
    // complete learner-id in-list bounds the authorization read.
    where: {
      tenant_id: tenantId,
      student_id: { in: studentIds },
      status: { in: ENROLLED_STATUSES },
      deleted_at: null,
    },
    select: { class_sections: { select: { class_id: true } } },
  });
  return [
    ...new Set(
      enrollments.flatMap((row) =>
        row.class_sections?.class_id ? [row.class_sections.class_id] : [],
      ),
    ),
  ];
}

export interface MaterialAudience {
  classIds: string[];
  courseIds: string[];
}

export async function enrolledAudience(
  prisma: PrismaService,
  tenantId: string,
  studentIds: string[],
): Promise<MaterialAudience> {
  if (studentIds.length === 0) return { classIds: [], courseIds: [] };
  const [classIds, courseEnrollments] = await Promise.all([
    enrolledClassIds(prisma, tenantId, studentIds),
    prisma.student_course_enrollments.findMany({
      // prisma-scan-allow-unbounded: INV-TRUTH-004 requires the complete
      // learner-scoped course audience before course-id de-duplication.
      where: {
        tenant_id: tenantId,
        student_id: { in: studentIds },
        status: { in: ENROLLED_STATUSES },
      },
      select: { course_id: true },
    }),
  ]);
  return {
    classIds,
    courseIds: [
      ...new Set((courseEnrollments ?? []).map((row) => row.course_id)),
    ],
  };
}
