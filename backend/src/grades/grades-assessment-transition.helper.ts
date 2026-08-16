import { ConflictException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

/** CAS the parent and stamp grade locks in the same transaction on release. */
export async function transitionAssessmentWithGradeLock(
  prisma: PrismaService,
  args: {
    id: string;
    tenantId: string;
    from: string[];
    to: string;
    releasedBy?: string;
  },
) {
  return prisma.$transaction(async (tx) => {
    const now = new Date();
    const claimed = await tx.assessments.updateMany({
      where: {
        id: args.id,
        tenant_id: args.tenantId,
        status: { in: args.from },
      },
      data: {
        status: args.to,
        workflow_status: args.to,
        is_published:
          args.to === 'published' ||
          args.to === 'verified' ||
          args.to === 'released',
        updated_at: now,
      },
    });
    if (claimed.count === 0) {
      throw new ConflictException(
        'Assessment status changed concurrently; please retry',
      );
    }
    if (args.to === 'released') {
      await tx.grades.updateMany({
        where: {
          assessment_id: args.id,
          tenant_id: args.tenantId,
          deleted_at: null,
          verified_at: null,
        },
        data: {
          verified_at: now,
          ...(args.releasedBy ? { verified_by: args.releasedBy } : {}),
          updated_at: now,
        },
      });
    }
    return tx.assessments.findFirst({
      where: { id: args.id, tenant_id: args.tenantId },
    });
  });
}
