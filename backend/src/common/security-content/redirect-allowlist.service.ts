import { Injectable, Logger, Optional } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../prisma/prisma.service';
import {
  PublishedRedirectVersions,
  legacyRows,
  ownOrigin,
} from './redirect-allowlist-published.service';
import { DomainException } from '../errors/domain.exception';
import { ErrorCode } from '../errors/error-codes';
import {
  RedirectAllowlistEntry,
  RedirectSurface,
  isWellFormedAllowlistEntry,
  matchRedirectTarget,
} from './redirect-allowlist.helper';
import { SECURITY_CONTENT_SIGNALS } from './security-content.signals';

/**
 * Feature 79 FR-008 - redirect/return-target admission.
 *
 * `redirect_allowlist` is a CONTROL_PLANE table (STRUCT-CLOSED-CLASS): global,
 * operator-managed, no tenant route, so it carries no tenant_id and no tenant
 * predicate applies. Only rows valid at `now` are read. A malformed row is
 * ignored (fail-closed), never widened.
 */
@Injectable()
export class RedirectAllowlistService {
  private readonly logger = new Logger(RedirectAllowlistService.name);

  constructor(
    private readonly prisma: PrismaService,
    @Optional() private readonly published?: PublishedRedirectVersions,
    @Optional() private readonly config?: ConfigService,
  ) {}

  /**
   * With a published version in force for the surface, its exact origins less
   * the ended ones (feature 33 FR-032); with none, the operator rows less the
   * ended ones. With nothing admitted, the product's own origin alone; a
   * publication whose draft cannot be read admits nothing.
   */
  async entriesFor(
    surface: RedirectSurface,
    now: Date,
  ): Promise<RedirectAllowlistEntry[]> {
    const version = await this.published?.inForce(surface, now);
    if (version && !version.readable) return [];
    const listed = version
      ? version.origins.map((origin) => ({ surface, origin, pathPrefix: '/' }))
      : await this.olderEntries(surface, now);
    const entries = listed.filter(isWellFormedAllowlistEntry);
    if (entries.length > 0) return entries;
    const own = ownOrigin(surface, this.config?.get<string>('FRONTEND_URL'));
    return own ? [{ surface, origin: own, pathPrefix: '/' }] : [];
  }

  private async olderEntries(
    surface: RedirectSurface,
    now: Date,
  ): Promise<RedirectAllowlistEntry[]> {
    const rows = await legacyRows(this.prisma, surface, now);
    if (rows.length === 0) return [];
    // Endings are the version store's: with no store bound there are none.
    const ended =
      (await this.published?.endedSince(surface, null)) ?? new Set();
    return rows
      .filter((r) => !ended.has(r.origin))
      .map((r) => ({
        surface: r.surface as RedirectSurface,
        origin: r.origin,
        pathPrefix: r.path_prefix,
      }));
  }

  /** Return the admitted URL or throw REDIRECT_NOT_ALLOWED (400). */
  async assertRedirectAllowed(
    target: string,
    surface: RedirectSurface,
    now: Date,
  ): Promise<string> {
    const decision = matchRedirectTarget(
      target,
      surface,
      await this.entriesFor(surface, now),
    );
    if (decision.allowed) return decision.url;
    this.logger.warn(
      JSON.stringify({
        event: SECURITY_CONTENT_SIGNALS.redirectRefused,
        reason: decision.reason,
      }),
    );
    throw new DomainException(
      ErrorCode.SECURITY_REDIRECT_NOT_ALLOWED,
      'The return address is not allowed',
      { reason: decision.reason },
    );
  }
}
