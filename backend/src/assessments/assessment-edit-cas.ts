import { BadRequestException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

type AssessmentWriteClient = Pick<PrismaService, 'assessments'>;

/** Atomically mutate only while the persisted assessment is still editable. */
export async function updateUnreleasedAssessment(
  prisma: AssessmentWriteClient,
  id: string,
  tenantId: string,
  data: Prisma.assessmentsUncheckedUpdateManyInput,
) {
  const [updated] = await prisma.assessments.updateManyAndReturn({
    where: {
      id,
      tenant_id: tenantId,
      OR: [{ status: null }, { status: { notIn: ['released', 'verified'] } }],
    },
    data,
  });
  if (!updated) {
    throw new BadRequestException(
      'Cannot update a released or verified assessment',
    );
  }
  return updated;
}
