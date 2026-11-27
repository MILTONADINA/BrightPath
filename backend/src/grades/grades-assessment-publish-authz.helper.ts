import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../prisma/prisma.service';
import { assertHodAuthorityAudited } from './hod-department-guard';
import { assertAssessmentReadable } from '../assessments/assessment-read.helper';
import { requireAssessmentSoftDeleteSchema } from '../assessments/assessment-soft-delete.proxy';

/** Lock and authorize the entire assessment batch before the first write. */
export async function assertAssessmentPublishBatch(
  tx: Prisma.TransactionClient,
  audit: Pick<AuditService, 'record'>,
  params: {
    assessmentIds: string[];
    tenantId: string;
    userId: string;
    roles?: string[];
  },
): Promise<string[]> {
  const ids = [...new Set(params.assessmentIds)];
  const locked = await requireAssessmentSoftDeleteSchema(() =>
    tx.$queryRaw<Array<{ id: string; status: string }>>(Prisma.sql`
    SELECT id, status
    FROM assessments
    WHERE tenant_id = ${params.tenantId}::uuid
      AND id IN (${Prisma.join(ids)})
      AND deleted_at IS NULL
    FOR UPDATE
  `),
  );
  const lockedIds = new Set(locked.map((row) => row.id));
  if (ids.some((id) => !lockedIds.has(id))) {
    throw new NotFoundException('One or more assessments were not found');
  }
  if (locked.some((row) => row.status !== 'verified')) {
    throw new BadRequestException(
      'Only verified assessments can be released in bulk',
    );
  }
  for (const assessmentId of ids) {
    if (params.roles !== undefined) {
      await assertAssessmentReadable(
        tx as unknown as PrismaService,
        assessmentId,
        params.tenantId,
        { userId: params.userId, roles: params.roles },
      );
    }
    await assertHodAuthorityAudited(tx as unknown as PrismaService, audit, {
      assessmentId,
      tenantId: params.tenantId,
      userId: params.userId,
      roles: params.roles,
      action: 'publish-batch',
    });
  }
  return ids;
}
