import { ConflictException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { requireAppliedSchema } from '../common/pending-schema.helper';
import { TRANSPORT_SCHEMA } from './transport-core.helper';

/** Delegate surface the driver guard needs — satisfied by PrismaService or a tx. */
type TransportGuardClient = Pick<
  PrismaService,
  'transport_trips' | 'driver_vehicle_assignments'
>;

/**
 * Shared cascade/SET-NULL guards for the transport module's hard deletes.
 *
 * Three delete paths reach rows that other tables point at, and Postgres
 * resolves each of them SILENTLY — the caller sees a 200 while history is
 * destroyed. The referential actions (verified against the live DDL, not just
 * schema.prisma, because two of these tables were re-created after baseline):
 *
 *   supabase/migrations/20260714091000_create_transport_trips_fuel_logs.sql:72
 *     fuel_logs.vehicle_id  uuid NOT NULL REFERENCES public.transport_vehicles(id) ON DELETE CASCADE
 *   supabase/migrations/20260714091000_create_transport_trips_fuel_logs.sql:36
 *     transport_trips.vehicle_id uuid NOT NULL REFERENCES public.transport_vehicles(id) ON DELETE CASCADE
 *   backend/prisma/schema.prisma:5260 (model transport_assignments)
 *     route_stops route_stops? @relation(fields: [stop_id], references: [id], onDelete: SetNull, onUpdate: NoAction)
 *   backend/prisma/schema.prisma:5259 (model transport_assignments)
 *     transport_routes transport_routes @relation(fields: [route_id], references: [id], onDelete: Cascade, onUpdate: NoAction)
 *
 * Deleting a VEHICLE therefore cascade-deletes every fuel log (money actually
 * spent, with its litres, cost and receipt number) and every trip record (an
 * operational and safety record of who was carried where, and when). Deleting a
 * ROUTE STOP does not delete the student assignments — it is worse than that: it
 * SET NULLs `stop_id` on every one of them, so the assignment row survives while
 * silently losing the boarding point. Nothing in the API can reconstruct which
 * stop a child was picked up at once that column is null, and no warning is
 * raised.
 *
 * This codebase retains financial and academic history BY DESIGN — see
 * students/student-soft-delete.helper.ts, whose soft delete cuts only ACTIVE
 * memberships and deliberately keeps money/grade records. These guards follow
 * that shape: cut active state, never destroy history.
 *
 * Counts (not booleans) are reported in the 409 message so the portal can tell
 * the operator exactly what is in the way and how many people it affects. The
 * counts are carried in the message string because HttpExceptionFilter only
 * projects `message` (and validation `errors`) out of a plain HttpException
 * payload — see common/filters/http-exception.filter.ts:52-69, where any other
 * key on the response object is dropped.
 *
 * Lives in its own helper so the two 200-line-capped services
 * (transport-fleet.service.ts, transport-routes.service.ts) stay under the
 * backend god-file limit and share ONE guard implementation instead of
 * diverging.
 */

/**
 * Vehicle hard-delete guard: refuse while fuel spend, trip history or safety
 * evidence exists.
 *
 * `transport_vehicles` has NO deleted_at column (schema.prisma:5457-5487) so a
 * soft delete is not available. It does carry `status VARCHAR(50) DEFAULT
 * 'active'` (schema.prisma:5471) with NO CHECK constraint on the live table
 * (20260117000000_baseline.sql CREATE TABLE transport_vehicles — status is a
 * bare VARCHAR), and `status` is an accepted field on UpdateVehicleDto
 * (dto/transport.dto.ts:156-160). Retiring a vehicle is therefore
 * `PATCH /transport/vehicles/:id { "status": "retired" }` — a supported
 * configuration the 409 can safely point at, not a workaround.
 *
 * Deliberately NOT blocked on driver_vehicle_assignments (schema.prisma:1983,
 * `transport_vehicles ... onDelete: Cascade`). That row is a membership — who is
 * currently driving what — and the established pattern (student-soft-delete
 * .helper.ts) cuts active memberships and keeps history. Blocking on it would
 * also make any vehicle that ever had a driver undeletable, because
 * endDriverAssignment only sets end_date; there is no way to remove the row.
 * Money and trip history have no such release valve, which is exactly why they
 * are the blocking dependencies.
 */
export async function assertVehicleHasNoHistory(
  prisma: PrismaService,
  vehicleId: string,
  tenantId: string,
): Promise<void> {
  const [fuelLogs, trips, evidence, writeIntents] = await Promise.all([
    // Both children carry a NOT NULL tenant_id that is always the vehicle's own
    // tenant (transport-fuel.service.ts:68-72 and transport-trips.service.ts
    // assertVehicleInTenant reject a cross-tenant vehicle_id at write time), so
    // the tenant filter narrows nothing away while keeping the mandatory
    // tenant scope on every backend query — Prisma runs as service_role and
    // bypasses RLS.
    prisma.fuel_logs.count({
      where: { vehicle_id: vehicleId, tenant_id: tenantId },
    }),
    prisma.transport_trips.count({
      where: { vehicle_id: vehicleId, tenant_id: tenantId },
    }),
    // Safety evidence (insurance, inspection, ...). Its FK is NO ACTION
    // (20261023000100_transport_evidence_history_and_guards.sql), so an
    // uncounted row would surface as a raw FK error instead of this typed 409.
    // The table exists only after the transport migration: 503, not 500.
    requireAppliedSchema(...TRANSPORT_SCHEMA, () =>
      prisma.transport_vehicle_evidence.count({
        where: { vehicle_id: vehicleId, tenant_id: tenantId },
      }),
    ),
    // Append-only write-intent ledger: one row per vehicle create/update
    // (transport-vehicle-records.helper.ts recordVehicleWrite), FK ON DELETE
    // NO ACTION and immutable by trigger, so every API-touched vehicle has
    // rows here.
    requireAppliedSchema(...TRANSPORT_SCHEMA, () =>
      prisma.transport_vehicle_write_intents.count({
        where: { vehicle_id: vehicleId, tenant_id: tenantId },
      }),
    ),
  ]);

  if (fuelLogs + trips + evidence + writeIntents > 0) {
    throw new ConflictException(
      `Cannot delete vehicle: ${fuelLogs} fuel log(s) and ${trips} trip ` +
        `record(s) and ${evidence} safety evidence record(s) and ` +
        `${writeIntents} vehicle write record(s) reference it. ` +
        `Deleting the vehicle would destroy recorded fuel spend and the ` +
        `trip/safety history (trips and fuel logs cascade; evidence blocks). Retire ` +
        `the vehicle instead by setting its status (e.g. "retired"); its ` +
        `history stays intact.`,
    );
  }
}

/**
 * Route hard-delete guard (R28-02, moved here verbatim from
 * transport-routes.service.ts so the route and stop paths share one
 * implementation). transport_assignments.route_id is onDelete: Cascade
 * (schema.prisma:5259), so deleting a route destroys the assignment rows
 * outright.
 */
export async function assertRouteHasNoAssignments(
  prisma: PrismaService,
  routeId: string,
  tenantId: string,
): Promise<void> {
  const [assignments, legacyRiders] = await Promise.all([
    prisma.transport_assignments.count({
      where: { route_id: routeId, tenant_id: tenantId },
    }),
    // student_transport is a SECOND rider table:
    //   student_transport_route_id_fkey … ON DELETE CASCADE
    //   (0_baseline/migration.sql:13764; applied-ddl.sql only adds RLS to it,
    //   never a DROP TABLE)
    // with NO model in schema.prisma, so the typed client cannot see it and the
    // count above could never include it. Its columns are student-level state
    // that outlives a route — student_id, pickup_stop_id, dropoff_stop_id,
    // uses_morning, uses_afternoon, start_date, end_date, is_active — and there
    // is no deleted_at, so the route delete returned 200 and erased it.
    // Raw, tenant-scoped count until the model is introspected (same pattern as
    // library-delete-guard.ts's book_loans count).
    countLegacyStudentTransport(prisma, routeId, tenantId),
  ]);
  const total = assignments + legacyRiders;
  if (total > 0) {
    throw new ConflictException(
      `Cannot delete route: ${assignments} student transport assignment(s) and ` +
        `${legacyRiders} legacy student_transport record(s) reference it. ` +
        'Reassign or remove those first.',
    );
  }
}

/**
 * route_stops and transport_stops are deliberately NOT counted here: like
 * dormitory_rooms in boarding-rooms.service.ts, they are the route's own
 * definition — pure lifecycle children that exist only to describe it — and
 * blocking on them would make every route undeletable.
 */
async function countLegacyStudentTransport(
  prisma: PrismaService,
  routeId: string,
  tenantId: string,
): Promise<number> {
  const rows = await prisma.$queryRaw<Array<{ n: bigint }>>`
    SELECT COUNT(*)::bigint AS n
    FROM public.student_transport
    WHERE route_id = ${routeId}::uuid AND tenant_id = ${tenantId}::uuid
  `;
  return Number(rows[0]?.n ?? 0);
}

/**
 * Route-stop hard-delete guard: refuse while any student assignment still
 * points at the stop.
 *
 * `route_stops` has NO deleted_at and NO is_active column
 * (schema.prisma:3894-3914), so retiring a stop is not available either —
 * refusing with counts is the only non-destructive option.
 *
 * Blocks on ENDED assignments too, deliberately and consistently with the route
 * guard above, which has always blocked on the unfiltered count. An ended
 * assignment is precisely the historical record ("this child boarded at Ngong
 * Road Stage in Term 1") that the SET NULL would erase, and it is the case an
 * operator is least likely to notice. Active and past counts are reported
 * separately so the portal can distinguish the actionable half (move those
 * riders to another stop) from the archival half.
 */
export async function assertStopHasNoAssignments(
  prisma: PrismaService,
  stopId: string,
  tenantId: string,
): Promise<void> {
  const [total, active] = await Promise.all([
    prisma.transport_assignments.count({
      where: { stop_id: stopId, tenant_id: tenantId },
    }),
    prisma.transport_assignments.count({
      where: { stop_id: stopId, tenant_id: tenantId, is_active: true },
    }),
  ]);

  if (total > 0) {
    throw new ConflictException(
      `Cannot delete stop: ${total} student transport assignment(s) use it as ` +
        `their boarding point (${active} still active, ${total - active} ` +
        `historical). Deleting the stop silently clears stop_id on every one ` +
        `of them and the boarding point cannot be reconstructed. Move the ` +
        `${active} active rider(s) to another stop first. The historical ` +
        `assignments are retained on purpose, so a stop that has ever been ` +
        `used cannot be deleted — there is no retire flag on route_stops yet.`,
    );
  }
}

/**
 * Refuse to hard-delete a driver whose work is still referenced.
 *
 * deleteDriver had NO guard of any kind, and the two children fail in
 * different ways, so both are counted:
 *
 *   transport_trips.driver_id            ON DELETE SET NULL
 *   driver_vehicle_assignments.driver_id ON DELETE CASCADE
 *
 * The trip rows survive with driver_id silently nulled — the completed journey
 * is still there but nobody can say who drove it, which is exactly the record
 * an incident investigation needs. The vehicle assignments are erased outright.
 * Neither raises an error, so the delete reported success either way.
 *
 * Counted tenant-scoped: both children carry the driver's own tenant_id, and
 * Prisma runs as service_role and bypasses RLS, so the scope must be explicit.
 */
export async function assertDriverHasNoHistory(
  prisma: TransportGuardClient,
  driverId: string,
  tenantId: string,
): Promise<void> {
  const [trips, assignments] = await Promise.all([
    prisma.transport_trips.count({
      where: { driver_id: driverId, tenant_id: tenantId },
    }),
    prisma.driver_vehicle_assignments.count({
      where: { driver_id: driverId, tenant_id: tenantId },
    }),
  ]);

  if (trips > 0 || assignments > 0) {
    throw new ConflictException(
      `Cannot delete driver: ${trips} trip record(s) and ${assignments} ` +
        `vehicle assignment(s) reference them. Deleting the driver clears ` +
        `driver_id on every trip (the journey survives with no driver) and ` +
        `erases the vehicle assignments outright. Mark the driver inactive ` +
        `instead so the history stays attributable.`,
    );
  }
}
