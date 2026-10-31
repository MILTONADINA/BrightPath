import { NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

/**
 * Tenant-ownership guards for the transport module.
 *
 * The Prisma DB role BYPASSES RLS, so these `findFirst({ id, tenant_id })`
 * lookups are the ONLY layer enforcing tenant isolation when a service
 * FK-references an entity supplied by the caller (driverId, vehicleId,
 * studentId, routeId, stopId). Each guard 404s on a miss so a tenant can
 * never read/mutate or attach to another tenant's transport entity.
 *
 * Driver, vehicle and route guards also pin the school (organization_id)
 * the caller was authorised for, so a same-tenant row of another school 404s.
 *
 * Extracted as pure helpers (mirroring kcse-analytics.helpers.ts) to keep
 * transport-assignments.service.ts within its 200-line budget.
 */

export async function assertDriverInTenant(
  prisma: PrismaService,
  driverId: string,
  tenantId: string,
  organizationId: string,
): Promise<void> {
  const driver = await prisma.transport_drivers.findFirst({
    where: {
      id: driverId,
      tenant_id: tenantId,
      organization_id: organizationId,
    },
    select: { id: true },
  });
  if (!driver) throw new NotFoundException('Driver not found');
}

export async function assertVehicleInTenant(
  prisma: PrismaService,
  vehicleId: string,
  tenantId: string,
  organizationId: string,
): Promise<void> {
  const vehicle = await prisma.transport_vehicles.findFirst({
    where: {
      id: vehicleId,
      tenant_id: tenantId,
      organization_id: organizationId,
    },
    select: { id: true },
  });
  if (!vehicle) throw new NotFoundException('Vehicle not found');
}

export async function assertStudentInTenant(
  prisma: PrismaService,
  studentId: string,
  tenantId: string,
): Promise<void> {
  const student = await prisma.students.findFirst({
    where: { id: studentId, tenant_id: tenantId, deleted_at: null },
    select: { id: true },
  });
  if (!student) throw new NotFoundException('Student not found');
}

export async function assertRouteInTenant(
  prisma: PrismaService,
  routeId: string,
  tenantId: string,
  organizationId: string,
): Promise<void> {
  const route = await prisma.transport_routes.findFirst({
    where: {
      id: routeId,
      tenant_id: tenantId,
      organization_id: organizationId,
    },
    select: { id: true },
  });
  if (!route) throw new NotFoundException('Route not found');
}

/**
 * A stop must belong to the given route AND that route must belong to the
 * caller's tenant. Guards against attaching an assignment to a foreign stop.
 */
export async function assertStopInRouteTenant(
  prisma: PrismaService,
  stopId: string,
  routeId: string,
  tenantId: string,
): Promise<void> {
  const stop = await prisma.route_stops.findFirst({
    where: {
      id: stopId,
      route_id: routeId,
      transport_routes: { tenant_id: tenantId },
    },
    select: { id: true },
  });
  if (!stop) throw new NotFoundException('Route stop not found');
}

/** Optional trip route/driver, each pinned to the tenant and authorised school. */
export async function assertTripRefsInSchool(
  prisma: PrismaService,
  refs: { routeId?: string | null; driverId?: string | null },
  tenantId: string,
  organizationId: string,
): Promise<void> {
  if (refs.routeId) {
    await assertRouteInTenant(prisma, refs.routeId, tenantId, organizationId);
  }
  if (refs.driverId) {
    await assertDriverInTenant(prisma, refs.driverId, tenantId, organizationId);
  }
}

export async function assertDriverVehicleInSchool(
  prisma: PrismaService,
  ids: { driverId: string; vehicleId: string },
  tenantId: string,
  organizationId: string,
): Promise<void> {
  await assertDriverInTenant(prisma, ids.driverId, tenantId, organizationId);
  await assertVehicleInTenant(prisma, ids.vehicleId, tenantId, organizationId);
}
