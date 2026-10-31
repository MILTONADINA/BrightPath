import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, PrismaClient } from '@prisma/client';
import { pgSqlState } from '../common/pg-error.util';

const SERIALIZABLE_ATTEMPTS = 3;
/** Contended seat allocation measured on real PostgreSQL: 6 attempts fill a trip. */
export const CONTENDED_SERIALIZABLE_ATTEMPTS = 6;

/**
 * A PostgreSQL serialisation abort (SQLSTATE 40001) in either shape Prisma 7 +
 * adapter-pg reports it: a PrismaClientKnownRequestError P2034 when a statement
 * is aborted, or - when the conflict is detected at COMMIT, as it routinely is
 * under last-seat contention - the raw DriverAdapterError whose cause is a
 * TransactionWriteConflict. Observed against a real server: about a third of
 * 21 racers for one seat received the raw shape, which no retry recognised and
 * the global filter turned into an HTTP 500.
 */
export function isSerializationConflict(error: unknown): boolean {
  if (pgSqlState(error) === '40001') return true;
  if (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === 'P2034'
  ) {
    return true;
  }
  if (isWriteConflictAdapterError(error)) return true;
  // A $queryRaw/$executeRaw abort is P2010 and, with adapter-pg, carries the
  // driver error in meta (measured on PostgreSQL: meta.code is absent).
  const meta = (error as { meta?: { driverAdapterError?: unknown } } | null)
    ?.meta;
  return isWriteConflictAdapterError(meta?.driverAdapterError);
}

function isWriteConflictAdapterError(error: unknown): boolean {
  const candidate = error as {
    name?: unknown;
    message?: unknown;
    cause?: { kind?: unknown } | null;
  } | null;
  return (
    candidate?.name === 'DriverAdapterError' &&
    (candidate.cause?.kind === 'TransactionWriteConflict' ||
      candidate.message === 'TransactionWriteConflict')
  );
}

/**
 * Prisma surfaces a PostgreSQL serialisation abort as P2034 (or the raw
 * commit-time shape above). Retrying is required here: without it, two
 * students contending for the last route seat produce an HTTP 500 for the
 * loser instead of a clean "full capacity" 400.
 * The failed transaction was rolled back, so replaying the callback is safe.
 */
export async function runSerializableTransportTransaction<T>(
  prisma: Pick<PrismaClient, '$transaction'>,
  operation: (tx: Prisma.TransactionClient) => Promise<T>,
  maxAttempts: number = SERIALIZABLE_ATTEMPTS,
): Promise<T> {
  let attempts = 0;
  for (;;) {
    try {
      return await prisma.$transaction(operation, {
        isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
      });
    } catch (error) {
      attempts += 1;
      if (!isSerializationConflict(error)) throw error;
      if (attempts >= maxAttempts) {
        // P2034 is not mapped by the global Prisma error mapper. Leaking the
        // final abort would turn ordinary seat/driver contention into HTTP 500;
        // after bounded retries, tell the client the write conflicted (409).
        throw new ConflictException(
          'Transport assignment changed concurrently; retry the request',
        );
      }
    }
  }
}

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

export async function assignDriverVehicleGuarded(
  tx: Prisma.TransactionClient,
  data: {
    driverId: string;
    vehicleId: string;
    tenantId: string;
    organizationId: string;
  },
  today: string,
) {
  // R77-05 idempotency: skip if this driver+vehicle is already open.
  const open = await findOpenDriverVehicle(
    tx,
    data.driverId,
    data.vehicleId,
    data.tenantId,
  );
  if (open) return open;
  await tx.driver_vehicle_assignments.updateMany({
    where: {
      driver_id: data.driverId,
      tenant_id: data.tenantId,
      end_date: null,
      transport_drivers: { organization_id: data.organizationId },
      transport_vehicles: { organization_id: data.organizationId },
    },
    data: { end_date: today },
  });

  return tx.driver_vehicle_assignments.create({
    data: {
      driver_id: data.driverId,
      vehicle_id: data.vehicleId,
      assignment_date: today,
      tenant_id: data.tenantId,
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
  // The student is locked in the ROUTE'S school: a same-tenant student of
  // another school is never the learner this write was authorised for.
  const route = await tx.transport_routes.findFirst({
    where: { id: data.routeId, tenant_id: data.tenantId },
    select: { organization_id: true },
  });
  if (!route) throw new NotFoundException('Route not found');

  // Repeat the live-student check inside the serializable transaction. If a
  // withdrawal commits after the service's preflight guard, its deactivation
  // sweep has already run; creating afterward would leave a hidden active row
  // that still consumes a route seat and inflates transport stats.
  const [liveStudent] = await tx.$queryRaw<Array<{ id: string }>>(Prisma.sql`
    SELECT id FROM public.students
    WHERE id = ${data.studentId}::uuid
      AND tenant_id = ${data.tenantId}::uuid
      AND organization_id = ${route.organization_id}::uuid
      AND deleted_at IS NULL
      AND current_status NOT IN ('withdrawn', 'graduated', 'transferred')
    FOR UPDATE
  `);
  if (!liveStudent) throw new NotFoundException('Student not found');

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
      stop_id: data.stopId,
      academic_year_id: currentYear.id,
      start_date: data.startDate,
      is_active: true,
      tenant_id: data.tenantId,
    },
  });
}
