import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import { LabChemicalsService } from './lab-chemicals.service';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { listLabEquipment, listLabMaintenance } from './lab-list.helper';
import {
  completeScopedLabMaintenance,
  createScopedLabEquipment,
  createScopedLabMaintenance,
  deleteScopedLabEquipment,
  findScopedLabEquipment,
  updateScopedLabEquipment,
} from './lab-equipment-operations.helper';

@Injectable()
export class LabService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly chemicalsService: LabChemicalsService,
  ) {}
  createEquipment(
    data: Prisma.lab_equipmentUncheckedCreateInput,
    scope: ActorOrganizationScope,
  ) {
    return createScopedLabEquipment(this.prisma, data, scope);
  }

  async findAllEquipment(
    tenantId: string,
    scope: ActorOrganizationScope,
    filters?: {
      search?: string;
      status?: string;
      category?: string;
      limit?: number;
      page?: number;
    },
  ) {
    return listLabEquipment(this.prisma, tenantId, scope, filters);
  }

  findEquipmentById(
    id: string,
    tenantId: string,
    scope: ActorOrganizationScope,
  ) {
    return findScopedLabEquipment(this.prisma, id, tenantId, scope);
  }

  async updateEquipment(
    id: string,
    tenantId: string,
    data: Prisma.lab_equipmentUncheckedUpdateInput,
    scope: ActorOrganizationScope,
  ) {
    return updateScopedLabEquipment(this.prisma, id, tenantId, data, scope);
  }

  updateEquipmentStatus(
    id: string,
    tenantId: string,
    status: string,
    scope: ActorOrganizationScope,
  ) {
    return this.updateEquipment(id, tenantId, { status }, scope);
  }

  deleteEquipment(id: string, tenantId: string, scope: ActorOrganizationScope) {
    return deleteScopedLabEquipment(this.prisma, id, tenantId, scope);
  }

  // ========== LAB MAINTENANCE ==========

  createMaintenance(
    data: Prisma.lab_maintenanceUncheckedCreateInput,
    scope: ActorOrganizationScope,
  ) {
    return createScopedLabMaintenance(this.prisma, data, scope);
  }

  async findAllMaintenance(
    tenantId: string,
    scope: ActorOrganizationScope,
    filters?: {
      equipmentId?: string;
      status?: string;
      limit?: number;
      page?: number;
    },
  ) {
    return listLabMaintenance(this.prisma, tenantId, scope, filters);
  }

  completeMaintenance(
    id: string,
    tenantId: string,
    scope: ActorOrganizationScope,
  ) {
    return completeScopedLabMaintenance(this.prisma, id, tenantId, scope);
  }

  // ── Delegated to LabChemicalsService ──

  createChemical(
    data: Prisma.lab_chemicalsUncheckedCreateInput,
    scope: ActorOrganizationScope,
  ) {
    return this.chemicalsService.createChemical(data, scope);
  }

  findAllChemicals(
    tenantId: string,
    scope: ActorOrganizationScope,
    filters?: {
      category?: string;
      lowStock?: boolean;
      page?: number;
      limit?: number;
    },
  ) {
    return this.chemicalsService.findAllChemicals(tenantId, scope, filters);
  }

  updateChemical(
    id: string,
    tenantId: string,
    data: Prisma.lab_chemicalsUncheckedUpdateInput,
    scope: ActorOrganizationScope,
  ) {
    return this.chemicalsService.updateChemical(id, tenantId, data, scope);
  }

  getStats(tenantId: string, scope: ActorOrganizationScope) {
    return this.chemicalsService.getStats(tenantId, scope);
  }
}
