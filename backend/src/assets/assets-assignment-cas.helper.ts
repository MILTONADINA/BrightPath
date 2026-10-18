import { ConflictException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

interface AssignmentState {
  organization_id?: string;
  assigned_to: string | null;
  status: string | null;
  updated_at: Date;
}

/**
 * Claim an unassigned asset with a compare-and-set. Without assigned_to:null in
 * the write predicate, two admins can both receive 200 while the second silently
 * steals the asset from the first assignee.
 */
export async function assignAssetCas<T extends AssignmentState>(
  prisma: PrismaService,
  tenantId: string,
  assetId: string,
  current: T,
  assignedTo: string,
): Promise<T> {
  if (current.assigned_to === assignedTo) return current;
  if (current.assigned_to) {
    throw new ConflictException('Asset is already assigned; use transfer');
  }

  const updatedAt = new Date();
  const { count } = await prisma.assets.updateMany({
    where: {
      id: assetId,
      tenant_id: tenantId,
      assigned_to: null,
      status: current.status,
      ...(current.organization_id
        ? { organization_id: current.organization_id }
        : {}),
    },
    data: {
      assigned_to: assignedTo,
      status: 'assigned',
      updated_at: updatedAt,
    },
  });
  if (count !== 1) {
    throw new ConflictException('Asset assignment changed concurrently');
  }
  return {
    ...current,
    assigned_to: assignedTo,
    status: 'assigned',
    updated_at: updatedAt,
  };
}

/**
 * Release only the assignee observed by the caller. A bare-id update can erase a
 * concurrent transfer that committed between the ownership read and this write.
 */
export async function unassignAssetCas<T extends AssignmentState>(
  prisma: PrismaService,
  tenantId: string,
  assetId: string,
  current: T,
): Promise<T> {
  if (!current.assigned_to) return current;

  const priorAssignee = current.assigned_to;
  const updatedAt = new Date();
  const { count } = await prisma.assets.updateMany({
    where: {
      id: assetId,
      tenant_id: tenantId,
      assigned_to: priorAssignee,
      status: current.status,
      ...(current.organization_id
        ? { organization_id: current.organization_id }
        : {}),
    },
    data: {
      assigned_to: null,
      status: 'available',
      updated_at: updatedAt,
    },
  });
  if (count !== 1) {
    throw new ConflictException('Asset assignment changed concurrently');
  }
  return {
    ...current,
    assigned_to: null,
    status: 'available',
    updated_at: updatedAt,
  };
}
