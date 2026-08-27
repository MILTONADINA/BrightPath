import type { Prisma } from '@prisma/client';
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
