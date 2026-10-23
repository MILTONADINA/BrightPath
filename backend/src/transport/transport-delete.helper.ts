import { ConflictException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { requireAppliedSchema } from '../common/pending-schema.helper';
import { TRANSPORT_SCHEMA } from './transport-core.helper';
import { deleteParentWithLockedGuard } from '../common/locked-parent-delete.helper';
import {
  assertVehicleHasNoHistory,
  assertRouteHasNoAssignments,
  assertStopHasNoAssignments,
  assertDriverHasNoHistory,
} from './transport-delete-guard.helper';

/**
 * Locked hard-delete paths for the transport module.
 *
 * transport-delete-guard.helper.ts decides WHETHER a row may be deleted (which
 * dependencies block it, and the exact 409 message). This file decides HOW the
 * delete runs: the guard and the deleteMany execute inside ONE transaction that
 * holds the parent row `SELECT ... FOR UPDATE`, because the two-statement shape
 *
 *   await assertRouteHasNoAssignments(prisma, id, tenantId);  // (1) count
 *   return prisma.transport_routes.deleteMany({ ... });        // (2) delete
 *
 * leaves a window. A child committed between (1) and (2) is not counted, and the
 * FK's ON DELETE CASCADE (fuel_logs.vehicle_id, transport_trips.vehicle_id,
 * transport_assignments.route_id) or SET NULL (transport_assignments.stop_id)
 * then erases it — or blanks its boarding point — while BOTH requests report
 * success and nothing is logged. PostgreSQL takes a key-share lock on the parent
 * when the child FK row is inserted, so taking FOR UPDATE here forces the
 * inserting transaction to either commit before the guard counts or wait until
 * after the delete. See common/locked-parent-delete.helper.ts.
 *
 * Living here also keeps transport-fleet.service.ts and
 * transport-routes.service.ts under the 200-line backend service cap (both were
 * already at 199/200); helpers are uncapped.
 */

// The guards are typed against PrismaService but only ever call `.count()` on
// delegates that Prisma.TransactionClient exposes too. Casting lets the SAME
// guard — with its exact ConflictException message and tenant-scoped WHERE —
// run inside the lock instead of a divergent copy drifting beside it.
const guardClient = (tx: Prisma.TransactionClient) =>
  tx as unknown as PrismaService;

/** Vehicle delete: fuel spend + trip history are ON DELETE CASCADE children. */
export function deleteVehicleLocked(
  prisma: PrismaService,
  id: string,
  tenantId: string,
  organizationId: string,
) {
  return deleteParentWithLockedGuard(
    prisma,
    'transport_vehicles',
    id,
    tenantId,
    () => new NotFoundException('Vehicle not found'),
    async (tx) => {
      await assertVehicleHasNoHistory(guardClient(tx), id, tenantId);
      return tx.transport_vehicles.deleteMany({
        where: { id, tenant_id: tenantId, organization_id: organizationId },
      });
    },
  );
}

/**
 * A published version is immutable history (append-only trigger) and its FK to
 * the route is ON DELETE NO ACTION, so the delete could only end in a
 * foreign-key violation. Refuse it up front with a typed 409 instead.
 */
async function assertRouteHasNoPublishedVersions(
  tx: Prisma.TransactionClient,
  routeId: string,
  tenantId: string,
): Promise<void> {
  const versions = await requireAppliedSchema(...TRANSPORT_SCHEMA, () =>
    tx.transport_route_versions.count({
      where: { route_id: routeId, tenant_id: tenantId },
    }),
  );
  if (versions > 0) {
    throw new ConflictException(
      `Cannot delete route: ${versions} published version(s) are immutable ` +
        'history that trips may reference.',
    );
  }
}

/** Route delete: transport_assignments.route_id is ON DELETE CASCADE. */
export function deleteRouteLocked(
  prisma: PrismaService,
  id: string,
  tenantId: string,
  organizationId: string,
) {
  return deleteParentWithLockedGuard(
    prisma,
    'transport_routes',
    id,
    tenantId,
    () => new NotFoundException('Route not found'),
    async (tx) => {
      await assertRouteHasNoAssignments(guardClient(tx), id, tenantId);
      await assertRouteHasNoPublishedVersions(tx, id, tenantId);
      return tx.transport_routes.deleteMany({
        where: { id, tenant_id: tenantId, organization_id: organizationId },
      });
    },
  );
}

/**
 * Route-stop delete: transport_assignments.stop_id is ON DELETE SET NULL, so the
 * assignment row survives with its boarding point silently blanked — which is
 * why the count must not be able to miss a rider assigned mid-delete.
 *
 * `route_stops.tenant_id` is nullable (schema.prisma:3992). The lock is keyed on
 * the same `id + tenant_id` pair the deleteMany already used, so a legacy
 * null-tenant stop — which that deleteMany could never have deleted anyway, it
 * returned `{ count: 0 }` — now 404s with the caller's own 'Route stop not
 * found' instead of reporting a successful no-op.
 */
export function deleteRouteStopLocked(
  prisma: PrismaService,
  id: string,
  tenantId: string,
  organizationId: string,
) {
  return deleteParentWithLockedGuard(
    prisma,
    'route_stops',
    id,
    tenantId,
    () => new NotFoundException('Route stop not found'),
    async (tx) => {
      await assertStopHasNoAssignments(guardClient(tx), id, tenantId);
      return tx.route_stops.deleteMany({
        where: {
          id,
          tenant_id: tenantId,
          transport_routes: { organization_id: organizationId },
        },
      });
    },
  );
}

/**
 * Locked hard-delete for a driver.
 *
 * deleteDriver used to be `findDriverById` then a bare `deleteMany` — no
 * dependency count at all, so it never refused and never reported what it
 * destroyed. Its two children fail differently and silently:
 * driver_vehicle_assignments.driver_id is ON DELETE CASCADE (erased) and
 * transport_trips.driver_id is ON DELETE SET NULL (the trip survives with no
 * driver, which is precisely the record an incident review needs).
 */
export function deleteDriverLocked(
  prisma: PrismaService,
  driverId: string,
  tenantId: string,
  organizationId: string,
): Promise<Prisma.BatchPayload> {
  return deleteParentWithLockedGuard(
    prisma,
    'transport_drivers',
    driverId,
    tenantId,
    () => new NotFoundException('Driver not found'),
    async (tx) => {
      await assertDriverHasNoHistory(tx, driverId, tenantId);
      return tx.transport_drivers.deleteMany({
        where: {
          id: driverId,
          tenant_id: tenantId,
          organization_id: organizationId,
        },
      });
    },
  );
}
