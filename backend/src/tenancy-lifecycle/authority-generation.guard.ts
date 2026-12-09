import {
  CanActivate,
  ExecutionContext,
  Injectable,
  Optional,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { IS_PUBLIC_KEY } from '../auth/public.decorator';
import { RELEASE_AUTHORITY_PROBE_KEY } from '../common/decorators/release-authority-probe.decorator';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { CacheService } from '../cache/cache.service';
import { PrismaService } from '../prisma/prisma.service';
import { AuthorityGenerationService } from './authority-generation.service';
import {
  AuthorityInstanceFence,
  type AuthorityScope,
  type AuthoritySnapshot,
  countAuthorityMetric,
  type GenerationStampedHint,
} from './authority-generation.helper';
import { resolveBoundaryPrincipal } from './lifecycle-boundary.helper';
import { bffSessionIdOf } from '../auth/bff-session-authenticator';
import { assertBffSessionAuthorityCurrent } from './bff-session-authority.helper';

export const CURRENT_AUTHORITY_KEY = 'tenancy_lifecycle_current_authority';

export interface CurrentAuthorityOptions {
  /**
   * Route param that names the leaf organization. Omitted means the route is a
   * tenant-scope route. The value is verified to belong to the principal's own
   * tenant (404 otherwise); membership inside the leaf stays with the existing
   * scope guards (feature 37).
   */
  leafParam?: string;
}

/** Mark a handler or controller as a protected boundary that also verifies its scope. */
export const RequireCurrentAuthority = (
  options: CurrentAuthorityOptions = {},
) => SetMetadata(CURRENT_AUTHORITY_KEY, options);

/** Request fields this guard reads and writes (server-attached only). */
export interface AuthorityAwareRequest extends AuthenticatedRequest {
  /** A cached authority decision attached by an earlier server layer. */
  authorityHint?: GenerationStampedHint<unknown>;
  /** The committed snapshot this request was admitted against. */
  authoritySnapshot?: AuthoritySnapshot;
}

/**
 * Instance-local caches keyed by tenant that a generation advance must drop.
 * The SubscriptionGuard status cache is the one that exists today
 * (`sub:status:<tenant>`, 60 s TTL); with this fence it can no longer serve a
 * status older than the committed tenant generation.
 */
export const TENANT_GENERATION_CACHE_KEYS = (tenantId: string): string[] => [
  `sub:status:${tenantId}`,
];

/**
 * Feature 36 FR-003, registered as a global APP_GUARD after the
 * authentication-resolving guards (app.module.ts). On EVERY authenticated
 * tenant request the committed generation is re-read (one indexed read of at
 * most two rows; never cached, no staleness window):
 *
 * - a server-attached hint stamped with another generation is denied;
 * - a BFF session's immutable creation snapshot must equal committed authority;
 *   the instance fence only invalidates caches for this channel;
 * - a bearer generation that differs from the one this instance last
 *   admitted against is denied once and the instance caches are refreshed,
 *   so a warm instance with a positive cache never admits new work after a
 *   revocation committed on another instance;
 * - routes marked @RequireCurrentAuthority additionally prove their scope
 *   (foreign leaf is 404) and refuse a tenantless principal.
 *
 * @Public(), release-authority probes and requests without a bearer pass
 * through unchanged. Downstream code validates its caches against
 * `request.authoritySnapshot`.
 */
@Injectable()
export class AuthorityGenerationGuard implements CanActivate {
  private readonly fence: AuthorityInstanceFence;

  constructor(
    private readonly reflector: Reflector,
    private readonly generations: AuthorityGenerationService,
    @Optional() private readonly prisma?: PrismaService,
    @Optional() cache?: CacheService,
  ) {
    this.fence = new AuthorityInstanceFence(async (tenantId) => {
      if (!cache?.isAvailable()) return;
      for (const key of TENANT_GENERATION_CACHE_KEYS(tenantId))
        await cache.del(key);
    });
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    if (typeof context.getType === 'function' && context.getType() !== 'http')
      return true;
    const targets = [context.getHandler(), context.getClass()];
    if (
      this.reflector.getAllAndOverride<unknown>(IS_PUBLIC_KEY, targets) === true
    )
      return true;
    if (
      this.reflector.getAllAndOverride<unknown>(
        RELEASE_AUTHORITY_PROBE_KEY,
        targets,
      ) === true
    ) {
      return true;
    }
    const options = this.reflector.getAllAndOverride<
      CurrentAuthorityOptions | undefined
    >(CURRENT_AUTHORITY_KEY, targets);

    const request = context.switchToHttp().getRequest<AuthorityAwareRequest>();
    const principal = await this.principalOf(request);
    if (!principal) {
      if (options) throw stale('Authority is not current');
      return true;
    }
    const { userId, tenantId } = principal;
    if (!tenantId) {
      // Tenantless principals (platform operators) have no tenant generation;
      // a marked tenant boundary refuses them, other routes are theirs.
      if (options) throw stale('Authority is not current');
      return true;
    }

    const hint = request.authorityHint?.snapshot ?? null;
    const committed = options
      ? await this.generations.assertCurrentAuthority(
          { userId, tenantId },
          scopeFor(options, tenantId, request.params),
          hint,
        )
      : await this.readUnmarked(tenantId, userId, hint);

    const sessionId = bffSessionIdOf(request.user);
    if (sessionId)
      await assertBffSessionAuthorityCurrent(this.prisma, sessionId, committed);
    const observed = await this.fence.observe(committed);
    if (!sessionId && observed === 'advanced') {
      countAuthorityMetric(
        'revocation_denied_total',
        'instance_generation_advanced',
      );
      throw stale('Authority changed since your last request. Please retry.');
    }
    request.authoritySnapshot = committed;
    return true;
  }

  private async readUnmarked(
    tenantId: string,
    userId: string,
    hint: AuthoritySnapshot | null,
  ): Promise<AuthoritySnapshot> {
    const committed = await this.generations.readCommitted(tenantId, userId);
    if (hint && encode(hint) !== encode(committed)) {
      countAuthorityMetric('revocation_denied_total', 'stale_generation');
      throw stale('Authority changed since this action was prepared');
    }
    return committed;
  }

  private async principalOf(
    request: AuthorityAwareRequest,
  ): Promise<{ userId: string; tenantId: string | null } | null> {
    const attached = request.user?.sub ?? request.user?.userId;
    if (attached)
      return { userId: attached, tenantId: request.user?.tenant_id ?? null };
    if (!this.prisma) return null;
    const resolved = await resolveBoundaryPrincipal(this.prisma, request);
    return resolved
      ? { userId: resolved.userId, tenantId: resolved.tenantId }
      : null;
  }
}

function encode(s: AuthoritySnapshot): string {
  return `${s.tenantId}:${s.principalId}:${s.tenantGeneration.toString()}.${s.principalGeneration.toString()}`;
}

function stale(message: string): DomainException {
  return new DomainException(ErrorCode.AUTHORITY_GENERATION_STALE, message);
}

function scopeFor(
  options: CurrentAuthorityOptions,
  tenantId: string,
  params: Record<string, string> | undefined,
): AuthorityScope {
  if (!options.leafParam) return { kind: 'tenant', tenantId };
  const organizationId = params?.[options.leafParam];
  if (!organizationId) {
    // A leaf route without its leaf id is never widened to the tenant.
    throw new DomainException(ErrorCode.RESOURCE_NOT_FOUND, 'Not found');
  }
  return { kind: 'leaf', tenantId, organizationId };
}
