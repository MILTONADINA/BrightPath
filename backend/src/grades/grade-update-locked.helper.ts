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
      await assertAssessmentsAcceptGradeWrites(tx, args.tenantId, [
        args.assessmentId,
      ]);
      const result = await tx.grades.updateMany({
        where: {
          id: args.id,
          tenant_id: args.tenantId,
          verified_at: null,
        },
        data: args.data,
      });
      assertGradeMutated(result.count, args.id, 'modified');
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
  );
}
