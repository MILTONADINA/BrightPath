import { NotFoundException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';

/**
 * FR-004 (feature 66) / feature 71: a policy row holds only an opaque pointer into
 * lms_accommodation_partitions. The database foreign key proves the partition row
 * exists; this proves it belongs to the caller's tenant (and leaf school when the
 * row is school-scoped), because the backend connects as service_role and the FK
 * alone would accept another tenant's partition id. The refusal never says whether
 * the id exists elsewhere.
 */
export async function assertAccommodationPartition(
  tx: Prisma.TransactionClient,
  tenantId: string,
  organizationId: string | null,
  partitionId: string,
): Promise<void> {
  const found = await tx.lms_accommodation_partitions.findFirst({
    where: {
      id: partitionId,
      tenant_id: tenantId,
      ...(organizationId ? { organization_id: organizationId } : {}),
    },
    select: { id: true },
  });
  if (!found) throw new NotFoundException('Accommodation policy not found');
}
