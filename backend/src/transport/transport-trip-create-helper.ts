import { BadRequestException, ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { requireAppliedSchema } from '../common/pending-schema.helper';
import {
  TRANSPORT_SCHEMA,
  TRANSPORT_TRIPS_UNAPPLIED_OMIT,
  latestPublishedVersion,
} from './transport.helper';

const SCHEDULABLE_VEHICLE_STATUSES = new Set(['active', 'available']);

/**
 * R77: a bare `status` write would resurrect a completed/cancelled trip into
 * live rosters, so a STATUS change off a terminal trip is refused (edits to
 * other fields stay allowed).
 */
export function assertTripStatusChangeAllowed(
  current: string,
  next?: string,
): void {
  if (
    next !== undefined &&
    next !== current &&
    (current === 'completed' || current === 'cancelled')
  ) {
    throw new BadRequestException(
      `Trip is ${current} and its status cannot be changed`,
    );
  }
}

export async function createTripWithLockedVehicle(
  prisma: PrismaService,
  tenantId: string,
  vehicleId: string,
  data: Prisma.transport_tripsUncheckedCreateInput,
) {
  return prisma.$transaction(async (tx) => {
    const vehicles = await tx.$queryRaw<
      Array<{ id: string; status: string | null }>
    >(
      Prisma.sql`
        SELECT id, status
        FROM public.transport_vehicles
        WHERE id = ${vehicleId}::uuid
          AND tenant_id = ${tenantId}::uuid
        FOR UPDATE
      `,
    );
    const vehicle = vehicles[0];
    if (!vehicle) {
      throw new BadRequestException('Vehicle not found in tenant');
    }
    if (!SCHEDULABLE_VEHICLE_STATUSES.has(vehicle.status ?? '')) {
      throw new ConflictException(
        `Vehicle status ${vehicle.status ?? 'unknown'} is not schedulable`,
      );
    }
    // The trip's school is derived from its vehicle by a database trigger, so
    // no new column is written here. A trip on a PUBLISHED route also keeps the
    // route version it was scheduled on (FR-012) - the only write that needs
    // the migration, so it alone runs behind the schema guard; every other
    // trip is created on the applied schema.
    const version = data.route_id
      ? await latestPublishedVersion(tx, tenantId, data.route_id)
      : null;
    if (!version) {
      return tx.transport_trips.create({
        data,
        omit: TRANSPORT_TRIPS_UNAPPLIED_OMIT,
      });
    }
    return requireAppliedSchema(...TRANSPORT_SCHEMA, () =>
      tx.transport_trips.create({
        data: { ...data, route_version_id: version.id },
        omit: TRANSPORT_TRIPS_UNAPPLIED_OMIT,
      }),
    );
  });
}
