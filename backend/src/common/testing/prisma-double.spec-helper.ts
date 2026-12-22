/**
 * Test support: typed adapters for in-memory client doubles. A unit under
 * test declares its full client parameter (PrismaService or
 * Prisma.TransactionClient), while a double only declares the delegates the
 * unit touches. These adapters hand the literal the parameter type the
 * production signature declares, so the one unavoidable cast lives in a
 * named place instead of repeating at every call site.
 */
import type { Prisma } from '@prisma/client';

/** Type an in-memory double as the full transaction client. */
export function asTx(tx: object): Prisma.TransactionClient {
  return tx as Prisma.TransactionClient;
}

/**
 * Hand any other partial double the type the receiving signature declares.
 * The type is inferred from the call site, so specs carry no cast of their own.
 */
export function asDouble<T>(partial: object): T {
  return partial as never;
}

/** The PrismaService adapter already exists for in-memory doubles: one definition only. */
export { asPrisma } from './in-memory-where';
