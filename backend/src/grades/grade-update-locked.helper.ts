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
    /** FR-016: the row's own school leaf, pinned on the compare-and-set WHERE. */
    organizationId?: string | null;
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
          // grades-13: a grade soft-deleted between read and write must not be
          // updated; sibling grade writes carry the same deleted_at predicate.
          deleted_at: null,
          // FR-016: the row read under the caller's school scope is the row
          // written; a leaf that changed under us makes the CAS miss.
          ...(args.organizationId
            ? { organization_id: args.organizationId }
            : {}),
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
