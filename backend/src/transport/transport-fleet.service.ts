import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import { assertOrganizationInTenant } from '../common/organization-tenant-guard';
import { deleteVehicleLocked } from './transport-delete.helper';
import { assertDriverStaffInOrganization } from './transport-driver-staff.guard';
import {
  buildVehicleWhere,
  resolveServiceDueCutoff,
  withServiceDue,
  withServiceDueList,
  VehicleListFilters,
} from './vehicle-service-due.helper';

// Shared by findAllVehicles + findVehicleById (identical projection); hoisted so
// the two call sites can't drift and the file stays under the 200-line cap.
const DRIVER_SUMMARY_SELECT: Prisma.transport_driversSelect = {
  id: true,
  first_name: true,
  last_name: true,
  phone: true,
  license_number: true,
  status: true,
};

@Injectable()
export class TransportFleetService {
  constructor(private prisma: PrismaService) {}

  // ========== VEHICLES ==========
  async createVehicle(data: Prisma.transport_vehiclesUncheckedCreateInput) {
    await assertOrganizationInTenant(
      this.prisma,
      data.tenant_id,
      data.organization_id,
    );
    // insurance_expiry is a date-only (@db.Date) column; coerce raw string.
    return this.prisma.transport_vehicles.create({
      data: {
        ...data,
        insurance_expiry: data.insurance_expiry
          ? new Date(data.insurance_expiry as string)
          : undefined,
      },
    });
  }

  async findAllVehicles(tenantId: string, filters?: VehicleListFilters) {
    // `service_due` is DERIVED, not a column, and the ?serviceDue= filter used to
    // be dropped silently — see vehicle-service-due.helper.ts for both.
    const cutoff = await resolveServiceDueCutoff(this.prisma, tenantId);
    const vehicles = await this.prisma.transport_vehicles.findMany({
      where: buildVehicleWhere(tenantId, cutoff, filters),
      include: {
        driver_vehicle_assignments: {
          where: { end_date: null },
          include: {
            transport_drivers: { select: DRIVER_SUMMARY_SELECT },
          },
        },
      },
      orderBy: { vehicle_registration: 'asc' },
      take: 100,
    });
    return withServiceDueList(vehicles, cutoff);
  }

  async findVehicleById(id: string, tenantId: string) {
    const vehicle = await this.prisma.transport_vehicles.findFirst({
      where: { id, tenant_id: tenantId },
      include: {
        driver_vehicle_assignments: {
          include: {
            transport_drivers: { select: DRIVER_SUMMARY_SELECT },
          },
        },
      },
    });
    if (!vehicle) throw new NotFoundException('Vehicle not found');
    // Detail reads carry the same derived flag as the list, so the fleet card and
    // the vehicle drawer can't disagree about whether a service is due.
    const cutoff = await resolveServiceDueCutoff(this.prisma, tenantId);
    return withServiceDue(vehicle, cutoff);
  }

  async updateVehicle(
    id: string,
    tenantId: string,
    data: Prisma.transport_vehiclesUncheckedUpdateInput,
  ) {
    await this.findVehicleById(id, tenantId);
    return this.prisma.transport_vehicles.update({
      where: { id },
      data: {
        ...data,
        insurance_expiry: data.insurance_expiry
          ? new Date(data.insurance_expiry as string)
          : undefined,
        updated_at: new Date(),
      },
    });
  }

  async deleteVehicle(id: string, tenantId: string) {
    await this.findVehicleById(id, tenantId);
    // fuel_logs.vehicle_id and transport_trips.vehicle_id are ON DELETE CASCADE:
    // without this guard the hard delete silently destroys fuel spend + trips.
    // Guard and delete run under ONE FOR UPDATE lock on the vehicle, so a fuel
    // log committed between the count and the delete can't be cascade-erased
    // unseen (transport-delete.helper.ts).
    return deleteVehicleLocked(this.prisma, id, tenantId);
  }

  // ========== DRIVERS ==========
  async createDriver(data: Prisma.transport_driversUncheckedCreateInput) {
    await assertOrganizationInTenant(
      this.prisma,
      data.tenant_id,
      data.organization_id,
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
    filters?: { status?: string; search?: string },
  ) {
    const where: Prisma.transport_driversWhereInput = { tenant_id: tenantId };

    if (filters?.status) where.status = filters.status;
    if (filters?.search) {
      where.OR = [
        { first_name: { contains: filters.search, mode: 'insensitive' } },
        { last_name: { contains: filters.search, mode: 'insensitive' } },
        { phone: { contains: filters.search, mode: 'insensitive' } },
        { license_number: { contains: filters.search, mode: 'insensitive' } },
      ];
    }

    return this.prisma.transport_drivers.findMany({
      where,
      include: {
        driver_vehicle_assignments: {
          where: { end_date: null },
          include: { transport_vehicles: true },
        },
      },
      orderBy: { first_name: 'asc' },
      take: 100,
    });
  }

  async findDriverById(id: string, tenantId: string) {
    const driver = await this.prisma.transport_drivers.findFirst({
      where: { id, tenant_id: tenantId },
      include: {
        driver_vehicle_assignments: {
          include: { transport_vehicles: true },
        },
      },
    });
    if (!driver) throw new NotFoundException('Driver not found');
    return driver;
  }

  async updateDriver(
    id: string,
    tenantId: string,
    data: Prisma.transport_driversUncheckedUpdateInput,
  ) {
    await this.findDriverById(id, tenantId);
    return this.prisma.transport_drivers.update({
      where: { id },
      data: {
        ...data,
        ...(data.license_expiry !== undefined && {
          license_expiry: new Date(data.license_expiry as string),
        }),
        updated_at: new Date(),
      },
    });
  }

  async deleteDriver(id: string, tenantId: string) {
    await this.findDriverById(id, tenantId);
    return this.prisma.transport_drivers.deleteMany({
      where: { id, tenant_id: tenantId },
    });
  }
}
