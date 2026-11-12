import { ConflictException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { UpdateMaintenanceRequestDto } from './dto/maintenance.dto';

/**
 * Persist a maintenance PATCH with a compare-and-set when it changes status.
 *
 * A read-time terminal-state check is not enough: two requests can both read
 * `in_progress`, then a completion can commit before a stale retry writes
 * `in_progress` and reopens the completed work order. Matching the status that
 * was validated makes only one transition win.
 */
export async function updateMaintenanceRequestGuarded(
  prisma: PrismaService,
  id: string,
  tenantId: string,
  organizationId: string | null,
  existingStatus: string,
  dto: UpdateMaintenanceRequestDto,
) {
  const now = new Date();
  const startedAt =
    dto.status === 'in_progress' && existingStatus !== 'in_progress'
      ? { started_at: now }
      : undefined;

  const { count } = await prisma.maintenance_requests.updateMany({
    where: {
      id,
      tenant_id: tenantId,
      // FR-014: the school the in-scope read found, so the write cannot land
      // on a row that moved to another school after the check.
      organization_id: organizationId,
      ...(dto.status !== undefined && { status: existingStatus }),
    },
    data: {
      ...(dto.status !== undefined && { status: dto.status }),
      ...(dto.title !== undefined && { title: dto.title }),
      ...(dto.description !== undefined && { description: dto.description }),
      ...(dto.category !== undefined && { category: dto.category }),
      ...(dto.priority !== undefined && { priority: dto.priority }),
      ...(dto.location !== undefined && { location: dto.location }),
      ...(dto.assigned_to !== undefined && { assigned_to: dto.assigned_to }),
      ...(dto.notes !== undefined && { notes: dto.notes }),
      ...startedAt,
      // FR-006: every write moves the work-order version, so a completion made
      // against an earlier version is stale and cannot complete this one.
      work_order_version: { increment: 1 },
      updated_at: now,
    },
  });
  if (count === 0) {
    const current = await prisma.maintenance_requests.findFirst({
      where: { id, tenant_id: tenantId, organization_id: organizationId },
      select: { id: true },
    });
    if (!current) throw new NotFoundException('Maintenance request not found');
    throw new ConflictException(
      'Maintenance request changed while it was being updated',
    );
  }

  const updated = await prisma.maintenance_requests.findFirst({
    where: { id, tenant_id: tenantId, organization_id: organizationId },
  });
  if (!updated) throw new NotFoundException('Maintenance request not found');
  return updated;
}
