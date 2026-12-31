import { ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { withNaturalKeyLock } from '../common/natural-key-lock.helper';
import type { PrismaService } from '../prisma/prisma.service';

/** One DB boundary shared by fee writes and tenant-currency transitions. */
export function withFeeCatalogLock<T>(
  prisma: PrismaService,
  tenantId: string,
  work: (tx: Prisma.TransactionClient) => Promise<T>,
): Promise<T> {
  return withNaturalKeyLock(prisma, 'fee-structure-catalog', [tenantId], work);
}

/**
 * features/feature-19 FR-019.e: a write that records what a fee replaces runs
 * Serializable, as publication does, so of two acts that each see the other's
 * precondition as open (two recordings, or a recording and a publication) the
 * database aborts one.
 */
export async function withFeeCatalogRecording<T>(
  prisma: PrismaService,
  tenantId: string,
  records: boolean,
  work: (tx: Prisma.TransactionClient) => Promise<T>,
): Promise<T> {
  try {
    return await withNaturalKeyLock(
      prisma,
      'fee-structure-catalog',
      [tenantId],
      work,
      records
        ? { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }
        : undefined,
    );
  } catch (error) {
    if ((error as { code?: unknown }).code !== 'P2034') throw error;
    throw new ConflictException(
      'These fees were changed at the same moment: try again',
    );
  }
}
