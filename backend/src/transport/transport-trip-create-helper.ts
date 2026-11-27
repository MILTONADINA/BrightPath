import { BadRequestException, ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { requireAppliedSchema } from '../common/pending-schema.helper';
import {
  TRANSPORT_SCHEMA,
  TRANSPORT_TRIPS_UNAPPLIED_OMIT,
  isUniqueViolation,
  latestPublishedVersion,
  orConflict,
} from './transport.helper';
import { findCommittedTrip } from './transport-trip-intent.helper';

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

export interface TripIntent {
  id: string;
  digest: string;
}

export async function createTripWithLockedVehicle(
  prisma: PrismaService,
  tenantId: string,
  organizationId: string,
  vehicleId: string,
  data: Prisma.transport_tripsUncheckedCreateInput,
  intent: TripIntent,
) {
  // Durable idempotency: the same intent returns the committed trip, even when
  // the vehicle has since stopped being schedulable.
  return requireAppliedSchema(...TRANSPORT_SCHEMA, async () => {
    const committed = await findCommittedTrip(
      prisma,
      tenantId,
      organizationId,
      intent.id,
      intent.digest,
    );
    if (committed) return committed;
    try {
      return await prisma.$transaction((tx) =>
        createLockedTrip(tx, tenantId, organizationId, vehicleId, data, intent),
      );
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
      // Another request with this intent won the race: it is the committed trip.
      return orConflict(
        await findCommittedTrip(
          prisma,
          tenantId,
          organizationId,
          intent.id,
          intent.digest,
        ),
      );
    }
  });
}

async function createLockedTrip(
  tx: Prisma.TransactionClient,
  tenantId: string,
  organizationId: string,
  vehicleId: string,
  data: Prisma.transport_tripsUncheckedCreateInput,
  intent: TripIntent,
) {
  const vehicles = await tx.$queryRaw<
    Array<{ id: string; status: string | null; organization_id: string }>
  >(
    Prisma.sql`
      SELECT id, status, organization_id
      FROM public.transport_vehicles
      WHERE id = ${vehicleId}::uuid
        AND tenant_id = ${tenantId}::uuid
        AND organization_id = ${organizationId}::uuid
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
  // it is not written here. A trip on a PUBLISHED route also keeps the route
  // version it was scheduled on (FR-012).
  const version = data.route_id
    ? await latestPublishedVersion(tx, tenantId, data.route_id)
    : null;
  // The database trigger rejects a trip whose route version belongs to another
  // school than its vehicle (SQLSTATE 23514, an opaque 500); say so up front.
  if (version && version.organization_id !== vehicle.organization_id) {
    throw new BadRequestException(
      'Route belongs to a different school than the vehicle',
    );
  }
  return requireAppliedSchema(...TRANSPORT_SCHEMA, () =>
    tx.transport_trips.create({
      data: {
        ...data,
        intent_id: intent.id,
        intent_digest: intent.digest,
        ...(version && { route_version_id: version.id }),
      },
      omit: TRANSPORT_TRIPS_UNAPPLIED_OMIT,
    }),
  );
}
