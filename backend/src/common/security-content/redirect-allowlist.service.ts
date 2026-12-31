import { Injectable, Logger, Optional } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { PublishedRedirectVersions } from './redirect-allowlist-published.service';
import { DomainException } from '../errors/domain.exception';
import { ErrorCode } from '../errors/error-codes';
import {
  RedirectAllowlistEntry,
  RedirectSurface,
  isWellFormedAllowlistEntry,
  matchRedirectTarget,
} from './redirect-allowlist.helper';
import { SECURITY_CONTENT_SIGNALS } from './security-content.signals';

/** Upper bound on allowlist rows read per surface (control-plane, small). */
const MAX_ENTRIES = 100;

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
  ) {}

  /**
   * With a published version in force for the surface, its exact origins and
   * nothing else (feature 33 FR-032); with none, the operator rows as before.
   */
  async entriesFor(
    surface: RedirectSurface,
    now: Date,
  ): Promise<RedirectAllowlistEntry[]> {
    const origins = await this.published?.originsInForce(surface, now);
    if (origins) {
      return origins
        .map((origin) => ({ surface, origin, pathPrefix: '/' }))
        .filter(isWellFormedAllowlistEntry);
    }
    const rows = await this.prisma.redirect_allowlist.findMany({
      where: {
        surface,
        valid_from: { lte: now },
        OR: [{ valid_to: null }, { valid_to: { gt: now } }],
      },
      select: { surface: true, origin: true, path_prefix: true },
      orderBy: [{ origin: 'asc' }, { path_prefix: 'asc' }],
      take: MAX_ENTRIES,
    });
    return rows
      .map((r) => ({
        surface: r.surface as RedirectSurface,
        origin: r.origin,
        pathPrefix: r.path_prefix,
      }))
      .filter(isWellFormedAllowlistEntry);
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
