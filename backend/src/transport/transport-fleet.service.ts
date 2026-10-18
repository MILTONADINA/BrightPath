import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import { assertOrganizationInTenant } from '../common/organization-tenant-guard';
import { assertDriverStaffInOrganization } from './transport-driver-staff.guard';
import { VehicleListFilters } from './vehicle-service-due.helper';
import {
  findAllTransportDrivers,
  findAllTransportVehicles,
} from './transport-fleet-read.helper';
import { MISSING_TRANSPORT_ACTOR } from './transport-read-organization-scope.helper';
import {
  createVehicleWithEvidence,
  getVehicleRecordsView,
  type VehicleEvidenceInput,
} from './transport.helper';
import {
  deleteTransportDriverForActor,
  deleteTransportVehicleForActor,
  findTransportDriverForActor,
  findTransportVehicleForActor,
  updateTransportDriverForActor,
  updateTransportVehicleForActor,
} from './transport-fleet-scoped-write.helper';
@Injectable()
export class TransportFleetService {
  constructor(private prisma: PrismaService) {}
  /** Register a vehicle with its safety evidence; the result reports records. */
  async createVehicle(
    data: Prisma.transport_vehiclesUncheckedCreateInput & {
      evidence?: VehicleEvidenceInput[];
    },
    actorUserId: string,
  ) {
    await assertOrganizationInTenant(
      this.prisma,
      data.tenant_id,
      data.organization_id,
      actorUserId,
      ['admin', 'principal'],
    );
    return createVehicleWithEvidence(this.prisma, data, actorUserId);
  }

  /** FR-013/FR-014: "records complete" / "records incomplete", never "safe". */
  getVehicleRecords(
    id: string,
    tenantId: string,
    actorUserId = MISSING_TRANSPORT_ACTOR,
  ) {
    return getVehicleRecordsView(this.prisma, tenantId, actorUserId, id);
  }

  findAllVehicles(
    tenantId: string,
    actorUserId: string,
    filters?: VehicleListFilters,
    capabilityRoles?: readonly string[],
  ) {
    return findAllTransportVehicles(
      this.prisma,
      tenantId,
      actorUserId,
      filters,
      capabilityRoles,
    );
  }
  async findVehicleById(
    id: string,
    tenantId: string,
    actorUserId = MISSING_TRANSPORT_ACTOR,
    capabilityRoles?: readonly string[],
  ) {
    return findTransportVehicleForActor(
      this.prisma,
      id,
      tenantId,
      actorUserId,
      capabilityRoles,
    );
  }
  async updateVehicle(
    id: string,
    tenantId: string,
    data: Prisma.transport_vehiclesUncheckedUpdateInput,
    actorUserId = MISSING_TRANSPORT_ACTOR,
  ) {
    return updateTransportVehicleForActor(
      this.prisma,
      id,
      tenantId,
      data,
      actorUserId,
    );
  }

  async deleteVehicle(
    id: string,
    tenantId: string,
    actorUserId = MISSING_TRANSPORT_ACTOR,
  ) {
    return deleteTransportVehicleForActor(
      this.prisma,
      id,
      tenantId,
      actorUserId,
    );
  }
  async createDriver(
    data: Prisma.transport_driversUncheckedCreateInput,
    actorUserId: string,
  ) {
    await assertOrganizationInTenant(
      this.prisma,
      data.tenant_id,
      data.organization_id,
      actorUserId,
      ['admin', 'principal'],
    );
    await assertDriverStaffInOrganization(
      this.prisma,
      data.tenant_id,
      data.organization_id,
      data.staff_id,
    );
    // license_expiry is a required date-only (@db.Date) column; coerce raw string.
    return this.prisma.transport_drivers.create({
      data: { ...data, license_expiry: new Date(data.license_expiry) },
    });
  }

  async findAllDrivers(
    tenantId: string,
    actorUserId: string,
    filters?: {
      status?: string;
      search?: string;
      page?: number;
      limit?: number;
    },
  ) {
    return findAllTransportDrivers(this.prisma, tenantId, actorUserId, filters);
  }

  async findDriverById(
    id: string,
    tenantId: string,
    actorUserId = MISSING_TRANSPORT_ACTOR,
    capabilityRoles?: readonly string[],
  ) {
    return findTransportDriverForActor(
      this.prisma,
      id,
      tenantId,
      actorUserId,
      capabilityRoles,
    );
  }

  async updateDriver(
    id: string,
    tenantId: string,
    data: Prisma.transport_driversUncheckedUpdateInput,
    actorUserId = MISSING_TRANSPORT_ACTOR,
  ) {
    return updateTransportDriverForActor(
      this.prisma,
      id,
      tenantId,
      data,
      actorUserId,
    );
  }

  async deleteDriver(
    id: string,
    tenantId: string,
    actorUserId = MISSING_TRANSPORT_ACTOR,
  ) {
    return deleteTransportDriverForActor(
      this.prisma,
      id,
      tenantId,
      actorUserId,
    );
  }
}
