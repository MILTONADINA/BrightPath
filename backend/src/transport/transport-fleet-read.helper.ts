import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  buildVehicleWhere,
  resolveServiceDueCutoff,
  withServiceDueList,
  type VehicleListFilters,
} from './vehicle-service-due.helper';
import {
  resolveTransportReadOrganizationWhere,
  TRANSPORT_DRIVER_LIST_ROLES,
  TRANSPORT_VEHICLE_LIST_ROLES,
} from './transport-read-organization-scope.helper';

export const DRIVER_SUMMARY_SELECT: Prisma.transport_driversSelect = {
  id: true,
  first_name: true,
  last_name: true,
  phone: true,
  license_number: true,
  status: true,
};

export async function findAllTransportVehicles(
  prisma: PrismaService,
  tenantId: string,
  actorUserId: string,
  filters?: VehicleListFilters,
  capabilityRoles: readonly string[] = TRANSPORT_VEHICLE_LIST_ROLES,
) {
  const organizationWhere = await resolveTransportReadOrganizationWhere(
    prisma,
    tenantId,
    actorUserId,
    capabilityRoles,
  );
  const cutoff = await resolveServiceDueCutoff(prisma, tenantId);
  const limit = Math.min(Math.max(filters?.limit ?? 100, 1), 100);
  const vehicles = await prisma.transport_vehicles.findMany({
    where: buildVehicleWhere(tenantId, organizationWhere, cutoff, filters),
    include: {
      driver_vehicle_assignments: {
        where: { end_date: null },
        include: { transport_drivers: { select: DRIVER_SUMMARY_SELECT } },
      },
    },
    orderBy: [{ vehicle_registration: 'asc' }, { id: 'asc' }],
    skip: (Math.max(filters?.page ?? 1, 1) - 1) * limit,
    take: limit,
  });
  return withServiceDueList(vehicles, cutoff);
}

export async function findAllTransportDrivers(
  prisma: PrismaService,
  tenantId: string,
  actorUserId: string,
  filters?: { status?: string; search?: string; page?: number; limit?: number },
) {
  const organizationWhere = await resolveTransportReadOrganizationWhere(
    prisma,
    tenantId,
    actorUserId,
    TRANSPORT_DRIVER_LIST_ROLES,
  );
  const where: Prisma.transport_driversWhereInput = {
    tenant_id: tenantId,
    ...organizationWhere,
  };
  if (filters?.status) where.status = filters.status;
  if (filters?.search) {
    where.OR = [
      { first_name: { contains: filters.search, mode: 'insensitive' } },
      { last_name: { contains: filters.search, mode: 'insensitive' } },
      { phone: { contains: filters.search, mode: 'insensitive' } },
      { license_number: { contains: filters.search, mode: 'insensitive' } },
    ];
  }
  const page = Math.max(filters?.page ?? 1, 1);
  const limit = Math.min(Math.max(filters?.limit ?? 50, 1), 100);
  const [items, total] = await Promise.all([
    prisma.transport_drivers.findMany({
      where,
      include: {
        driver_vehicle_assignments: {
          where: { end_date: null },
          include: { transport_vehicles: true },
        },
      },
      orderBy: [{ first_name: 'asc' }, { id: 'asc' }],
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.transport_drivers.count({ where }),
  ]);
  return { items, meta: { page, limit, total, hasMore: page * limit < total } };
}
