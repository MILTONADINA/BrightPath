import { ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

const SERIALIZABLE_ATTEMPTS = 3;

/**
 * Student creation / class assignment both recount section capacity before
 * inserting. Keep that read + write Serializable so concurrent last-seat
 * requests cannot both observe spare capacity and overfill the roster. A
 * correct contender can be aborted as P2034; retry the rolled-back callback,
 * then expose persistent contention as a retryable 409 instead of HTTP 500.
 */
export async function runStudentSerializableTransaction<T>(
  prisma: PrismaService,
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
          'Student enrollment changed concurrently; retry the request',
        );
      }
    }
  }
}
