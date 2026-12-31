import { Prisma } from '@prisma/client';

/** PostgreSQL serialization failure and deadlock. */
const CONFLICT_CODES = new Set(['40001', '40P01']);

/**
 * A contender PostgreSQL aborted. A model query reports it as P2034; a raw
 * statement (advisory lock, row lock) as P2010 carrying the database code.
 */
export function isSerializationConflict(error: unknown): boolean {
  if (!(error instanceof Prisma.PrismaClientKnownRequestError)) return false;
  if (error.code === 'P2034') return true;
  if (error.code !== 'P2010') return false;
  const meta = error.meta as
    { driverAdapterError?: { cause?: { originalCode?: string } } } | undefined;
  const code = meta?.driverAdapterError?.cause?.originalCode;
  return code !== undefined && CONFLICT_CODES.has(code);
}
