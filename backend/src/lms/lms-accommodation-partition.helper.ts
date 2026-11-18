import { NotFoundException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';

/**
 * FR-004 (feature 66) / feature 71: a policy row holds only an opaque pointer into
 * lms_accommodation_partitions. The database foreign key proves the partition row
 * exists; this proves it belongs to the caller's tenant (and leaf school when the
 * row is school-scoped), because the backend connects as service_role and the FK
 * alone would accept another tenant's partition id. The refusal never says whether
 * the id exists elsewhere.
 *
 * Spec gap (workers/stage3/lms-accommodation-gap.md): no approved feature defines
 * how accommodation partitions are created — the accommodation process is OPEN
 * under decision LB-07 (feature 70). Until it is decided, a caller scope that holds
 * no partition at all gets the typed 409 LMS.ACCOMMODATION_POLICY.NOT_CONFIGURED
 * instead of an indistinguishable 404. The count is predicated on the caller's own
 * tenant and school, so it reveals nothing about any other scope.
 */
export async function assertAccommodationPartition(
  tx: Prisma.TransactionClient,
  tenantId: string,
  organizationId: string | null,
  partitionId: string,
): Promise<void> {
  const scope = {
    tenant_id: tenantId,
    ...(organizationId ? { organization_id: organizationId } : {}),
  };
  const found = await tx.lms_accommodation_partitions.findFirst({
    where: { id: partitionId, ...scope },
    select: { id: true },
  });
  if (found) return;
  const configured = await tx.lms_accommodation_partitions.findFirst({
    where: scope,
    select: { id: true },
  });
  if (!configured) {
    throw new DomainException(
      ErrorCode.LMS_ACCOMMODATION_POLICY_NOT_CONFIGURED,
      'No accommodation policy is configured for this school yet',
    );
  }
  throw new NotFoundException('Accommodation policy not found');
}
