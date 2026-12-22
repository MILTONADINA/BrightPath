/**
 * Which profile cell version a reader may use (FR-010): the latest publication
 * in force at the read time. With no publication in force the earlier reading
 * stands, and a version that is not yet in force is never read.
 */
import { isMissingSchemaError } from '../common/pending-schema.helper';
import type { PrismaService } from '../prisma/prisma.service';

/** Scheduled publications of one key that are still in the future. */
const PENDING_VERSION_LIMIT = 100;

/** An unapplied lifecycle table holds no publication. */
export async function whenApplied<T>(
  read: () => Promise<T>,
  none: T,
): Promise<T> {
  try {
    return await read();
  } catch (error) {
    if (!isMissingSchemaError(error)) throw error;
    return none;
  }
}

/** True when this exact version was published for a later time. */
export async function isVersionPending(
  prisma: PrismaService,
  profileKey: string,
  version: number,
  now: Date,
): Promise<boolean> {
  const pending = await whenApplied(
    () =>
      prisma.profile_cell_publications.findFirst({
        where: {
          profile_key: profileKey,
          profile_version: version,
          effective_from: { gt: now },
        },
        select: { id: true },
      }),
    null,
  );
  return !!pending;
}

/** The version the claims check reads, or null when the key has no cells. */
export async function cellVersionInForce(
  prisma: PrismaService,
  profileKey: string,
  now: Date,
): Promise<number | null> {
  const published = await whenApplied(
    () =>
      prisma.profile_cell_publications.findFirst({
        where: { profile_key: profileKey, effective_from: { lte: now } },
        select: { profile_version: true },
        orderBy: { profile_version: 'desc' },
      }),
    null,
  );
  if (published) return published.profile_version;
  const pending = await whenApplied(
    () =>
      prisma.profile_cell_publications.findMany({
        where: { profile_key: profileKey, effective_from: { gt: now } },
        select: { profile_version: true },
        take: PENDING_VERSION_LIMIT,
      }),
    [],
  );
  const latest = await prisma.profile_cells.findFirst({
    where: {
      profile_key: profileKey,
      ...(pending.length
        ? {
            profile_version: { notIn: pending.map((p) => p.profile_version) },
          }
        : {}),
    },
    select: { profile_version: true },
    orderBy: { profile_version: 'desc' },
  });
  return latest?.profile_version ?? null;
}
