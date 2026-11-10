import {
  CanActivate,
  ExecutionContext,
  Inject,
  Injectable,
  Logger,
  Optional,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import type { LibraryCapability } from '../common/capabilities/library.capabilities';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';

export const LIBRARY_CAPABILITY_KEY = 'library:capability';
export const LIBRARY_CAPABILITY_GRANTS = 'LIBRARY_CAPABILITY_GRANTS';

/**
 * Declares the one capability a library operation needs (FR-001, FR-007). A role
 * label never satisfies it: the route's `@Roles` only derives the school scope.
 */
export const RequireLibraryCapability = (capability: LibraryCapability) =>
  SetMetadata(LIBRARY_CAPABILITY_KEY, capability);

/**
 * Where granted capabilities come from (OWNER-GRANT-001). No grant source exists
 * yet, so the module binds none and every capability-gated operation refuses.
 */
export interface LibraryCapabilityGrantSource {
  grantedCapabilities(
    tenantId: string,
    actorUserId: string,
  ): Promise<readonly LibraryCapability[]>;
}

/**
 * Denies a capability-gated library route unless the verified principal holds
 * the declared capability from a grant source. Deny-by-default: with no grant
 * source bound, or a principal without tenant and subject, it refuses. The
 * denial is logged by capability name only, never by caller or tenant id.
 */
@Injectable()
export class LibraryCapabilityGuard implements CanActivate {
  private readonly logger = new Logger(LibraryCapabilityGuard.name);

  constructor(
    private readonly reflector: Reflector,
    @Optional()
    @Inject(LIBRARY_CAPABILITY_GRANTS)
    private readonly grants?: LibraryCapabilityGrantSource,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const required = this.reflector.get<LibraryCapability | undefined>(
      LIBRARY_CAPABILITY_KEY,
      context.getHandler(),
    );
    if (!required) return true;
    const user = context.switchToHttp().getRequest<Request>().user;
    const tenantId = user?.tenant_id;
    const actorId = user?.sub;
    const granted =
      this.grants && tenantId && actorId
        ? await this.grants.grantedCapabilities(tenantId, actorId)
        : [];
    if (granted.includes(required)) return true;
    this.logger.warn(`Library capability denied: ${required}`);
    throw new DomainException(
      ErrorCode.LIBRARY_CAPABILITY_REQUIRED,
      'A library capability grant is required for this operation',
      { capability: required },
    );
  }
}
