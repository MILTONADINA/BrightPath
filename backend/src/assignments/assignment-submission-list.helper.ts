import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { exhaustAssignmentCursorPages } from './assignment-complete-read.helper';

/** Materialize every authorized submission page or fail visibly at the safety ceiling. */
export async function listCompleteAssignmentSubmissions(
  prisma: PrismaService,
  assignmentId: string,
  tenantId: string,
  maxScore: Prisma.Decimal | null,
) {
  const rows = await exhaustAssignmentCursorPages(
    (page) =>
      prisma.assignment_submissions.findMany({
        // prisma-scan-allow-unbounded: `...page` supplies take:1000 plus a
        // stable id cursor; the ceilinged completeness pager owns exhaustion.
        where: { assignment_id: assignmentId, tenant_id: tenantId },
        orderBy: [{ created_at: 'asc' }, { id: 'asc' }],
        include: {
          students: {
            select: {
              first_name: true,
              last_name: true,
              preferred_name: true,
            },
          },
        },
        ...page,
      }),
    () => 1,
  );
  const max_score = maxScore != null ? Number(maxScore) : null;
  return rows.map(({ students, score, letter_grade, ...rest }) => ({
    ...rest,
    student_name:
      `${students.preferred_name ?? students.first_name} ${students.last_name}`.trim(),
    score: score != null ? Number(score) : null,
    grade: letter_grade ?? null,
    max_score,
  }));
}
