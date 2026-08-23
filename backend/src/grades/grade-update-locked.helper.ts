import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { assertGradeMutated } from './grade-lock.helper';
import { assertAssessmentsAcceptGradeWrites } from './grades-assessment-write-lock.helper';

export async function updateGradeWithAssessmentLock(
  prisma: PrismaService,
  args: {
    id: string;
    tenantId: string;
    assessmentId: string;
    data: Prisma.gradesUpdateManyMutationInput;
  },
): Promise<void> {
  await prisma.$transaction(
    async (tx) => {
      const marks =
        args.data.marks_obtained == null ||
        typeof args.data.marks_obtained === 'object'
          ? undefined
          : Number(args.data.marks_obtained);
      const expectedMax =
        args.data.max_marks == null || typeof args.data.max_marks === 'object'
          ? undefined
          : Number(args.data.max_marks);
      const lockedMax = await assertAssessmentsAcceptGradeWrites(
        tx,
        args.tenantId,
        [
          {
            assessmentId: args.assessmentId,
            marksObtained: marks,
            expectedMaxMarks: expectedMax,
          },
        ],
      );
      const result = await tx.grades.updateMany({
        where: {
          id: args.id,
          tenant_id: args.tenantId,
          verified_at: null,
        },
        data: {
          ...args.data,
          ...(lockedMax.has(args.assessmentId)
            ? { max_marks: lockedMax.get(args.assessmentId) }
            : {}),
        },
      });
      assertGradeMutated(result.count, args.id, 'modified');
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
  );
}
