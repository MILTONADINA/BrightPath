import { ConflictException } from '@nestjs/common';
import { Prisma, PrismaClient } from '@prisma/client';

const SERIALIZABLE_ATTEMPTS = 3;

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
        throw new ConflictException(
          'Attendance register changed concurrently; retry the request',
        );
      }
    }
  }
}
