import { createHash } from 'node:crypto';
import { ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { requireAppliedSchema } from '../common/pending-schema.helper';
import {
  Db,
  TRANSPORT_SCHEMA,
  TransportContext,
} from './transport-core.helper';

export type VehicleWriteOperation = 'create' | 'update';

export const vehicleIntentReused = () =>
  new ConflictException('intent_id was already used for another request');

/** JSON with object keys sorted at every depth, so equal requests digest equally. */
function stableJson(value: unknown): string {
  return JSON.stringify(value, (_key, v: unknown) =>
    v && typeof v === 'object' && !Array.isArray(v) && !(v instanceof Date)
      ? Object.fromEntries(
          Object.entries(v as Record<string, unknown>).sort(([a], [b]) =>
            a < b ? -1 : a > b ? 1 : 0,
          ),
        )
      : v,
  );
}

/** What a vehicle write asks for: the operation, its fields and its evidence. */
export function vehicleWriteDigest(
  operation: VehicleWriteOperation,
  payload: unknown,
): string {
  return createHash('sha256')
    .update(stableJson([operation, payload]))
    .digest('hex');
}

/** The write a (tenant, intent) already recorded, if any. */
export function appliedVehicleWrite(db: Db, tenantId: string, intent: string) {
  return requireAppliedSchema(...TRANSPORT_SCHEMA, () =>
    db.transport_vehicle_write_intents.findUnique({
      where: {
        tenant_id_intent_id: { tenant_id: tenantId, intent_id: intent },
      },
    }),
  );
}

/**
 * Record the intent in the append-only table. A concurrent request with the
 * same intent waits on the unique key and then fails with P2002, which
 * `retryVehicleIntentRace` turns into a replay.
 */
export function recordVehicleWrite(
  db: Db,
  ctx: TransportContext,
  vehicle: { id: string; organization_id: string },
  intentId: string,
  operation: VehicleWriteOperation,
  digest: string,
) {
  return requireAppliedSchema(...TRANSPORT_SCHEMA, () =>
    db.transport_vehicle_write_intents.create({
      data: {
        tenant_id: ctx.tenantId,
        organization_id: vehicle.organization_id,
        vehicle_id: vehicle.id,
        intent_id: intentId,
        operation,
        request_digest: digest,
        recorded_by: ctx.userId,
      },
    }),
  );
}

/**
 * Run a vehicle write transaction; when a concurrent request with the same
 * intent committed first (unique violation), run it once more so the second
 * request finds the applied intent and replays it instead of failing raw.
 */
export async function retryVehicleIntentRace<T>(
  run: () => Promise<T>,
): Promise<T> {
  try {
    return await run();
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === 'P2002'
    ) {
      return run();
    }
    throw error;
  }
}
