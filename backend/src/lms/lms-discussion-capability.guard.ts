import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { RoleScopedRequest } from '../auth/roles.guard';
import type { LmsDiscussionCapabilityId } from '../common/capabilities/lms-discussion.capabilities';
import { requireActorId } from '../common/require-actor-id';
import { requireTenantId } from '../common/require-tenant-id';
import { LmsDiscussionCapabilityService } from './lms-discussion-capability.service';

export const LMS_DISCUSSION_CAPABILITY_KEY = 'lmsDiscussionCapability';

/** Declares the one capability a feature-67 handler needs. */
export const RequiresLmsDiscussionCapability = (
  id: LmsDiscussionCapabilityId,
) => SetMetadata(LMS_DISCUSSION_CAPABILITY_KEY, id);

/**
 * Feature-67 route gate. Authority is the declared capability held in a school
 * of the caller's tenant; no role label is read. The school scope the handler
 * then uses is exactly the set of schools where the capability is held, so a
 * grant in one school never reaches another. With no grant source (OWNER-
 * GRANT-001 open) the set is empty and the route is refused. A handler that
 * declares no capability is refused. The refusal text carries no identifier.
 */
@Injectable()
export class LmsDiscussionCapabilityGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly capability: LmsDiscussionCapabilityService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const needed = this.reflector.getAllAndOverride<
      LmsDiscussionCapabilityId | undefined
    >(LMS_DISCUSSION_CAPABILITY_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    const req = context.switchToHttp().getRequest<RoleScopedRequest>();
    const tenantId = requireTenantId(req.user?.tenant_id);
    const actorId = requireActorId(req.user?.sub);
    const schools = needed
      ? await this.capability.organizationsWith(tenantId, actorId, needed)
      : [];
    if (schools.length === 0) {
      throw new ForbiddenException(
        'The discussion capability for this operation is required.',
      );
    }
    req.organizationScope = { tenantWide: false, organizationIds: schools };
    return true;
  }
}
