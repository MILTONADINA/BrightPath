import {
  CanActivate,
  ExecutionContext,
  Inject,
  Injectable,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  LMS_CAPABILITY_GRANT_SOURCE,
  type LmsAssignmentModelCapability,
  type LmsCapabilityGrantSource,
} from '../common/capabilities/lms-assignment-model.capabilities';
import type { RoleScopedRequest } from '../auth/roles.guard';

export const LMS_ASSIGNMENT_MODEL_CAPABILITY_KEY =
  'lms_assignment_model_capability';

/** Require one exact capability grant on a route (deny-by-default). */
export const RequireLmsAssignmentModelCapability = (
  capability: LmsAssignmentModelCapability,
) => SetMetadata(LMS_ASSIGNMENT_MODEL_CAPABILITY_KEY, capability);

/**
 * Fails closed: a route that names a capability is reachable only when the grant
 * source confirms the exact grant for the verified principal and tenant. A missing
 * principal, tenant or capability annotation is a refusal, never a pass.
 */
@Injectable()
export class LmsAssignmentModelCapabilityGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    @Inject(LMS_CAPABILITY_GRANT_SOURCE)
    private readonly grants: LmsCapabilityGrantSource,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const capability = this.reflector.getAllAndOverride<
      LmsAssignmentModelCapability | undefined
    >(LMS_ASSIGNMENT_MODEL_CAPABILITY_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    const req = context.switchToHttp().getRequest<RoleScopedRequest>();
    const userId = req.user?.sub;
    const tenantId = req.tenantId ?? req.user?.tenant_id;
    const granted =
      capability !== undefined &&
      !!userId &&
      !!tenantId &&
      (await this.grants.has({ tenantId, userId, capability }));
    if (!granted) {
      throw new DomainException(
        ErrorCode.LMS_CAPABILITY_DENIED,
        'This operation is not available to you',
      );
    }
    return true;
  }
}
