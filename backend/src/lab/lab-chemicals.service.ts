import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';

/**
 * LabChemicalsService — chemical CRUD + stats split from LabService.
 */
@Injectable()
export class LabChemicalsService {
  constructor(private readonly prisma: PrismaService) {}

  async createChemical(data: Prisma.lab_chemicalsUncheckedCreateInput) {
    return this.prisma.lab_chemicals.create({ data });
  }

  async findAllChemicals(
    tenantId: string,
    filters?: { category?: string; lowStock?: boolean },
  ) {
    const where: Prisma.lab_chemicalsWhereInput = { tenant_id: tenantId };

    if (filters?.category) where.category = filters.category;
    if (filters?.lowStock) {
      where.quantity = { lt: new Prisma.Decimal(10) };
    }

    return this.prisma.lab_chemicals.findMany({
      where,
      orderBy: { name: 'asc' },
      take: 100,
    });
  }

  async updateChemical(
    id: string,
    tenantId: string,
    data: Prisma.lab_chemicalsUncheckedUpdateInput,
  ) {
    const chemical = await this.prisma.lab_chemicals.findFirst({
      where: { id, tenant_id: tenantId },
    });
    if (!chemical) throw new NotFoundException('Chemical not found');

    return this.prisma.lab_chemicals.update({
      where: { id },
      data: { ...data, updated_at: new Date() },
    });
  }

  async getStats(tenantId: string) {
    const [totalEquipment, operational, pendingMaintenance, lowStock] =
      await Promise.all([
        this.prisma.lab_equipment.count({ where: { tenant_id: tenantId } }),
        this.prisma.lab_equipment.count({
          where: { tenant_id: tenantId, status: 'operational' },
        }),
        this.prisma.lab_maintenance.count({
          where: { tenant_id: tenantId, status: 'pending' },
        }),
        this.prisma.lab_chemicals.count({
          where: { tenant_id: tenantId, quantity: { lt: 10 } },
        }),
      ]);

    return { totalEquipment, operational, pendingMaintenance, lowStock };
  }
}
