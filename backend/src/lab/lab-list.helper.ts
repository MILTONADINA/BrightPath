import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  type ActorOrganizationScope,
  organizationRecordScopeWhere,
} from '../common/organization-scope.helper';

type PageInput = { page?: number; limit?: number };

function page(input?: PageInput) {
  const limit = Math.min(Math.max(input?.limit ?? 50, 1), 100);
  const page = Math.max(input?.page ?? 1, 1);
  return { page, limit, skip: (page - 1) * limit };
}

function envelope<T>(data: T[], total: number, pageNo: number, limit: number) {
  return {
    data,
    meta: {
      total,
      page: pageNo,
      limit,
      hasMore: pageNo * limit < total,
    },
  };
}

export async function listLabEquipment(
  prisma: PrismaService,
  tenantId: string,
  scope: ActorOrganizationScope,
  filters?: PageInput & { search?: string; status?: string; category?: string },
) {
  const where: Prisma.lab_equipmentWhereInput = {
    tenant_id: tenantId,
    ...organizationRecordScopeWhere(scope),
  };
  if (filters?.status) where.status = filters.status;
  if (filters?.category) where.category = filters.category;
  if (filters?.search) {
    where.OR = [
      { name: { contains: filters.search, mode: 'insensitive' } },
      { asset_code: { contains: filters.search, mode: 'insensitive' } },
    ];
  }
  const p = page(filters);
  const [data, total] = await Promise.all([
    prisma.lab_equipment.findMany({
      where,
      orderBy: [{ name: 'asc' }, { id: 'asc' }],
      skip: p.skip,
      take: p.limit,
    }),
    prisma.lab_equipment.count({ where }),
  ]);
  return envelope(data, total, p.page, p.limit);
}

export async function listLabMaintenance(
  prisma: PrismaService,
  tenantId: string,
  scope: ActorOrganizationScope,
  filters?: PageInput & { equipmentId?: string; status?: string },
) {
  const where: Prisma.lab_maintenanceWhereInput = {
    tenant_id: tenantId,
    // Fail closed on pre-constraint mismatches in either direction.
    lab_equipment: {
      tenant_id: tenantId,
      ...organizationRecordScopeWhere(scope),
    },
  };
  if (filters?.equipmentId) where.equipment_id = filters.equipmentId;
  if (filters?.status) where.status = filters.status;
  const p = page(filters);
  const [data, total] = await Promise.all([
    prisma.lab_maintenance.findMany({
      where,
      include: {
        lab_equipment: { select: { name: true, asset_code: true } },
      },
      orderBy: [{ scheduled_date: 'asc' }, { id: 'asc' }],
      skip: p.skip,
      take: p.limit,
    }),
    prisma.lab_maintenance.count({ where }),
  ]);
  return envelope(data, total, p.page, p.limit);
}
