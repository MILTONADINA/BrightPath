import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';

@Injectable()
export class LabService {
  constructor(private readonly prisma: PrismaService) {}

  // ========== LAB EQUIPMENT ==========

  async createEquipment(data: Prisma.lab_equipmentUncheckedCreateInput) {
    return this.prisma.lab_equipment.create({ data });
  }

  async findAllEquipment(
    tenantId: string,
    filters?: {
      search?: string;
      status?: string;
      category?: string;
      limit?: number;
    },
  ) {
    const where: Prisma.lab_equipmentWhereInput = { tenant_id: tenantId };

    if (filters?.status) where.status = filters.status;
    if (filters?.category) where.category = filters.category;
    if (filters?.search) {
      where.OR = [
        { name: { contains: filters.search, mode: 'insensitive' } },
        { asset_code: { contains: filters.search, mode: 'insensitive' } },
      ];
    }

    return this.prisma.lab_equipment.findMany({
      where,
      orderBy: { name: 'asc' },
      take: filters?.limit ?? 100,
    });
  }

  async findEquipmentById(id: string, tenantId: string) {
    const equipment = await this.prisma.lab_equipment.findFirst({
      where: { id, tenant_id: tenantId },
      include: { lab_maintenance: { orderBy: { scheduled_date: 'desc' } } },
    });

    if (!equipment) {
      throw new NotFoundException('Equipment not found');
    }

    return equipment;
  }

  async updateEquipment(
    id: string,
    tenantId: string,
    data: Prisma.lab_equipmentUncheckedUpdateInput,
  ) {
    await this.findEquipmentById(id, tenantId);
    return this.prisma.lab_equipment.update({
      where: { id },
      data: { ...data, updated_at: new Date() },
    });
  }

  async updateEquipmentStatus(id: string, tenantId: string, status: string) {
    return this.updateEquipment(id, tenantId, { status });
  }

  async deleteEquipment(id: string, tenantId: string) {
    await this.findEquipmentById(id, tenantId);
    return this.prisma.lab_equipment.deleteMany({ where: { id, tenant_id: tenantId } });
  }

  // ========== LAB MAINTENANCE ==========

  async createMaintenance(data: Prisma.lab_maintenanceUncheckedCreateInput) {
    return this.prisma.lab_maintenance.create({
      data,
      include: { lab_equipment: true },
    });
  }

  async findAllMaintenance(
    tenantId: string,
    filters?: {
      equipmentId?: string;
      status?: string;
      limit?: number;
    },
  ) {
    const where: Prisma.lab_maintenanceWhereInput = { tenant_id: tenantId };

    if (filters?.equipmentId) where.equipment_id = filters.equipmentId;
    if (filters?.status) where.status = filters.status;

    return this.prisma.lab_maintenance.findMany({
      where,
      include: { lab_equipment: { select: { name: true, asset_code: true } } },
      orderBy: { scheduled_date: 'asc' },
      take: filters?.limit ?? 50,
    });
  }

  async completeMaintenance(id: string, tenantId: string) {
    const maintenance = await this.prisma.lab_maintenance.findFirst({
      where: { id, tenant_id: tenantId },
    });

    if (!maintenance) {
      throw new NotFoundException('Maintenance record not found');
    }

    // Update maintenance record
    const completed = await this.prisma.lab_maintenance.update({
      where: { id },
      data: {
        status: 'completed',
        completed_at: new Date(),
        updated_at: new Date(),
      },
    });

    // Update equipment last maintenance date
    await this.prisma.lab_equipment.update({
      where: { id: maintenance.equipment_id },
      data: { last_maintenance: new Date() },
    });

    return completed;
  }

  // ========== LAB CHEMICALS ==========

  async createChemical(data: Prisma.lab_chemicalsUncheckedCreateInput) {
    return this.prisma.lab_chemicals.create({ data });
  }

  async findAllChemicals(
    tenantId: string,
    filters?: {
      category?: string;
      lowStock?: boolean;
    },
  ) {
    const where: Prisma.lab_chemicalsWhereInput = { tenant_id: tenantId };

    if (filters?.category) where.category = filters.category;
    if (filters?.lowStock) {
      // Low stock: quantity below 10 units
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

    if (!chemical) {
      throw new NotFoundException('Chemical not found');
    }

    return this.prisma.lab_chemicals.update({
      where: { id },
      data: { ...data, updated_at: new Date() },
    });
  }

  // ========== STATS ==========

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
          where: {
            tenant_id: tenantId,
            quantity: { lt: 10 },
          },
        }),
      ]);

    return {
      totalEquipment,
      operational,
      pendingMaintenance,
      lowStock,
    };
  }
}
