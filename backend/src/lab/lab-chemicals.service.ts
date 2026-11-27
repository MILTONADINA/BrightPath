import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import {
  type ActorOrganizationScope,
  organizationRecordScopeWhere,
} from '../common/organization-scope.helper';
import { resolveLabCreateOrganization } from './lab-equipment-operations.helper';

/**
 * LabChemicalsService — chemical CRUD + stats split from LabService.
 */
@Injectable()
export class LabChemicalsService {
  constructor(private readonly prisma: PrismaService) {}

  async createChemical(
    data: Prisma.lab_chemicalsUncheckedCreateInput,
    scope: ActorOrganizationScope,
  ) {
    const organizationId = await resolveLabCreateOrganization(
      this.prisma,
      String(data.tenant_id),
      typeof data.organization_id === 'string' ? data.organization_id : null,
      scope,
    );
    return this.prisma.lab_chemicals.create({
      data: { ...data, organization_id: organizationId },
    });
  }

  async findAllChemicals(
    tenantId: string,
    scope: ActorOrganizationScope,
    filters?: {
      category?: string;
      lowStock?: boolean;
      page?: number;
      limit?: number;
    },
  ) {
    const where: Prisma.lab_chemicalsWhereInput = {
      tenant_id: tenantId,
      ...organizationRecordScopeWhere(scope),
    };

    if (filters?.category) where.category = filters.category;
    if (filters?.lowStock) {
      where.quantity = { lt: new Prisma.Decimal(10) };
    }

    const limit = Math.min(Math.max(filters?.limit ?? 50, 1), 100);
    const page = Math.max(filters?.page ?? 1, 1);
    const [data, total] = await Promise.all([
      this.prisma.lab_chemicals.findMany({
        where,
        orderBy: [{ name: 'asc' }, { id: 'asc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.lab_chemicals.count({ where }),
    ]);
    return {
      data,
      meta: { total, page, limit, hasMore: page * limit < total },
    };
  }

  async updateChemical(
    id: string,
    tenantId: string,
    data: Prisma.lab_chemicalsUncheckedUpdateInput,
    scope: ActorOrganizationScope,
  ) {
    const where: Prisma.lab_chemicalsWhereInput = {
      id,
      tenant_id: tenantId,
      ...organizationRecordScopeWhere(scope),
    };
    const chemical = await this.prisma.lab_chemicals.findFirst({
      where,
    });
    if (!chemical) throw new NotFoundException('Chemical not found');

    const updated = await this.prisma.lab_chemicals.updateMany({
      where,
      data: { ...data, updated_at: new Date() },
    });
    if (updated.count !== 1) throw new NotFoundException('Chemical not found');
    const result = await this.prisma.lab_chemicals.findFirst({ where });
    if (!result) throw new NotFoundException('Chemical not found');
    return result;
  }

  async getStats(tenantId: string, scope: ActorOrganizationScope) {
    const organizationWhere = organizationRecordScopeWhere(scope);
    const [totalEquipment, operational, pendingMaintenance, lowStock] =
      await Promise.all([
        this.prisma.lab_equipment.count({
          where: { tenant_id: tenantId, ...organizationWhere },
        }),
        this.prisma.lab_equipment.count({
          where: {
            tenant_id: tenantId,
            status: 'operational',
            ...organizationWhere,
          },
        }),
        this.prisma.lab_maintenance.count({
          where: {
            tenant_id: tenantId,
            status: 'pending',
            lab_equipment: {
              tenant_id: tenantId,
              ...organizationWhere,
            },
          },
        }),
        this.prisma.lab_chemicals.count({
          where: {
            tenant_id: tenantId,
            quantity: { lt: 10 },
            ...organizationWhere,
          },
        }),
      ]);

    return { totalEquipment, operational, pendingMaintenance, lowStock };
  }
}
