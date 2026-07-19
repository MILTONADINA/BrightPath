import { BadRequestException } from '@nestjs/common';
import { Prisma } from '@prisma/client';

/**
 * R77-05: the open (end_date null) driver↔vehicle assignment for a tenant, used
 * to short-circuit a double-clicked assignDriverToVehicle — otherwise the
 * close-then-recreate would churn the assignment history with a spurious
 * zero-duration row plus a new open one.
 */
export function findOpenDriverVehicle(
  tx: Prisma.TransactionClient,
  driverId: string,
  vehicleId: string,
  tenantId: string,
) {
  return tx.driver_vehicle_assignments.findFirst({
    where: {
      driver_id: driverId,
      vehicle_id: vehicleId,
      tenant_id: tenantId,
      end_date: null,
    },
  });
}

/**
 * Enforce transport_routes.capacity (Int? — a bounded seat count) on the
 * student-assignment path. Without this a route caps at `capacity` seats would
 * otherwise accept unlimited riders. Mirrors enrollment-capacity-guard /
 * boarding-allocations: recount the ACTIVE (is_active, non-ended) assignments
 * for the route and block when count >= capacity. A null capacity = unlimited.
 * MUST run inside the same Serializable transaction as the insert so two
 * concurrent last-seat submits cannot both read count < capacity (TOCTOU race).
 */
export async function assertRouteHasCapacity(
  tx: Prisma.TransactionClient,
  routeId: string,
  tenantId: string,
): Promise<void> {
  const route = await tx.transport_routes.findFirst({
    where: { id: routeId, tenant_id: tenantId },
    select: { capacity: true },
  });
  if (route?.capacity == null) return; // null capacity = unlimited
  const active = await tx.transport_assignments.count({
    where: { route_id: routeId, is_active: true, tenant_id: tenantId },
  });
  if (active >= route.capacity) {
    throw new BadRequestException('Transport route is at full capacity');
  }
}

/**
 * R81 concurrency-race fix: serialise the active-assignment existence check and
 * the create in one transaction so two concurrent submits cannot double-book a
 * student onto two routes. The proposed partial unique index
 * (uniq_transport_active_student) closes the residual cross-transaction race; a
 * lost race then surfaces as P2002, which the caller maps to the same 400.
 */
export async function createStudentAssignmentGuarded(
  tx: Prisma.TransactionClient,
  data: {
    studentId: string;
    routeId: string;
    stopId?: string;
    startDate: string;
    tenantId: string;
  },
) {
  // academic_year_id is a required NOT-NULL FK with no DB default and the portal
  // never sends it, so resolve the tenant's current year server-side inside the
  // same transaction. A missing value would otherwise be a Prisma 500 on create.
  const currentYear = await tx.academic_years.findFirst({
    where: { tenant_id: data.tenantId, is_current: true },
    select: { id: true },
  });
  if (!currentYear) {
    throw new BadRequestException('No active academic year configured');
  }

  const existing = await tx.transport_assignments.findFirst({
    where: {
      student_id: data.studentId,
      is_active: true,
      tenant_id: data.tenantId,
    },
  });
  if (existing) {
    throw new BadRequestException('Student is already assigned to a route');
  }

  await assertRouteHasCapacity(tx, data.routeId, data.tenantId);

  return tx.transport_assignments.create({
    data: {
      student_id: data.studentId,
      route_id: data.routeId,
      stop_id: data.stopId ?? (undefined as unknown as string),
      academic_year_id: currentYear.id,
      start_date: data.startDate,
      is_active: true,
      tenant_id: data.tenantId,
    },
  });
}
