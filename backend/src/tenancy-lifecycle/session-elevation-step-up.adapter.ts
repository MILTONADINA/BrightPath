import { Inject, Injectable, Optional } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type { Request } from 'express';
import type { CohortProfileCapability } from '../common/capabilities/cohort-profiles.capabilities';
import type { TenancyLifecycleCapability } from '../common/capabilities/tenancy-lifecycle.capabilities';
import {
  resolveCeremonyContext,
  type CeremonyContext,
} from '../auth/web-ceremonies/ceremony-context.helper';
import { WEB_CEREMONIES_RUNTIME } from '../auth/web-ceremonies/web-ceremonies.runtime';
import type { PurposeElevationRuntime } from '../auth/web-credentials/purpose-elevation.helper';
import type { ElevationPurpose } from '../auth/web-credentials/session-elevation.policy';
import type { TenancyLifecycleStepUpPort } from './tenancy-lifecycle-authority.port';

/**
 * Feature 36 "Step-up for tenant lifecycle" (LB-06-F08): the closed map from a
 * lifecycle capability to the session-elevation purpose its operation needs.
 * Operator transitions are performed by a tenant-less platform operator, so
 * they need the platform-scope purpose (INV-AUTHZ-044), which also requires a
 * live platform-operator grant at use; a tenant owner's operations need the
 * tenant-scope purpose (feature 30 FR-049). A capability absent here has no
 * step-up source and is refused (deny by default). The cohort-profile operator
 * writes take the same platform purpose (FR-061).
 */
export type ElevatedCapability =
  | TenancyLifecycleCapability
  | CohortProfileCapability
  | 'release.cohort_membership.draft'
  | 'release.cohort_membership.publish'
  | 'release.profile_cells.draft'
  | 'release.profile_cells.publish';

export const TENANCY_LIFECYCLE_ELEVATION_PURPOSES: Readonly<
  Partial<Record<ElevatedCapability, ElevationPurpose>>
> = Object.freeze({
  'profile.claims.check': 'PLATFORM_TENANT_LIFECYCLE',
  'release.cohort_membership.draft': 'PLATFORM_TENANT_LIFECYCLE',
  'release.cohort_membership.publish': 'PLATFORM_TENANT_LIFECYCLE',
  'release.profile_cells.draft': 'PLATFORM_TENANT_LIFECYCLE',
  'release.profile_cells.publish': 'PLATFORM_TENANT_LIFECYCLE',
  'profile.budget.record': 'PLATFORM_TENANT_LIFECYCLE',
  'profile.locale.submit': 'PLATFORM_TENANT_LIFECYCLE',
  'profile.locale.admit': 'PLATFORM_TENANT_LIFECYCLE',
  'ops.signal_inventory.draft': 'PLATFORM_TENANT_LIFECYCLE',
  'ops.signal_inventory.approve': 'PLATFORM_TENANT_LIFECYCLE',
  'release.manifest.draft': 'PLATFORM_TENANT_LIFECYCLE',
  'release.manifest.admit': 'PLATFORM_TENANT_LIFECYCLE',
  'release.manifest.transition': 'PLATFORM_TENANT_LIFECYCLE',
  'tenant.restrict': 'PLATFORM_TENANT_LIFECYCLE',
  'tenant.restrict.lift': 'PLATFORM_TENANT_LIFECYCLE',
  'saas.activate': 'PLATFORM_TENANT_LIFECYCLE',
  'saas.suspend': 'PLATFORM_TENANT_LIFECYCLE',
  'saas.feature_catalog.draft': 'PLATFORM_TENANT_LIFECYCLE',
  'saas.feature_catalog.publish': 'PLATFORM_TENANT_LIFECYCLE',
  'saas.trial.start': 'PLATFORM_TENANT_LIFECYCLE',
  'saas.catalog.manage': 'PLATFORM_TENANT_LIFECYCLE',
  'saas.catalog.approve': 'PLATFORM_TENANT_LIFECYCLE',
  'saas.cancellation_terms.draft': 'PLATFORM_TENANT_LIFECYCLE',
  'saas.cancellation_terms.publish': 'PLATFORM_TENANT_LIFECYCLE',
  'school.create': 'TENANT_LIFECYCLE',
  'school.archive': 'TENANT_LIFECYCLE',
  'tenant.cancel': 'TENANT_LIFECYCLE',
  'tenant.delete': 'TENANT_LIFECYCLE',
});

export function lifecycleElevationPurpose(
  capability: ElevatedCapability,
): ElevationPurpose | null {
  return Object.prototype.hasOwnProperty.call(
    TENANCY_LIFECYCLE_ELEVATION_PURPOSES,
    capability,
  )
    ? (TENANCY_LIFECYCLE_ELEVATION_PURPOSES[capability] ?? null)
    : null;
}

/**
 * TenancyLifecycleStepUpPort over the session_elevations store. The scope
 * (principal, tenant, session id and generation) is the BFF session the
 * request intake admitted on THIS request; the purpose comes from the closed
 * map above. Nothing is read from the body, a header or a claim, so a client
 * can supply neither a session nor a purpose. The acting principal must be the
 * session's principal. A missing runtime, request, mapping or context, or any
 * denied decision (none, expired, revoked, other purpose, other session,
 * rotated session, changed factor, lost operator grant) answers false.
 * Elevation is not consumed: it stays valid for its 15-minute window, as for
 * the platform grant routes.
 */
@Injectable()
export class SessionElevationTenancyLifecycleStepUp implements TenancyLifecycleStepUpPort {
  constructor(
    @Optional()
    @Inject(WEB_CEREMONIES_RUNTIME)
    private readonly runtime: PurposeElevationRuntime | null = null,
  ) {}

  async hasFreshElevation(
    actorUserId: string,
    capability: ElevatedCapability,
    request?: Request,
    tx?: Prisma.TransactionClient,
  ): Promise<boolean> {
    const purpose = lifecycleElevationPurpose(capability);
    if (!purpose || !request || !this.runtime) return false;
    let ctx: CeremonyContext;
    try {
      ctx = await resolveCeremonyContext(this.runtime.context, request);
    } catch {
      return false;
    }
    if (ctx.userId !== actorUserId) return false;
    return tx
      ? this.runtime.purposeElevation.isElevated(ctx, purpose, tx)
      : this.runtime.purposeElevation.isElevated(ctx, purpose);
  }
}
