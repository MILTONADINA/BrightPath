import { ConflictException } from '@nestjs/common';
import { Prisma, PrismaClient } from '@prisma/client';

const SERIALIZABLE_ATTEMPTS = 3;

/**
 * Capacity and lifecycle compare-and-set transactions intentionally use
 * Serializable isolation. PostgreSQL can abort a correct contender as P2034;
 * the global mapper leaves that as HTTP 500, so retry the rolled-back callback
 * and map persistent contention to a retryable 409.
 */
export async function runEnrollmentSerializableTransaction<T>(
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
          'Enrollment changed concurrently; retry the request',
        );
      }
    }
  }
}
