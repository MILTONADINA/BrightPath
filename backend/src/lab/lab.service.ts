import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import { LabChemicalsService } from './lab-chemicals.service';

@Injectable()
export class LabService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly chemicalsService: LabChemicalsService,
  ) {}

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
    if (!equipment) throw new NotFoundException('Equipment not found');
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
    return this.prisma.lab_equipment.deleteMany({
      where: { id, tenant_id: tenantId },
    });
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
    filters?: { equipmentId?: string; status?: string; limit?: number },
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
    if (!maintenance)
      throw new NotFoundException('Maintenance record not found');

    const now = new Date();
    // F-040: completing the maintenance record and stamping the equipment's
    // last_maintenance must be atomic so they cannot diverge on a partial fail.
    const [completed] = await this.prisma.$transaction([
      this.prisma.lab_maintenance.update({
        where: { id },
        data: {
          status: 'completed',
          completed_at: now,
          updated_at: now,
        },
      }),
      this.prisma.lab_equipment.update({
        where: { id: maintenance.equipment_id },
        data: { last_maintenance: now },
      }),
    ]);

    return completed;
  }

  // ── Delegated to LabChemicalsService ──

  createChemical(data: Prisma.lab_chemicalsUncheckedCreateInput) {
    return this.chemicalsService.createChemical(data);
  }

  findAllChemicals(
    tenantId: string,
    filters?: { category?: string; lowStock?: boolean },
  ) {
    return this.chemicalsService.findAllChemicals(tenantId, filters);
  }

  updateChemical(
    id: string,
    tenantId: string,
    data: Prisma.lab_chemicalsUncheckedUpdateInput,
  ) {
    return this.chemicalsService.updateChemical(id, tenantId, data);
  }

  getStats(tenantId: string) {
    return this.chemicalsService.getStats(tenantId);
  }
}
