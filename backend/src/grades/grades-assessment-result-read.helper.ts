import { PrismaService } from '../prisma/prisma.service';
import {
  assertAssessmentReadable,
  type AssessmentReadCaller,
} from '../assessments/assessment-read.helper';
import { exhaustIdCursorPages } from './grades-complete-read.helper';
import { currentAssessmentGradeWhere } from './grades-learner-visibility.helper';

async function assertReadable(
  prisma: PrismaService,
  id: string,
  tenantId: string,
  caller?: AssessmentReadCaller,
) {
  if (caller) await assertAssessmentReadable(prisma, id, tenantId, caller);
}

export async function getReadableAssessmentGrades(
  prisma: PrismaService,
  id: string,
  tenantId: string,
  caller?: AssessmentReadCaller,
) {
  await assertReadable(prisma, id, tenantId, caller);
  return prisma.grades.findMany({
    where: currentAssessmentGradeWhere(id, tenantId),
    include: {
      students: {
        select: {
          id: true,
          first_name: true,
          last_name: true,
          admission_number: true,
        },
      },
    },
    orderBy: { students: { last_name: 'asc' } },
    take: 100,
  });
}

export async function getReadableAssessmentScores(
  prisma: PrismaService,
  id: string,
  tenantId: string,
  caller?: AssessmentReadCaller,
) {
  await assertReadable(prisma, id, tenantId, caller);
  const rows = await exhaustIdCursorPages((page) =>
    prisma.grades.findMany({
      // prisma-scan-allow-unbounded: page supplies take:500 + id cursor.
      where: currentAssessmentGradeWhere(id, tenantId),
      select: { id: true, marks_obtained: true },
      ...page,
    }),
  );
  return rows.map((row) => ({ score: Number(row.marks_obtained) }));
}
