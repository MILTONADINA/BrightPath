import { NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  deleteDriverLocked,
  deleteVehicleLocked,
} from './transport-delete.helper';
import { DRIVER_SUMMARY_SELECT } from './transport-fleet-read.helper';
import {
  updateVehicleWithEvidence,
  type VehicleEvidenceWrite,
} from './transport.helper';
import {
  TRANSPORT_DRIVER_LIST_ROLES,
  TRANSPORT_VEHICLE_DETAIL_ROLES,
  TRANSPORT_WRITE_ROLES,
  resolveTransportOrganizationScope,
  transportOrganizationWhere,
} from './transport-read-organization-scope.helper';
import {
  resolveServiceDueCutoff,
  withServiceDue,
} from './vehicle-service-due.helper';

export async function findTransportVehicleForActor(
  prisma: PrismaService,
  id: string,
  tenantId: string,
  actorUserId: string,
  capabilityRoles: readonly string[] = TRANSPORT_VEHICLE_DETAIL_ROLES,
) {
  const scope = await resolveTransportOrganizationScope(
    prisma,
    tenantId,
    actorUserId,
    capabilityRoles,
  );
  const vehicle = await prisma.transport_vehicles.findFirst({
    where: { id, tenant_id: tenantId, ...transportOrganizationWhere(scope) },
    include: {
      // The detail shares the list's DTO, so it carries open assignments only.
      driver_vehicle_assignments: {
        where: { end_date: null },
        include: { transport_drivers: { select: DRIVER_SUMMARY_SELECT } },
      },
    },
  });
  if (!vehicle) throw new NotFoundException('Vehicle not found');
  return withServiceDue(
    vehicle,
    await resolveServiceDueCutoff(prisma, tenantId),
  );
}

export async function updateTransportVehicleForActor(
  prisma: PrismaService,
  id: string,
  tenantId: string,
  data: Prisma.transport_vehiclesUncheckedUpdateInput & VehicleEvidenceWrite,
  actorUserId: string,
) {
  const vehicle = await findTransportVehicleForActor(
    prisma,
    id,
    tenantId,
    actorUserId,
    TRANSPORT_WRITE_ROLES,
  );
  return updateVehicleWithEvidence(
    prisma,
    { tenantId, userId: actorUserId },
    { id: vehicle.id, organization_id: vehicle.organization_id },
    data,
  );
}

export async function deleteTransportVehicleForActor(
  prisma: PrismaService,
  id: string,
  tenantId: string,
  actorUserId: string,
) {
  const vehicle = await findTransportVehicleForActor(
    prisma,
    id,
    tenantId,
    actorUserId,
    TRANSPORT_WRITE_ROLES,
  );
  return deleteVehicleLocked(prisma, id, tenantId, vehicle.organization_id);
}

export async function findTransportDriverForActor(
  prisma: PrismaService,
  id: string,
  tenantId: string,
  actorUserId: string,
  capabilityRoles: readonly string[] = TRANSPORT_DRIVER_LIST_ROLES,
) {
  const scope = await resolveTransportOrganizationScope(
    prisma,
    tenantId,
    actorUserId,
    capabilityRoles,
  );
  const driver = await prisma.transport_drivers.findFirst({
    where: { id, tenant_id: tenantId, ...transportOrganizationWhere(scope) },
    include: {
      driver_vehicle_assignments: { include: { transport_vehicles: true } },
    },
  });
  if (!driver) throw new NotFoundException('Driver not found');
  return driver;
}

export async function updateTransportDriverForActor(
  prisma: PrismaService,
  id: string,
  tenantId: string,
  data: Prisma.transport_driversUncheckedUpdateInput,
  actorUserId: string,
) {
  const driver = await findTransportDriverForActor(
    prisma,
    id,
    tenantId,
    actorUserId,
    TRANSPORT_WRITE_ROLES,
  );
  return prisma.transport_drivers.update({
    where: { id, tenant_id: tenantId, organization_id: driver.organization_id },
    data: {
      ...data,
      ...(data.license_expiry !== undefined && {
        license_expiry: new Date(data.license_expiry as string),
      }),
      updated_at: new Date(),
    },
  });
}

export async function deleteTransportDriverForActor(
  prisma: PrismaService,
  id: string,
  tenantId: string,
  actorUserId: string,
) {
  const driver = await findTransportDriverForActor(
    prisma,
    id,
    tenantId,
    actorUserId,
    TRANSPORT_WRITE_ROLES,
  );
  return deleteDriverLocked(prisma, id, tenantId, driver.organization_id);
}
