import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { RoleScopedRequest } from '../auth/roles.guard';
import type { RecruitmentCapability } from '../common/capabilities/recruitment.capabilities';
import { recruitmentActorOf } from './recruitment-actor.helper';
import {
  RECRUITMENT_CAPABILITY_KEY,
  RecruitmentGrantSource,
} from './recruitment-capability.guard';

export const RECRUITMENT_ALTERNATE_CAPABILITY_KEY =
  'recruitment_alternate_capability';

/**
 * A read that the specification opens to a second capability (for example the
 * requisition list: `recruitment.application.review` or
 * `recruitment.requisition.publish`). The route still declares its one primary
 * capability with RequireRecruitmentCapability; this names the single
 * alternative that also admits it.
 */
export const AlsoAdmitRecruitmentCapability = (
  capability: RecruitmentCapability,
) => SetMetadata(RECRUITMENT_ALTERNATE_CAPABILITY_KEY, capability);

/**
 * Deny-by-default capability check for a read route with one alternative
 * capability. It admits the request only when the grant source lists the
 * route's primary capability or its declared alternative for the actor. With no
 * grant source bound (OWNER-GRANT-001) it refuses every request.
 */
@Injectable()
export class RecruitmentReadCapabilityGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly grants: RecruitmentGrantSource,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const targets = [context.getHandler(), context.getClass()];
    const required = this.reflector.getAllAndOverride<
      RecruitmentCapability | undefined
    >(RECRUITMENT_CAPABILITY_KEY, targets);
    if (!required) {
      throw new ForbiddenException('Recruitment capability is required');
    }
    const alternate = this.reflector.getAllAndOverride<
      RecruitmentCapability | undefined
    >(RECRUITMENT_ALTERNATE_CAPABILITY_KEY, targets);
    const request = context.switchToHttp().getRequest<RoleScopedRequest>();
    const granted = await this.grants.capabilitiesOf(
      recruitmentActorOf(request),
    );
    const admitted =
      granted.includes(required) ||
      (alternate !== undefined && granted.includes(alternate));
    if (!admitted) {
      throw new ForbiddenException('Recruitment capability is not granted');
    }
    return true;
  }
}
