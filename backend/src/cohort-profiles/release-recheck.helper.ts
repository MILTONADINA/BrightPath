import type { Prisma } from '@prisma/client';

/**
 * The route's own authority question, asked again inside the writing
 * transaction after its lock, so a grant or second factor that ended while the
 * write waited admits nothing (the transaction rolls back).
 */
export type LiveAgain = (tx?: Prisma.TransactionClient) => Promise<void>;
