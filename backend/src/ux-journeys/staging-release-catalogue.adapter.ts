import type { DeliverySurface } from '../common/graph-ux-journeys-policy-helper';
import {
  schoolCapabilityGrants,
  type SchoolCapabilityClient,
} from '../auth/role-grants/school-capability-grants.helper';
import type { RoleCapability } from '../auth/role-grants/first-school-role.catalogue';
import type { TenantOwnerRecordSource } from '../auth/role-grants/authority-source.ports';
import { TENANT_OWNER_OPERATION_IDS } from '../auth/role-grants/tenant-owner-operations.catalogue';
import { capabilitiesVisibleAt } from '../auth/role-grants/school-capability-holding.helper';
import { SCHOOL_CAPABILITIES } from '../auth/role-grants/school-capability.catalogue';
import {
  PLATFORM_SCOPE_PUBLISHED,
  platformOperatorOperations,
  platformPublished,
} from './platform-operator-operations.helper';
import {
  NO_TENANT_OWNER,
  tenantOwnerOperations,
} from './tenant-owner-operations.helper';
import type {
  UxOperationGrantPort,
  UxReleaseCatalogue,
  UxReleaseCataloguePort,
} from './release-catalogue.port';

/**
 * ADR-007 2a (amendment 2026-11-23, INV-AUTHZ-045): on a LOCAL development/test
 * staging stack, the navigation projection publishes exactly the school
 * capabilities a verified signed staging manifest names (closed school-role
 * catalogue only), on the portal surface only. It is presentation: the backend
 * guards remain the authority, and a release-restricted runtime never resolves
 * a staging manifest, so this adapter is never selected there.
 */
export class StagingUxReleaseCatalogue implements UxReleaseCataloguePort {
  constructor(private readonly projection: ReadonlySet<RoleCapability>) {}

  current(): Promise<UxReleaseCatalogue> {
    // FR-009a: on this non-restricted stack the named school capabilities are
    // published too; only the ones held at the acting school are ever answered.
    const published = new Set<string>([
      ...this.projection,
      ...Object.keys(SCHOOL_CAPABILITIES),
      ...TENANT_OWNER_OPERATION_IDS,
    ]);
    return Promise.resolve({
      releaseState: 'ADMITTED',
      published: [...published].sort().map((operationId) => ({
        operationId,
        surfaces: ['portal'],
      })),
    });
  }

  /**
   * The staging projection is the whole release authority of this stack, so the
   * PLATFORM scope publishes only the platform-operator operations it actually
   * names: a manifest that publishes none publishes none, never the whole
   * closed catalogue.
   */
  currentPlatform(): Promise<UxReleaseCatalogue> {
    return Promise.resolve({
      releaseState: 'ADMITTED',
      published: platformPublished([...this.projection]),
    });
  }
}

/**
 * The caller's live OWNER-GRANT-001 school grants (the store and rule the
 * list-A guards use), kept only when the signed staging manifest names the
 * capability and only for the portal surface. A PLATFORM-scope operator grant
 * is not a school grant, so its own published operations are added separately
 * (platform-operator-operations.helper.ts): the operator is never told that
 * platform grant issue/revoke is unavailable for its own account.
 */
export class StagingUxOperationGrants implements UxOperationGrantPort {
  constructor(
    private readonly prisma: SchoolCapabilityClient,
    private readonly projection: ReadonlySet<RoleCapability>,
    private readonly owners: TenantOwnerRecordSource = NO_TENANT_OWNER,
  ) {}

  async grantedOperations(
    tenantId: string,
    actorUserId: string,
    surface: DeliverySurface,
    actingSchoolId: string | null = null,
    ownSession = false,
  ): Promise<ReadonlySet<string>> {
    if (surface !== 'portal' || this.projection.size === 0)
      return new Set<string>();
    // FR-009a: display only, and only at the school the session acts in.
    const named = actingSchoolId
      ? await capabilitiesVisibleAt(
          tenantId,
          actingSchoolId,
          actorUserId,
          new Date(),
          this.prisma,
        )
      : [];
    const grants = await schoolCapabilityGrants(this.prisma, {
      tenantId,
      principalId: actorUserId,
      capabilities: [...this.projection],
    });
    const admitted = grants
      .filter((g) => this.projection.has(g.capability))
      .map((g) => g.capability);
    const platform = await platformOperatorOperations(this.prisma, {
      principalId: actorUserId,
      published: this.projection,
    });
    const owned = ownSession
      ? await tenantOwnerOperations(this.owners, this.prisma, {
          tenantId,
          personId: actorUserId,
          now: new Date(),
        })
      : [];
    return new Set<string>([...admitted, ...named, ...owned, ...platform]);
  }

  /**
   * The platform scope has no tenant profile to name its rows, so only the
   * platform-operator operations the staging projection names are published;
   * `published` is that set, and the closed catalogue still bounds it. Only the
   * portal surface publishes them: the operator's own pages are portal routes.
   */
  async grantedPlatformOperations(
    actorUserId: string,
    surface: DeliverySurface,
    published: ReadonlySet<string>,
  ): Promise<ReadonlySet<string>> {
    if (surface !== 'portal') return new Set<string>();
    const allowed = new Set(
      [...published].filter((id) => PLATFORM_SCOPE_PUBLISHED.has(id)),
    );
    return platformOperatorOperations(this.prisma, {
      principalId: actorUserId,
      published: allowed,
    });
  }
}
