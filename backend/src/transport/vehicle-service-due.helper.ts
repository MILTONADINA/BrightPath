import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { startOfTenantLocalDay } from '../common/tenant-timezone.util';
import type { TransportOrganizationWhere } from './transport-read-organization-scope.helper';

/**
 * Vehicle list filters + the DERIVED `service_due` flag.
 *
 * There is NO `service_due` column on transport_vehicles (schema.prisma model
 * transport_vehicles: `next_service_due DateTime? @db.Date` is the only service
 * field). The portal's fleet card guards its "Service due" warning on
 * `vehicle.service_due`, so with the flag absent the warning could never appear
 * — a bus past its service date looked healthy on the transport officer's
 * dashboard. Likewise `GET /transport/vehicles?serviceDue=true` used to be
 * silently dropped (findAllVehicles only read status/search) and returned the
 * WHOLE fleet, so "vehicles due service" listed every vehicle.
 *
 * `next_service_due` is `@db.Date` — a calendar day stored at UTC midnight. It
 * must be compared to the tenant-local start-of-day, not to `new Date()` (the
 * current instant), which would report a vehicle due TODAY as already overdue
 * and, for a UTC+ (African) tenant near midnight, disagree by a whole day. This
 * is the same boundary TransportOfficerStatsService uses for its `needsService`
 * counter, so the headline count and the fleet cards can't contradict.
 */
export interface VehicleListFilters {
  status?: string;
  search?: string;
  /** Only vehicles whose next service date has arrived (or passed). */
  serviceDue?: boolean;
  /** Restrict to these vehicle ids (a driver's assigned set); `[]` matches none. */
  ids?: string[];
  page?: number;
  limit?: number;
}

/**
 * The single column the derived flag is computed from. Optional on purpose: a
 * partially-selected row (no `next_service_due` in the projection) must degrade
 * to "not due" rather than throw on `undefined.getTime()`.
 */
export interface ServiceDueSource {
  next_service_due?: Date | null;
}

/** Tenant-local start-of-today, the cutoff a `@db.Date` due-date compares to. */
export function resolveServiceDueCutoff(
  prisma: PrismaService,
  tenantId: string,
): Promise<Date> {
  return startOfTenantLocalDay(prisma, tenantId);
}

/**
 * Build the tenant-scoped WHERE for a vehicle list read.
 *
 * Prisma runs as service_role and BYPASSES RLS, so the explicit `tenant_id` here
 * is the only tenant isolation on this path — it is set unconditionally and no
 * filter may replace it.
 */
export function buildVehicleWhere(
  tenantId: string,
  organizationWhere: TransportOrganizationWhere,
  cutoff: Date,
  filters?: VehicleListFilters,
): Prisma.transport_vehiclesWhereInput {
  const where: Prisma.transport_vehiclesWhereInput = {
    tenant_id: tenantId,
    ...organizationWhere,
  };

  if (filters?.status) where.status = filters.status;
  if (filters?.ids) where.id = { in: filters.ids };
  if (filters?.serviceDue) {
    // `not: null` matters: a NULL due date means "no service scheduled", which
    // is not the same as "due" and must not be listed as overdue.
    where.next_service_due = { not: null, lte: cutoff };
  }
  if (filters?.search) {
    where.OR = [
      {
        vehicle_registration: { contains: filters.search, mode: 'insensitive' },
      },
      { make: { contains: filters.search, mode: 'insensitive' } },
      { model: { contains: filters.search, mode: 'insensitive' } },
    ];
  }

  return where;
}

/**
 * Attach the derived `service_due` flag to one row.
 *
 * The generic preserves the caller's row type (every other column, plus the
 * included driver assignments) and only ADDS a field — typing the parameter as
 * the bare `ServiceDueSource` constraint would widen the row away and the
 * controller would return a vehicle with nothing but a due flag on it.
 */
export function withServiceDue<T extends ServiceDueSource>(
  row: T,
  cutoff: Date,
): T & { service_due: boolean } {
  const due = row.next_service_due;
  // A Date is always truthy, so this only screens out null/undefined — i.e. "no
  // service scheduled", which is not the same as "due".
  return {
    ...row,
    service_due: due ? due.getTime() <= cutoff.getTime() : false,
  };
}

/** Attach the derived flag to a list of rows. */
export function withServiceDueList<T extends ServiceDueSource>(
  rows: T[],
  cutoff: Date,
): Array<T & { service_due: boolean }> {
  return rows.map((row) => withServiceDue(row, cutoff));
}
