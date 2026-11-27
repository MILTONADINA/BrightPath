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
import type { SecurityOperationsCapability } from '../common/capabilities/security-operations.capabilities';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';

export const SECURITY_CAPABILITY_KEY = 'security-ops:capability';
export const SECURITY_CAPABILITY_GRANTS = 'SECURITY_CAPABILITY_GRANTS';

/**
 * Declares the capability a feature-33 operation needs (FR-007); when more than
 * one is listed, holding any one of them suffices. A role label never does.
 */
export const RequireSecurityCapability = (
  ...capabilities: [
    SecurityOperationsCapability,
    ...SecurityOperationsCapability[],
  ]
) => SetMetadata(SECURITY_CAPABILITY_KEY, capabilities);

/**
 * Where granted capabilities come from (OWNER-GRANT-001). No grant source
 * exists yet, so the module binds none and every gated operation refuses.
 */
export interface SecurityCapabilityGrantSource {
  grantedCapabilities(
    tenantId: string,
    actorUserId: string,
  ): Promise<readonly SecurityOperationsCapability[]>;
}

/** Request shape after the guard: the granted set, for per-record checks. */
export type SecurityCapabilityRequest = Request & {
  securityCapabilities?: readonly SecurityOperationsCapability[];
};

/**
 * Deny-by-default capability gate for security operations. With no grant
 * source bound, or a principal without tenant and subject, it refuses. A
 * denial is logged by capability name only - never caller, tenant or payload.
 */
@Injectable()
export class SecurityOperationsCapabilityGuard implements CanActivate {
  private readonly logger = new Logger(SecurityOperationsCapabilityGuard.name);

  constructor(
    private readonly reflector: Reflector,
    @Optional()
    @Inject(SECURITY_CAPABILITY_GRANTS)
    private readonly grants?: SecurityCapabilityGrantSource,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const required = this.reflector.get<
      readonly SecurityOperationsCapability[] | undefined
    >(SECURITY_CAPABILITY_KEY, context.getHandler());
    if (!required || required.length === 0) return true;
    const request = context
      .switchToHttp()
      .getRequest<SecurityCapabilityRequest>();
    const tenantId = request.user?.tenant_id;
    const actorId = request.user?.sub;
    const granted =
      this.grants && tenantId && actorId
        ? await this.grants.grantedCapabilities(tenantId, actorId)
        : [];
    if (required.some((capability) => granted.includes(capability))) {
      request.securityCapabilities = granted;
      return true;
    }
    this.logger.warn(
      `Security operations capability denied: ${required.join('|')}`,
    );
    throw new DomainException(
      ErrorCode.SECURITY_CAPABILITY_REQUIRED,
      'A security operations capability grant is required for this operation',
      { capability: required.join('|') },
    );
  }
}
