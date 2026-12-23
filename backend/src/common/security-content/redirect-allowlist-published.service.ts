import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import type {
  RedirectAllowlistEntry,
  RedirectSurface,
} from './redirect-allowlist.helper';

/**
 * Feature 33 FR-020: the published version of a surface in force at a time.
 * Drafts are never read on their own. A publication whose draft cannot be read
 * allows nothing, never the older legacy list.
 */
@Injectable()
export class PublishedRedirectVersions {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * The entries in force, or null when no version is in force. An origin whose
   * path was never stored gets an empty one, which the reader drops.
   */
  async entriesInForce(
    surface: RedirectSurface,
    now: Date,
  ): Promise<RedirectAllowlistEntry[] | null> {
    const publication =
      await this.prisma.redirect_allowlist_version_publications.findFirst({
        where: { surface, published_at: { lte: now } },
        orderBy: { version: 'desc' },
      });
    if (!publication) return null;
    const draft = await this.prisma.redirect_allowlist_version_drafts.findFirst(
      {
        where: { id: publication.draft_id, surface },
      },
    );
    return (draft?.origins ?? []).map((origin, index) => ({
      surface,
      origin,
      pathPrefix: draft?.path_prefixes?.[index] ?? '',
    }));
  }
}
