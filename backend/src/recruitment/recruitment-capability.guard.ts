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
 * Where recruitment capabilities come from (OWNER-GRANT-001). The module binds
 * the stored school grants (recruitment-stored-grant.source.ts). A role label
 * never grants a capability.
 */
export abstract class RecruitmentGrantSource {
  abstract capabilitiesOf(
    actor: RequisitionActor,
  ): Promise<readonly RecruitmentCapability[]>;

  /**
   * The schools in the actor's scope where any of these capabilities is held.
   * A source that answers per school implements it, and the guards then narrow
   * the request to those schools.
   */
  schoolsHolding?(
    actor: RequisitionActor,
    capabilities: readonly RecruitmentCapability[],
  ): Promise<string[]>;
}

/**
 * True when the actor holds one of the capabilities. With a per-school source
 * the request scope becomes exactly the schools holding one, so a grant at one
 * school never reaches another.
 */
export async function admitRecruitmentActor(
  grants: RecruitmentGrantSource,
  request: RoleScopedRequest,
  capabilities: readonly RecruitmentCapability[],
): Promise<boolean> {
  const actor = recruitmentActorOf(request);
  if (!grants.schoolsHolding) {
    const granted = await grants.capabilitiesOf(actor);
    return capabilities.some((capability) => granted.includes(capability));
  }
  const schools = await grants.schoolsHolding(actor, capabilities);
  if (schools.length === 0) return false;
  request.organizationScope = { tenantWide: false, organizationIds: schools };
  return true;
}

/** Grants nothing (deny by default). */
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
    if (!(await admitRecruitmentActor(this.grants, request, [required]))) {
      throw new ForbiddenException('Recruitment capability is not granted');
    }
    return true;
  }
}
