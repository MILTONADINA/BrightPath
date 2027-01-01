import type { Prisma } from '@prisma/client';

/**
 * What a publication adds to a version writer: the act's own content for the
 * intent digest, and the checks that run inside the writing transaction.
 */
export interface PublicationApproval {
  content: Record<string, string>;
  inTransaction: (
    tx: Prisma.TransactionClient,
  ) => Promise<{ drafted_by: string; draft_id: string }>;
}
