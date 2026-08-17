import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import { LabChemicalsService } from './lab-chemicals.service';
import { assertOrganizationInTenant } from '../common/organization-tenant-guard';
import { assertEquipmentSafeToDelete } from './lab-delete-guard.helper';
import { deleteParentWithLockedGuard } from '../common/locked-parent-delete.helper';
import { listLabEquipment, listLabMaintenance } from './lab-list.helper';

@Injectable()
export class LabService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly chemicalsService: LabChemicalsService,
  ) {}

  // ========== LAB EQUIPMENT ==========

  async createEquipment(data: Prisma.lab_equipmentUncheckedCreateInput) {
    // R42-xx: the optional body organization_id is a client-supplied FK into the
    // cross-tenant organizations table. The DB role bypasses RLS and the FK only
    // requires the org to exist in SOME tenant, so without this a tenant-A caller
    // could stamp tenant_id=A equipment that references tenant-B's organization
    // (leaking its existence / corrupting org-scoped reporting). No-op when null.
    await assertOrganizationInTenant(
      this.prisma,
      String(data.tenant_id),
      typeof data.organization_id === 'string'
        ? data.organization_id
        : undefined,
    );
    return this.prisma.lab_equipment.create({ data });
  }

  async findAllEquipment(
    tenantId: string,
    filters?: {
      search?: string;
      status?: string;
      category?: string;
      limit?: number;
      page?: number;
    },
  ) {
    return listLabEquipment(this.prisma, tenantId, filters);
  }

  async findEquipmentById(id: string, tenantId: string) {
    const equipment = await this.prisma.lab_equipment.findFirst({
      where: { id, tenant_id: tenantId },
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
    // lab_maintenance.equipment_id is onDelete: Cascade, so this hard delete
    // silently destroys the asset's entire maintenance + cost history. Refuse
    // once history exists and steer the caller to a terminal status instead
    // (see lab-delete-guard.helper.ts for the full rationale).
    // Counting and then deleting in two statements let a maintenance row
    // committed in between be cascade-erased while both requests reported
    // success. Hold the equipment row locked across the guard and the delete.
    return deleteParentWithLockedGuard(
      this.prisma,
      'lab_equipment',
      id,
      tenantId,
      () => new NotFoundException('Lab equipment not found'),
      async (tx) => {
        await assertEquipmentSafeToDelete(tx, id);
        return tx.lab_equipment.deleteMany({
          where: { id, tenant_id: tenantId },
        });
      },
    );
  }

  // ========== LAB MAINTENANCE ==========

  async createMaintenance(data: Prisma.lab_maintenanceUncheckedCreateInput) {
    // R8-20: the body equipment_id is a client-supplied FK — validate it
    // belongs to the caller's tenant before the create. The DB role bypasses
    // RLS and the FK only requires the equipment to exist in SOME tenant, so
    // without this a tenant-A caller could log maintenance against tenant-B's
    // equipment (row stamped tenant A) and the include/list join would then
    // leak tenant-B's equipment name/asset_code. findEquipmentById 404s on a
    // missing/foreign id (no cross-tenant existence oracle).
    await this.findEquipmentById(data.equipment_id, data.tenant_id);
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
      page?: number;
    },
  ) {
    return listLabMaintenance(this.prisma, tenantId, filters);
  }

  async completeMaintenance(id: string, tenantId: string) {
    const maintenance = await this.prisma.lab_maintenance.findFirst({
      where: { id, tenant_id: tenantId },
    });
    if (!maintenance)
      throw new NotFoundException('Maintenance record not found');
    const coherentEquipment = await this.prisma.lab_equipment.findFirst({
      where: { id: maintenance.equipment_id, tenant_id: tenantId },
      select: { id: true },
    });
    if (!coherentEquipment)
      throw new NotFoundException('Maintenance record not found');

    const now = new Date();
    // F-040: completing the maintenance record and stamping the equipment's
    // last_maintenance must be atomic so they cannot diverge on a partial fail.
    // R8-20: scope the equipment write with updateMany {id, tenant_id} (not a
    // bare-id update). A pre-fix maintenance row could carry a cross-tenant
    // equipment_id; the tenant predicate makes the stamp a no-op rather than
    // overwriting another tenant's equipment last_maintenance.
    const [completed] = await this.prisma.$transaction([
      this.prisma.lab_maintenance.update({
        where: { id },
        data: {
          status: 'completed',
          completed_at: now,
          updated_at: now,
        },
      }),
      this.prisma.lab_equipment.updateMany({
        where: { id: maintenance.equipment_id, tenant_id: tenantId },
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
    filters?: {
      category?: string;
      lowStock?: boolean;
      page?: number;
      limit?: number;
    },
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
