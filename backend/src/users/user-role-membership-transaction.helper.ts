import { ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

const SERIALIZABLE_ATTEMPTS = 3;

export function isRetryableSerializationError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const candidate = error as {
    code?: string;
    meta?: {
      code?: string;
      driverAdapterError?: { cause?: { originalCode?: string } };
    };
  };
  return (
    candidate.code === 'P2034' ||
    candidate.meta?.code === '40001' ||
    // A raw statement answers P2010 and carries the SQLSTATE in the adapter.
    candidate.meta?.driverAdapterError?.cause?.originalCode === '40001'
  );
}

/**
 * Serialize every grant, replacement, and deprovision mutation for one
 * tenant/user pair through the same database lock and transaction boundary.
 */
export async function withUserRoleMembershipTransaction<T>(
  prisma: PrismaService,
  tenantId: string,
  userId: string,
  mutate: (tx: Prisma.TransactionClient) => Promise<T>,
): Promise<T> {
  for (let attempt = 1; attempt <= SERIALIZABLE_ATTEMPTS; attempt += 1) {
    try {
      return await prisma.$transaction(
        async (tx) => {
          await tx.$executeRaw(Prisma.sql`
            SELECT pg_advisory_xact_lock(
              hashtext('brightpath-user-role-membership'),
              hashtext(${`${tenantId}:${userId}`})
            )
          `);
          return mutate(tx);
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
    } catch (error) {
      if (!isRetryableSerializationError(error)) throw error;
      if (attempt === SERIALIZABLE_ATTEMPTS) {
        throw new ConflictException(
          'User access changed concurrently; retry the request',
        );
      }
    }
  }
  throw new Error('Unreachable user-role transaction retry state');
}
