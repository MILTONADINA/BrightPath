import { NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { requiredOrganizationRecordScopeWhere } from '../common/organization-scope.helper';

/**
 * US-23.3 (FR-016): locks one licence row inside the caller's transaction and
 * returns it only when it is inside the actor's school scope. Concurrent seat
 * grants serialize on this lock, so the seat count cannot be overshot.
 */
export async function lockLicence(
  tx: Prisma.TransactionClient,
  id: string,
  tenantId: string,
  scope: ActorOrganizationScope,
) {
  const locked = await tx.$queryRaw<Array<{ id: string }>>(Prisma.sql`
    SELECT id FROM public.library_licences
    WHERE id = ${id}::uuid AND tenant_id = ${tenantId}::uuid
    FOR UPDATE
  `);
  if (!locked.length) throw new NotFoundException('Licence not found');
  const licence = await tx.library_licences.findFirst({
    where: {
      id,
      tenant_id: tenantId,
      ...requiredOrganizationRecordScopeWhere(scope),
    },
  });
  if (!licence) throw new NotFoundException('Licence not found');
  return licence;
}
