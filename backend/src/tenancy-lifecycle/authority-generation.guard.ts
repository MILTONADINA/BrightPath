import {
  CanActivate,
  ExecutionContext,
  Injectable,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { AuthorityGenerationService } from './authority-generation.service';
import type {
  AuthorityScope,
  AuthoritySnapshot,
  GenerationStampedHint,
} from './authority-generation.helper';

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

/** Mark a handler or controller as a protected boundary that re-reads authority. */
export const RequireCurrentAuthority = (options: CurrentAuthorityOptions = {}) =>
  SetMetadata(CURRENT_AUTHORITY_KEY, options);

/** Request fields this guard reads and writes (server-attached only). */
export interface AuthorityAwareRequest extends AuthenticatedRequest {
  /** A cached authority decision attached by an earlier server layer. */
  authorityHint?: GenerationStampedHint<unknown>;
  /** The committed snapshot this request was admitted against. */
  authoritySnapshot?: AuthoritySnapshot;
}

/**
 * Feature 36 FR-003: at every marked boundary the committed generation is
 * re-read (one indexed read of at most two rows). A request carrying a hint
 * stamped with an older generation is denied, so a warm instance with a
 * positive cache cannot admit new work after a revocation committed elsewhere.
 * Downstream code validates its own caches against `authoritySnapshot`.
 */
@Injectable()
export class AuthorityGenerationGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly generations: AuthorityGenerationService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const options = this.reflector.getAllAndOverride<CurrentAuthorityOptions | undefined>(
      CURRENT_AUTHORITY_KEY,
      [context.getHandler(), context.getClass()],
    );
    if (!options) return true;

    const request = context.switchToHttp().getRequest<AuthorityAwareRequest>();
    const userId = request.user?.sub ?? request.user?.userId;
    // Tenant only from the authenticated principal, never body/query/headers.
    const tenantId = request.user?.tenant_id;
    if (!userId || !tenantId) {
      throw new DomainException(ErrorCode.AUTHORITY_GENERATION_STALE, 'Authority is not current');
    }

    const scope = scopeFor(options, tenantId, request.params);
    const committed = await this.generations.assertCurrentAuthority(
      { userId, tenantId },
      scope,
      request.authorityHint?.snapshot ?? null,
    );
    request.authoritySnapshot = committed;
    return true;
  }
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
