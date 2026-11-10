import { Prisma, PrismaClient } from '@prisma/client';
import { ProvenNoEffectConflict } from '../common/errors/proven-no-effect-conflict.exception';

const SERIALIZABLE_ATTEMPTS = 3;
export const ATTENDANCE_REGISTER_NOT_SAVED_RETRYABLE =
  'ATTENDANCE.REGISTER.NOT_SAVED_RETRYABLE';

/**
 * Runs an attendance write unit under Serializable isolation and replays the
 * rolled-back callback on PostgreSQL serialization aborts (P2034). The callback
 * must be replay-safe: it may only read and write through the transaction
 * client it is given. Persistent contention maps to a retryable 409 instead of
 * a 500, and any other error is rethrown without a replay.
 */
export async function runAttendanceSerializableTransaction<T>(
  prisma: Pick<PrismaClient, '$transaction'>,
  operation: (tx: Prisma.TransactionClient) => Promise<T>,
): Promise<T> {
  let attempts = 0;
  for (;;) {
    try {
      return await prisma.$transaction(operation, {
        isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
      });
    } catch (error) {
      attempts += 1;
      const retryable =
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2034';
      if (!retryable) throw error;
      if (attempts >= SERIALIZABLE_ATTEMPTS) {
        // Every attempt aborted with P2034 and rolled back before any write
        // became durable, so no effect committed: the idempotency key may be
        // released and the same unchanged draft may safely retry.
        throw new ProvenNoEffectConflict(
          ATTENDANCE_REGISTER_NOT_SAVED_RETRYABLE,
          'Attendance register changed concurrently; retry the request',
        );
      }
    }
  }
}
