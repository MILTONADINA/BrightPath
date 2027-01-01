import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import type { RedirectSurface } from './redirect-allowlist.helper';

/** Upper bound of the endings read since the version in force. */
const MAX_ENDINGS = 1000;

type Reader = Prisma.TransactionClient | PrismaService;

/** The origin of the product itself: the configured portal address only. */
export function ownOrigin(
  surface: RedirectSurface,
  frontendUrl: string | undefined = process.env.FRONTEND_URL,
): string | null {
  if (surface !== 'portal' || !frontendUrl) return null;
  try {
    return new URL(frontendUrl).origin;
  } catch {
    return null;
  }
}

/** The publication in force at a time and its draft's origins. */
async function versionInForce(db: Reader, surface: RedirectSurface, now: Date) {
  const publication =
    await db.redirect_allowlist_version_publications.findFirst({
      where: { surface, published_at: { lte: now } },
      orderBy: { version: 'desc' },
    });
  if (!publication) return null;
  const draft = await db.redirect_allowlist_version_drafts.findFirst({
    where: { id: publication.draft_id, surface },
  });
  return { since: publication.published_at, origins: draft?.origins ?? null };
}

/** The origins ended since the version in force (all of them with none). */
export async function endedOrigins(
  db: Reader,
  surface: RedirectSurface,
  since: Date | null,
): Promise<Set<string>> {
  const rows = await db.redirect_allowlist_origin_endings.findMany({
    where: { surface, ...(since ? { ended_at: { gte: since } } : {}) },
    select: { origin: true },
    orderBy: { ended_at: 'desc' },
    take: MAX_ENDINGS,
  });
  return new Set(rows.map((row) => row.origin));
}

/** The older operator rows valid now, bounded. */
export function legacyRows(db: Reader, surface: RedirectSurface, now: Date) {
  return db.redirect_allowlist.findMany({
    where: {
      surface,
      valid_from: { lte: now },
      OR: [{ valid_to: null }, { valid_to: { gt: now } }],
    },
    select: { surface: true, origin: true, path_prefix: true },
    orderBy: [{ origin: 'asc' }, { path_prefix: 'asc' }],
    take: 100,
  });
}

/** Every origin a list admits now, the own-origin fallback aside. */
export async function admittedOrigins(
  db: Reader,
  surface: RedirectSurface,
  now: Date,
): Promise<string[]> {
  const version = await versionInForce(db, surface, now);
  const listed = version
    ? (version.origins ?? [])
    : (await legacyRows(db, surface, now)).map((row) => row.origin);
  const ended = await endedOrigins(db, surface, version?.since ?? null);
  return [...new Set(listed)].filter((origin) => !ended.has(origin));
}

/**
 * Feature 33 FR-032: the published version of a surface in force at a time,
 * less the origins ended since. Drafts are never read on their own. A
 * publication whose draft cannot be read allows nothing, never the older
 * legacy list.
 */
@Injectable()
export class PublishedRedirectVersions {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * The exact origins in force, or null when no version is in force.
   * `readable` is false for a publication whose draft cannot be read.
   */
  async inForce(
    surface: RedirectSurface,
    now: Date,
  ): Promise<{ origins: string[]; readable: boolean } | null> {
    const version = await versionInForce(this.prisma, surface, now);
    if (!version) return null;
    if (!version.origins) return { origins: [], readable: false };
    const ended = await endedOrigins(this.prisma, surface, version.since);
    return {
      origins: version.origins.filter((origin) => !ended.has(origin)),
      readable: true,
    };
  }

  /** The origins ended since a time (every ending with none). */
  endedSince(surface: RedirectSurface, since: Date | null) {
    return endedOrigins(this.prisma, surface, since);
  }

  async originsInForce(
    surface: RedirectSurface,
    now: Date,
  ): Promise<string[] | null> {
    return (await this.inForce(surface, now))?.origins ?? null;
  }
}
