import { BadRequestException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  TRANSPORT_WRITE_ROLES,
  resolveTransportOrganizationScope,
  transportOrganizationWhere,
} from './transport-read-organization-scope.helper';

export async function assertStudentRouteOrganization(
  prisma: PrismaService,
  tenantId: string,
  actorUserId: string,
  studentId: string,
  routeId: string,
  stopId?: string,
) {
  const scope = await resolveTransportOrganizationScope(
    prisma,
    tenantId,
    actorUserId,
    TRANSPORT_WRITE_ROLES,
  );
  const [student, route, stop] = await Promise.all([
    prisma.students.findFirst({
      where: {
        id: studentId,
        tenant_id: tenantId,
        deleted_at: null,
        ...transportOrganizationWhere(scope),
      },
      select: { organization_id: true },
    }),
    prisma.transport_routes.findFirst({
      where: { id: routeId, tenant_id: tenantId, ...transportOrganizationWhere(scope) }, // prettier-ignore
      select: { organization_id: true },
    }),
    stopId !== undefined
      ? prisma.route_stops.findFirst({
          where: {
            id: stopId,
            route_id: routeId,
            tenant_id: tenantId,
            transport_routes: transportOrganizationWhere(scope),
          },
          select: { id: true },
        })
      : Promise.resolve(null),
  ]);
  if (!student) throw new NotFoundException('Student not found');
  if (!route) throw new NotFoundException('Route not found');
  if (stopId !== undefined && !stop)
    throw new NotFoundException('Route stop not found');
  if (student.organization_id !== route.organization_id) {
    throw new BadRequestException(
      'Student and transport route must belong to the same school',
    );
  }
  return { organizationId: route.organization_id };
}

export async function assertDriverVehicleOrganization(
  prisma: PrismaService,
  tenantId: string,
  actorUserId: string,
  driverId: string,
  vehicleId: string,
) {
  const scope = await resolveTransportOrganizationScope(
    prisma,
    tenantId,
    actorUserId,
    TRANSPORT_WRITE_ROLES,
  );
  const [driver, vehicle] = await Promise.all([
    prisma.transport_drivers.findFirst({
      where: { id: driverId, tenant_id: tenantId, ...transportOrganizationWhere(scope) }, // prettier-ignore
      select: { organization_id: true },
    }),
    prisma.transport_vehicles.findFirst({
      where: { id: vehicleId, tenant_id: tenantId, ...transportOrganizationWhere(scope) }, // prettier-ignore
      select: { organization_id: true },
    }),
  ]);
  if (!driver) throw new NotFoundException('Driver not found');
  if (!vehicle) throw new NotFoundException('Vehicle not found');
  if (driver.organization_id !== vehicle.organization_id) {
    throw new BadRequestException(
      'Driver and vehicle must belong to the same school',
    );
  }
  return { organizationId: vehicle.organization_id };
}

export async function assertTransportTripOrganizations(
  prisma: PrismaService,
  tenantId: string,
  actorUserId: string,
  vehicleId: string,
  routeId?: string | null,
  driverId?: string | null,
) {
  const scope = await resolveTransportOrganizationScope(
    prisma,
    tenantId,
    actorUserId,
    ['admin', 'school_admin', 'principal', 'transport_officer'],
  );
  const [vehicle, route, driver] = await Promise.all([
    prisma.transport_vehicles.findFirst({
      where: { id: vehicleId, tenant_id: tenantId, ...transportOrganizationWhere(scope) }, // prettier-ignore
      select: { organization_id: true },
    }),
    routeId
      ? prisma.transport_routes.findFirst({
          where: { id: routeId, tenant_id: tenantId, ...transportOrganizationWhere(scope) }, // prettier-ignore
          select: { organization_id: true },
        })
      : Promise.resolve(null),
    driverId
      ? prisma.transport_drivers.findFirst({
          where: { id: driverId, tenant_id: tenantId, ...transportOrganizationWhere(scope) }, // prettier-ignore
          select: { organization_id: true },
        })
      : Promise.resolve(null),
  ]);
  if (!vehicle) throw new NotFoundException('Vehicle not found');
  if (routeId && !route) throw new NotFoundException('Route not found');
  if (driverId && !driver) throw new NotFoundException('Driver not found');
  if (
    (route && route.organization_id !== vehicle.organization_id) ||
    (driver && driver.organization_id !== vehicle.organization_id)
  ) {
    throw new BadRequestException(
      'Trip vehicle, route, and driver must belong to the same school',
    );
  }
  return { organizationId: vehicle.organization_id };
}
