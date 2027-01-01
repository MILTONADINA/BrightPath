import type { PrismaService } from '../../prisma/prisma.service';
import {
  isWellFormedAllowlistEntry,
  type RedirectAllowlistEntry,
  type RedirectSurface,
} from './redirect-allowlist.helper';
import {
  legacyRows,
  ownOrigin,
  type PublishedRedirectVersions,
} from './redirect-allowlist-published.service';

interface Lists {
  prisma: PrismaService;
  /** Endings are the version store's: with no store bound there are none. */
  published?: PublishedRedirectVersions;
}

async function olderEntries(
  { prisma, published }: Lists,
  surface: RedirectSurface,
  now: Date,
): Promise<RedirectAllowlistEntry[]> {
  const rows = await legacyRows(prisma, surface, now);
  if (rows.length === 0) return [];
  const ended =
    (await published?.endedSince(surface, null)) ?? new Set<string>();
  return rows
    .filter((r) => !ended.has(r.origin))
    .map((r) => ({
      surface: r.surface as RedirectSurface,
      origin: r.origin,
      pathPrefix: r.path_prefix,
    }));
}

/**
 * With a published version in force for the surface, its exact origins less
 * the ended ones (feature 33 FR-032); with none, the operator rows less the
 * ended ones. With nothing admitted, the product's own origin alone; a
 * publication whose draft cannot be read admits nothing.
 */
export async function admittedEntries(
  lists: Lists,
  surface: RedirectSurface,
  now: Date,
  frontendUrl: string | undefined,
): Promise<RedirectAllowlistEntry[]> {
  const version = await lists.published?.inForce(surface, now);
  if (version && !version.readable) return [];
  const listed = version
    ? version.origins.map((origin) => ({ surface, origin, pathPrefix: '/' }))
    : await olderEntries(lists, surface, now);
  const entries = listed.filter(isWellFormedAllowlistEntry);
  if (entries.length > 0) return entries;
  const own = ownOrigin(surface, frontendUrl);
  return own ? [{ surface, origin: own, pathPrefix: '/' }] : [];
}
