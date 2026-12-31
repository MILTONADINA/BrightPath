import { releaseOnStepUp } from '../common/errors/step-up-refusal.exception';
import { Inject, Injectable } from '@nestjs/common';
import type { Request } from 'express';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { requireActorId } from '../common/require-actor-id';
import { isImpersonatedRequest } from '../common/request-identity';
import { requireTenantId } from '../common/require-tenant-id';
import type { AlumniDmCapability } from '../common/capabilities/alumni-directory-mentorship.capabilities';
import {
  ALUMNI_DM_CAPABILITY_GRANTS,
  type AlumniDmCapabilityGrantPort,
} from './alumni-dm-capability-grants.port';

/** The tenant + ADR-006 leaf + actor every feature-45 query predicates on. */
export interface AlumniDmScope {
  tenantId: string;
  organizationId: string;
  actorId: string;
}

/**
 * Controller-side resolver (INV-TENANCY-002 / ADR-006): tenant and actor come
 * from the verified token; the leaf and the authority both come from the
 * capability grant. No grant answers 403 before any domain read. A role label
 * is never consulted (feature 45, "Role labels").
 */
@Injectable()
export class AlumniDmScopeService {
  constructor(
    @Inject(ALUMNI_DM_CAPABILITY_GRANTS)
    private readonly grants: AlumniDmCapabilityGrantPort,
  ) {}

  async resolve(
    req: Request,
    capability: AlumniDmCapability,
  ): Promise<AlumniDmScope> {
    const tenantId = requireTenantId(req.user?.tenant_id);
    const actorId = requireActorId(req.user?.sub ?? req.user?.userId);
    // `sub` is the impersonated person; their grants are never read.
    const organizationId = isImpersonatedRequest(req)
      ? null
      : await this.grants
          .grantedOrganizationId(tenantId, actorId, capability)
          // Resolving the school runs before any write.
          .catch(releaseOnStepUp);
    if (!organizationId) {
      throw new DomainException(
        ErrorCode.ALUMNI_DM_CAPABILITY_NOT_GRANTED,
        'This operation is not granted to the caller.',
      );
    }
    return { tenantId, organizationId, actorId };
  }

  /** First granted capability wins (e.g. participant, else reviewer). */
  async resolveAny(
    req: Request,
    capabilities: readonly AlumniDmCapability[],
  ): Promise<AlumniDmScope> {
    let denied: unknown;
    for (const capability of capabilities) {
      try {
        return await this.resolve(req, capability);
      } catch (e) {
        if (!(e instanceof DomainException)) throw e;
        denied = e;
      }
    }
    throw denied;
  }

  /** True when the actor holds `capability` in the same leaf (no throw). */
  async holds(
    scope: AlumniDmScope,
    capability: AlumniDmCapability,
  ): Promise<boolean> {
    try {
      const org = await this.grants.grantedOrganizationId(
        scope.tenantId,
        scope.actorId,
        capability,
      );
      return org === scope.organizationId;
    } catch (error) {
      // A second capability nobody proved a factor for is simply not held.
      if (
        error instanceof DomainException &&
        error.code === ErrorCode.SECURITY_STEP_UP_REQUIRED
      )
        return false;
      throw error;
    }
  }
}
