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
  if (found) {
    if (!organizationId)
      throw new NotFoundException('Accommodation policy not found');
    // Rank all decisions on the owner, not just approvals on this pointer.
    // A replacement or withdrawal cannot resurrect an older approval.
    const active = await tx.$queryRaw<{ id: string }[]>`
      SELECT p.id FROM public.lms_accommodation_partitions p
      JOIN LATERAL (
        SELECT a.record_ref, a.state, a.effective_from, a.effective_until, a.policy_id
        FROM public.lms_accommodation_decisions a
        WHERE a.tenant_id = p.tenant_id AND a.organization_id = p.organization_id
          AND a.owner_ref = p.owner_ref
        ORDER BY a.version_no DESC LIMIT 1
      ) d ON d.record_ref = p.id
      JOIN LATERAL (
        SELECT v.* FROM public.lms_access_policy_versions v
        WHERE v.tenant_id=p.tenant_id AND v.organization_id=p.organization_id
          AND v.family='lms_accommodation' ORDER BY v.version_no DESC LIMIT 1
      ) policy ON policy.id=d.policy_id AND policy.state='approved'
        AND policy.effective_from<=statement_timestamp() AND policy.effective_until>statement_timestamp()
      WHERE p.tenant_id = ${tenantId}::uuid AND p.organization_id = ${organizationId}::uuid
        AND p.id = ${partitionId}::uuid AND d.state = 'approved'
        AND d.effective_from <= statement_timestamp() AND statement_timestamp() < d.effective_until`;
    if (active[0]?.id === found.id) return;
    throw new NotFoundException('Accommodation policy not found');
  }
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
