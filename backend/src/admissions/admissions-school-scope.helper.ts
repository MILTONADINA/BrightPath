import { Inject, Injectable } from '@nestjs/common';
import { AdmissionsCapability } from '../common/capabilities/admissions.capabilities';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  ActorOrganizationScope,
  scopeCoversOrganization,
} from '../common/organization-scope.helper';

/** Injection token for the source that says which schools a caller holds a capability in. */
export const ADMISSIONS_CAPABILITY_GRANTS = Symbol(
  'ADMISSIONS_CAPABILITY_GRANTS',
);

/**
 * Where an admissions capability grant comes from. Returns the schools in which
 * the caller holds exactly this capability (a tenant-wide grant sets `tenantWide`),
 * or null when the caller holds it nowhere. A role label never answers this.
 */
export interface AdmissionsCapabilityGrantSource {
  grantedScope(
    tenantId: string,
    actorId: string,
    capability: AdmissionsCapability,
  ): Promise<ActorOrganizationScope | null>;
}

/**
 * The default source. OWNER-GRANT-001 is still open, so no grant source exists:
 * every admissions capability is denied until a reviewed source is bound to
 * ADMISSIONS_CAPABILITY_GRANTS.
 */
export class NoAdmissionsCapabilityGrants implements AdmissionsCapabilityGrantSource {
  grantedScope(): Promise<ActorOrganizationScope | null> {
    return Promise.resolve(null);
  }
}

/** The one not-found error an admissions resource answers, whatever the cause. */
export function admissionsNotFound(message: string): DomainException {
  return new DomainException(ErrorCode.RESOURCE_NOT_FOUND, message);
}

/**
 * ADR-006 school scope for admissions writes (FR-018). A school is in scope only
 * when the caller holds the exact operation capability there (or tenant-wide).
 * The body `organization_id` is a selector that must fall inside that scope; it
 * never grants anything, and every query that follows still predicates the row's
 * own tenant and school. Every denial (no grant, foreign tenant, foreign school)
 * throws the caller's own not-found error, identical to an unknown id.
 */
@Injectable()
export class AdmissionsSchoolScope {
  constructor(
    @Inject(ADMISSIONS_CAPABILITY_GRANTS)
    private readonly grants: AdmissionsCapabilityGrantSource,
  ) {}

  async assert(
    tenantId: string,
    actorId: string,
    organizationId: string,
    capability: AdmissionsCapability,
    notFoundMessage: string,
  ): Promise<void> {
    const scope = await this.grants.grantedScope(tenantId, actorId, capability);
    if (!scope || !scopeCoversOrganization(scope, organizationId)) {
      throw admissionsNotFound(notFoundMessage);
    }
  }

  /**
   * True when `actorId` holds exactly this capability in the school. Used to check a
   * named assignee; it never grants anything and never throws.
   */
  async holds(
    tenantId: string,
    actorId: string,
    organizationId: string,
    capability: AdmissionsCapability,
  ): Promise<boolean> {
    const scope = await this.grants.grantedScope(tenantId, actorId, capability);
    return !!scope && scopeCoversOrganization(scope, organizationId);
  }
}
