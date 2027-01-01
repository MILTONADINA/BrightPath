import { HttpException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { DEFAULT_PAGE_SIZE, toPage } from './dto/locale-policy-common.dto';
import { mapUniqueRace } from './locale-policy-intent.helper';
import {
  LifecycleRefusalException,
  type LifecycleCode,
} from './locale-policy-lifecycle.refusal';

/** Keyset arguments of a lifecycle list: id order, one row past the page. */
export function keysetArgs(
  where: Record<string, unknown>,
  query: { limit?: number; after?: string },
) {
  return {
    where: { ...where, ...(query.after ? { id: { gt: query.after } } : {}) },
    orderBy: { id: 'asc' as const },
    take: Math.min(query.limit ?? DEFAULT_PAGE_SIZE, 100) + 1,
  };
}

export function recordPage<R extends { id: string }, V extends { id: string }>(
  rows: R[],
  limit: number | undefined,
  view: (row: R) => V,
) {
  return {
    pagination: 'LIVE_KEYSET' as const,
    ...toPage(rows.map(view), Math.min(limit ?? DEFAULT_PAGE_SIZE, 100)),
  };
}

/** A concurrent writer of the same record loses with the given refusal. */
export async function mapLifecycleRace<T>(
  work: () => Promise<T>,
  conflict: LifecycleCode,
): Promise<T> {
  try {
    return await mapUniqueRace(work, null);
  } catch (error) {
    // The work is one transaction: a refusal thrown from it wrote nothing, so
    // the idempotency key is released.
    if (error instanceof HttpException)
      Object.assign(error, { provenNoEffect: true });
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === 'P2002'
    )
      throw new LifecycleRefusalException(conflict);
    throw error;
  }
}
