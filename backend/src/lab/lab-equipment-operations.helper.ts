import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  type ActorOrganizationScope,
  organizationRecordScopeWhere,
  scopeCoversOrganization,
} from '../common/organization-scope.helper';
import { deleteParentWithLockedGuard } from '../common/locked-parent-delete.helper';
import { PrismaService } from '../prisma/prisma.service';
import { assertEquipmentSafeToDelete } from './lab-delete-guard.helper';

const equipmentWhere = (
  id: string,
  tenantId: string,
  scope: ActorOrganizationScope,
): Prisma.lab_equipmentWhereInput => ({
  id,
  tenant_id: tenantId,
  ...organizationRecordScopeWhere(scope),
});

const maintenanceWhere = (
  id: string,
  tenantId: string,
  scope: ActorOrganizationScope,
): Prisma.lab_maintenanceWhereInput => ({
  id,
  tenant_id: tenantId,
  lab_equipment: {
    is: {
      tenant_id: tenantId,
      ...organizationRecordScopeWhere(scope),
    },
  },
});

/** Resolve a client-selected or implicit lab school without inventing scope. */
export async function resolveLabCreateOrganization(
  prisma: PrismaService,
  tenantId: string,
  requested: string | null | undefined,
  scope: ActorOrganizationScope,
): Promise<string | null> {
  let organizationId = requested ?? null;
  if (!organizationId && !scope.tenantWide) {
    if (scope.organizationIds.length !== 1) {
      throw new ForbiddenException(
        'A single authorized school is required for this lab record',
      );
    }
    organizationId = scope.organizationIds[0];
  }
  if (!organizationId) return null;
  const organization = await prisma.organizations.findFirst({
    where: { id: organizationId, tenant_id: tenantId },
    select: { id: true },
  });
  if (!organization || !scopeCoversOrganization(scope, organization.id)) {
    throw new NotFoundException('Organization not found');
  }
  return organization.id;
}

export async function createScopedLabEquipment(
  prisma: PrismaService,
  data: Prisma.lab_equipmentUncheckedCreateInput,
  scope: ActorOrganizationScope,
) {
  const tenantId = String(data.tenant_id);
  const organizationId = await resolveLabCreateOrganization(
    prisma,
    tenantId,
    typeof data.organization_id === 'string' ? data.organization_id : null,
    scope,
  );
  return prisma.lab_equipment.create({
    data: { ...data, organization_id: organizationId },
  });
}

export async function findScopedLabEquipment(
  prisma: PrismaService,
  id: string,
  tenantId: string,
  scope: ActorOrganizationScope,
) {
  const equipment = await prisma.lab_equipment.findFirst({
    where: equipmentWhere(id, tenantId, scope),
    include: {
      lab_maintenance: {
        where: { tenant_id: tenantId },
        orderBy: { scheduled_date: 'desc' },
      },
    },
  });
  if (!equipment) throw new NotFoundException('Equipment not found');
  return equipment;
}

export async function updateScopedLabEquipment(
  prisma: PrismaService,
  id: string,
  tenantId: string,
  data: Prisma.lab_equipmentUncheckedUpdateInput,
  scope: ActorOrganizationScope,
) {
  const where = equipmentWhere(id, tenantId, scope);
  const result = await prisma.lab_equipment.updateMany({
    where,
    data: { ...data, updated_at: new Date() },
  });
  if (result.count !== 1) throw new NotFoundException('Equipment not found');
  const equipment = await prisma.lab_equipment.findFirst({ where });
  if (!equipment) throw new NotFoundException('Equipment not found');
  return equipment;
}

export function deleteScopedLabEquipment(
  prisma: PrismaService,
  id: string,
  tenantId: string,
  scope: ActorOrganizationScope,
) {
  return deleteParentWithLockedGuard(
    prisma,
    'lab_equipment',
    id,
    tenantId,
    () => new NotFoundException('Equipment not found'),
    async (tx) => {
      const where = equipmentWhere(id, tenantId, scope);
      const scoped = await tx.lab_equipment.findFirst({
        where,
        select: { id: true },
      });
      if (!scoped) throw new NotFoundException('Equipment not found');
      await assertEquipmentSafeToDelete(tx, id);
      return tx.lab_equipment.deleteMany({ where });
    },
  );
}

export async function createScopedLabMaintenance(
  prisma: PrismaService,
  data: Prisma.lab_maintenanceUncheckedCreateInput,
  scope: ActorOrganizationScope,
) {
  await findScopedLabEquipment(
    prisma,
    data.equipment_id,
    String(data.tenant_id),
    scope,
  );
  return prisma.lab_maintenance.create({
    data,
    include: { lab_equipment: true },
  });
}

export function completeScopedLabMaintenance(
  prisma: PrismaService,
  id: string,
  tenantId: string,
  scope: ActorOrganizationScope,
) {
  return prisma.$transaction(async (tx) => {
    const scopedWhere = maintenanceWhere(id, tenantId, scope);
    const maintenance = await tx.lab_maintenance.findFirst({
      where: scopedWhere,
    });
    if (!maintenance) {
      throw new NotFoundException('Maintenance record not found');
    }
    const now = new Date();
    const completed = await tx.lab_maintenance.updateMany({
      where: scopedWhere,
      data: { status: 'completed', completed_at: now, updated_at: now },
    });
    const equipment = await tx.lab_equipment.updateMany({
      where: equipmentWhere(maintenance.equipment_id, tenantId, scope),
      data: { last_maintenance: now },
    });
    if (completed.count !== 1 || equipment.count !== 1) {
      throw new NotFoundException('Maintenance record not found');
    }
    const result = await tx.lab_maintenance.findFirst({ where: scopedWhere });
    if (!result) throw new NotFoundException('Maintenance record not found');
    return result;
  });
}
