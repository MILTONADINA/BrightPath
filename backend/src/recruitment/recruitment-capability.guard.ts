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
import type { RequisitionActor } from './recruitment-requisition-model.helper';

export const RECRUITMENT_CAPABILITY_KEY = 'recruitment_capability';

/** Declares the one capability a recruitment route needs; an undeclared route is denied. */
export const RequireRecruitmentCapability = (
  capability: RecruitmentCapability,
) => SetMetadata(RECRUITMENT_CAPABILITY_KEY, capability);

/**
 * Where recruitment capabilities come from. No grant source exists yet
 * (OWNER-GRANT-001), so the bound implementation grants nothing and every
 * capability-gated operation refuses until a real one is bound. A role label
 * never grants a capability.
 */
export abstract class RecruitmentGrantSource {
  abstract capabilitiesOf(
    actor: RequisitionActor,
  ): Promise<readonly RecruitmentCapability[]>;
}

/** The only grant source today: nothing is granted (deny by default). */
@Injectable()
export class DenyAllRecruitmentGrantSource extends RecruitmentGrantSource {
  capabilitiesOf(): Promise<readonly RecruitmentCapability[]> {
    return Promise.resolve([]);
  }
}

/**
 * Deny-by-default capability check for recruitment routes. It runs after the
 * session and role guards (which establish tenant and school scope) and answers
 * 403 unless the grant source lists the route's capability for the actor.
 */
@Injectable()
export class RecruitmentCapabilityGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly grants: RecruitmentGrantSource,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const required = this.reflector.getAllAndOverride<
      RecruitmentCapability | undefined
    >(RECRUITMENT_CAPABILITY_KEY, [context.getHandler(), context.getClass()]);
    if (!required) {
      throw new ForbiddenException('Recruitment capability is required');
    }
    const request = context.switchToHttp().getRequest<RoleScopedRequest>();
    const granted = await this.grants.capabilitiesOf(
      recruitmentActorOf(request),
    );
    if (!granted.includes(required)) {
      throw new ForbiddenException('Recruitment capability is not granted');
    }
    return true;
  }
}
