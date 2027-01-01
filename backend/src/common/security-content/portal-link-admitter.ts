/**
 * Feature 33 FR-032: one question for a server-built portal link, for the
 * composition roots that hold no injected reader. It answers true or false and
 * raises no domain code of its own, so each caller keeps its own refusal.
 */
import type { PrismaService } from '../../prisma/prisma.service';
import { isMissingSchemaError } from '../pending-schema.helper';
import { admittedEntries } from './redirect-allowlist-entries.helper';
import { matchRedirectTarget } from './redirect-allowlist.helper';
import {
  PublishedRedirectVersions,
  ownOrigin,
} from './redirect-allowlist-published.service';

/** `ownAddress` is the portal address this deployment is configured with. */
export function portalLinkAdmitter(
  prisma: PrismaService,
  ownAddress: string | undefined,
): (url: string) => Promise<boolean> {
  const published = new PublishedRedirectVersions(prisma);
  return async (url) => {
    const entries = await admittedEntries(
      { prisma, published },
      'portal',
      new Date(),
      ownAddress,
    ).catch((error: unknown) => {
      // A list not yet migrated is an empty list: the own origin alone.
      if (!isMissingSchemaError(error)) throw error;
      const own = ownOrigin('portal', ownAddress);
      return own
        ? [{ surface: 'portal' as const, origin: own, pathPrefix: '/' }]
        : [];
    });
    return matchRedirectTarget(url, 'portal', entries).allowed;
  };
}
