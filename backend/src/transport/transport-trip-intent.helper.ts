import { createHash } from 'node:crypto';
import { Prisma } from '@prisma/client';
import { requireAppliedSchema } from '../common/pending-schema.helper';
import {
  TRANSPORT_SCHEMA,
  TRANSPORT_TRIPS_UNAPPLIED_OMIT,
  foreignIntent,
  intentConflict,
} from './transport.helper';

type Db = Prisma.TransactionClient;

/** What a create request asks for; exactly the fields it writes. */
export type TripCreatePayload = Pick<
  Prisma.transport_tripsUncheckedCreateInput,
  | 'vehicle_id'
  | 'route_id'
  | 'driver_id'
  | 'trip_date'
  | 'departure_time'
  | 'arrival_time'
  | 'purpose'
  | 'status'
  | 'passengers'
  | 'notes'
>;

/**
 * Trips are editable, so a replay is judged against the request that first
 * carried the intent, not against the (possibly since edited) row. The digest
 * covers every field the create writes, in a fixed order.
 */
export function tripCreateDigest(payload: TripCreatePayload): string {
  const tripDate = new Date(payload.trip_date).toISOString();
  return createHash('sha256')
    .update(
      JSON.stringify([
        payload.vehicle_id,
        payload.route_id ?? null,
        payload.driver_id ?? null,
        tripDate,
        payload.departure_time ?? null,
        payload.arrival_time ?? null,
        payload.purpose ?? null,
        payload.status ?? null,
        payload.passengers ?? null,
        payload.notes ?? null,
      ]),
    )
    .digest('hex');
}

/**
 * The trip already committed for this intent, or null. The same intent with a
 * different payload is a 409 TRANSPORT.INTENT.CONFLICT, never a second trip and
 * never a silent return of the first.
 */
export async function findCommittedTrip(
  db: Db,
  tenantId: string,
  organizationId: string,
  intentId: string,
  digest: string,
) {
  const prior = await requireAppliedSchema(...TRANSPORT_SCHEMA, () =>
    db.transport_trips.findFirst({
      where: {
        tenant_id: tenantId,
        organization_id: organizationId,
        intent_id: intentId,
      },
      select: { id: true, intent_digest: true },
    }),
  );
  if (!prior) {
    // An intent held by another school answers 404, never a 409 that would
    // confirm it exists.
    const elsewhere = await requireAppliedSchema(...TRANSPORT_SCHEMA, () =>
      db.transport_trips.findFirst({
        where: { tenant_id: tenantId, intent_id: intentId },
        select: { id: true },
      }),
    );
    if (elsewhere) throw foreignIntent();
    return null;
  }
  if (prior.intent_digest !== digest) throw intentConflict();
  return db.transport_trips.findFirstOrThrow({
    where: {
      id: prior.id,
      tenant_id: tenantId,
      organization_id: organizationId,
    },
    omit: TRANSPORT_TRIPS_UNAPPLIED_OMIT,
  });
}
