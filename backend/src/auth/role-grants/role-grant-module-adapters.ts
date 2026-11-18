import { Injectable } from '@nestjs/common';
import type { TenancyLifecycleCapability } from '../../common/capabilities/tenancy-lifecycle.capabilities';
import type { CohortProfileCapability } from '../../common/capabilities/cohort-profiles.capabilities';
import type { TenancyLifecycleGrantPort } from '../../tenancy-lifecycle/tenancy-lifecycle-authority.port';
import type { CohortProfilesCapabilityGrantPort } from '../../cohort-profiles/cohort-profiles-capability.port';
import type { ListAOperationId } from './first-school-role.catalogue';
import { RoleGrantResolver } from './role-grant.resolver';

/**
 * Grant sources of modules whose operations are in FIRST_SCHOOL_PORTAL_V1
 * list A, rebound from their DenyAll* default to the role-grant resolver.
 * Each module capability maps to exactly one list A operation id; a
 * capability missing from these closed maps stays denied. Every other
 * DenyAll* source in the backend stays bound (role-grant-rebinding spec).
 */
export const TENANCY_LIFECYCLE_LIST_A: Readonly<
  Partial<Record<TenancyLifecycleCapability, ListAOperationId>>
> = Object.freeze({
  'tenant.restrict': 'BP-TENANT-RESTRICT-001',
  'tenant.restrict.lift': 'BP-TENANT-RESTRICT-001',
  'saas.activate': 'BP-SAAS-ACTIVATE-001',
});

export const COHORT_PROFILES_LIST_A: Readonly<
  Partial<Record<CohortProfileCapability, ListAOperationId>>
> = Object.freeze({
  'ops.signal.read': 'BP-OPS-SIGNAL-001',
});

/** Tenancy lifecycle: list A rows 2 and 3 are platform-operator operations. */
@Injectable()
export class RoleGrantTenancyLifecycleGrants implements TenancyLifecycleGrantPort {
  constructor(private readonly resolver: RoleGrantResolver) {}

  isGranted(actorUserId: string, capability: TenancyLifecycleCapability): Promise<boolean> {
    const operation = TENANCY_LIFECYCLE_LIST_A[capability];
    if (!operation) return Promise.resolve(false);
    return this.resolver.holdsOnPlatform(actorUserId, operation);
  }
}

/** Cohort profiles: list A row 46 (operational signals) is control-plane. */
@Injectable()
export class RoleGrantCohortProfilesGrants implements CohortProfilesCapabilityGrantPort {
  constructor(private readonly resolver: RoleGrantResolver) {}

  platformGranted(actorUserId: string, capability: CohortProfileCapability): Promise<boolean> {
    const operation = COHORT_PROFILES_LIST_A[capability];
    if (!operation) return Promise.resolve(false);
    return this.resolver.holdsOnPlatform(actorUserId, operation);
  }

  /** No tenant-scope cohort-profile capability is in list A. */
  tenantGranted(): Promise<boolean> {
    return Promise.resolve(false);
  }
}
