import { Injectable, Logger, Optional } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../prisma/prisma.service';
import { admittedEntries } from './redirect-allowlist-entries.helper';
import { PublishedRedirectVersions } from './redirect-allowlist-published.service';
import { DomainException } from '../errors/domain.exception';
import { ErrorCode } from '../errors/error-codes';
import {
  RedirectAllowlistEntry,
  RedirectSurface,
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

  entriesFor(
    surface: RedirectSurface,
    now: Date,
  ): Promise<RedirectAllowlistEntry[]> {
    return admittedEntries(
      { prisma: this.prisma, published: this.published },
      surface,
      now,
      this.config?.get<string>('FRONTEND_URL'),
    );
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
