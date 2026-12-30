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
    request.securityCapabilities = await assertSecurityCapabilityGranted(
      this.grants,
      request.user?.tenant_id,
      request.user?.sub,
      required,
      this.logger,
    );
    return true;
  }
}

/**
 * The guard's decision as a function, so a path that reaches the same record
 * without this guard (the offline sync of `security_rounds`) is admitted by
 * exactly the same rule: the bound grant source must grant one of `required`
 * to this principal in this tenant; no source, no principal or no grant
 * refuses (SECURITY.CAPABILITY.REQUIRED, 403). Returns the granted set.
 */
export async function assertSecurityCapabilityGranted(
  grants: SecurityCapabilityGrantSource | undefined,
  tenantId: string | null | undefined,
  actorId: string | null | undefined,
  required: readonly SecurityOperationsCapability[],
  logger: Pick<Logger, 'warn'> = new Logger(
    SecurityOperationsCapabilityGuard.name,
  ),
): Promise<readonly SecurityOperationsCapability[]> {
  const granted =
    grants && tenantId && actorId
      ? await grants.grantedCapabilities(tenantId, actorId)
      : [];
  if (required.some((capability) => granted.includes(capability))) {
    return granted;
  }
  logger.warn(`Security operations capability denied: ${required.join('|')}`);
  throw new DomainException(
    ErrorCode.SECURITY_CAPABILITY_REQUIRED,
    'A security operations capability grant is required for this operation',
    { capability: required.join('|') },
  );
}
