import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import type { RedirectSurface } from './redirect-allowlist.helper';

/**
 * Feature 33 FR-032: the published version of a surface in force at a time.
 * Drafts are never read on their own. A publication whose draft cannot be read
 * allows nothing, never the older legacy list.
 */
@Injectable()
export class PublishedRedirectVersions {
  constructor(private readonly prisma: PrismaService) {}

  /** The exact origins in force, or null when no version is in force. */
  async originsInForce(
    surface: RedirectSurface,
    now: Date,
  ): Promise<string[] | null> {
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
    return draft?.origins ?? [];
  }
}
