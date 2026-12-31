import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import {
  boardingBedAllocationWhere,
  boardingOrganizationScopeSql,
} from './boarding-organization-scope.helper';
import {
  hasPlacementCapability,
  placementCapabilityRequired,
} from './boarding-placement-capability.helper';

const allocationNotFound = () => new NotFoundException('Allocation not found');

/**
 * BP-BOARDING-PLACE-001: ending a placement asks what creating one asks,
 * BOARDING_PLACE for its dormitory. The dormitory row is locked first, as a
 * revocation locks it, so this check is the authoritative one.
 */
export async function requirePlacerOfAllocation(
  tx: Prisma.TransactionClient,
  allocationId: string,
  tenantId: string,
  actorId: string,
  scope: ActorOrganizationScope,
): Promise<void> {
  const [locked] = await tx.$queryRaw<
    Array<{ dormitory_id: string; organization_id: string }>
  >(Prisma.sql`
    SELECT d.id AS dormitory_id, d.organization_id
    FROM public.bed_allocations b
    JOIN public.dormitories d ON d.id = b.dormitory_id
    WHERE b.id = ${allocationId}::uuid
      AND b.tenant_id = ${tenantId}::uuid
      AND d.tenant_id = ${tenantId}::uuid
      ${boardingOrganizationScopeSql(Prisma.sql`d.organization_id`, scope)}
    FOR UPDATE OF d
  `);
  if (!locked) throw allocationNotFound();
  const capable = await hasPlacementCapability(
    tx,
    tenantId,
    actorId,
    locked.dormitory_id,
    locked.organization_id,
    scope,
  );
  if (!capable) throw placementCapabilityRequired();
}

/** Ends one occupied placement exactly once; its row is retained. */
export async function endOccupiedAllocation(
  db: Pick<Prisma.TransactionClient, 'bed_allocations'>,
  allocationId: string,
  tenantId: string,
  endDate: Date,
  scope: ActorOrganizationScope,
) {
  const { count } = await db.bed_allocations.updateMany({
    where: {
      id: allocationId,
      status: 'occupied',
      deallocation_date: null,
      allocation_date: { lte: endDate },
      ...boardingBedAllocationWhere(tenantId, scope),
    },
    data: {
      deallocation_date: endDate,
      status: 'vacated',
      updated_at: new Date(),
    },
  });
  if (count === 1) {
    return db.bed_allocations.findFirst({
      where: {
        id: allocationId,
        ...boardingBedAllocationWhere(tenantId, scope),
      },
    });
  }
  const allocation = await db.bed_allocations.findFirst({
    where: {
      id: allocationId,
      ...boardingBedAllocationWhere(tenantId, scope),
    },
    select: { allocation_date: true, status: true },
  });
  if (!allocation) throw allocationNotFound();
  if (endDate < allocation.allocation_date) {
    throw new BadRequestException(
      'Allocation end date cannot be before its start date',
    );
  }
  throw new ConflictException('Allocation is no longer occupied');
}
