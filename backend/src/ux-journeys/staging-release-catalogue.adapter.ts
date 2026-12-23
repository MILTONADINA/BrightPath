import type { DeliverySurface } from '../common/graph-ux-journeys-policy-helper';
import {
  schoolCapabilityGrants,
  type SchoolCapabilityClient,
} from '../auth/role-grants/school-capability-grants.helper';
import type { RoleCapability } from '../auth/role-grants/first-school-role.catalogue';
import { capabilitiesVisibleAt } from '../auth/role-grants/school-capability-holding.helper';
import { SCHOOL_CAPABILITIES } from '../auth/role-grants/school-capability.catalogue';
import {
  PLATFORM_SCOPE_PUBLISHED,
  platformOperatorOperations,
  platformPublished,
  platformScopeOperations,
} from './platform-operator-operations.helper';
import { withApprovalDuties } from './approve-duty-publication.helper';
import {
  stagingOperatorPublication,
  withoutRoleRefused,
  type SnapshotRoleRows,
  type StagingOperatorRelease,
} from './staging-operator-publication.helper';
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
 * a staging manifest, so this adapter is never selected there. With the
 * manifest's operator terms (the factory always gives them) the PLATFORM scope
 * is the operator publication of FR-009b instead of the named school overlap.
 */
export class StagingUxReleaseCatalogue implements UxReleaseCataloguePort {
  constructor(
    private readonly projection: ReadonlySet<RoleCapability>,
    private readonly operator?: StagingOperatorRelease,
  ) {}

  current(): Promise<UxReleaseCatalogue> {
    // FR-009a: on this non-restricted stack the named school capabilities are
    // published too; only the ones held at the acting school are ever answered.
    // FR-009c: a named row also publishes its approve duty, for its holder.
    const published = new Set<string>([
      ...withApprovalDuties(this.projection),
      ...Object.keys(SCHOOL_CAPABILITIES),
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
   * PROVISIONAL (ledger BM-072): a staging manifest names requirement ids only
   * and drops every id no school role holds, so the operator's own ids come
   * from its role catalogue, bounded by what the route guards admit. Without
   * operator terms, only the operator ids the projection itself names.
   */
  async currentPlatform(): Promise<UxReleaseCatalogue> {
    return {
      releaseState: 'ADMITTED',
      published: this.operator
        ? await stagingOperatorPublication(this.operator)
        : platformPublished([...this.projection]),
    };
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
    private readonly operator?: StagingOperatorRelease,
  ) {}

  async grantedOperations(
    tenantId: string,
    actorUserId: string,
    surface: DeliverySurface,
    actingSchoolId: string | null = null,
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
    const askable = withApprovalDuties(this.projection);
    const grants = await schoolCapabilityGrants(this.prisma, {
      tenantId,
      principalId: actorUserId,
      capabilities: askable,
    });
    const admitted = grants
      .filter((g) => askable.includes(g.capability))
      .map((g) => g.capability);
    // FR-009b: with operator terms the operator role answers the PLATFORM scope
    // only; a school guard reads no platform grant.
    const platform = this.operator
      ? []
      : await platformOperatorOperations(this.prisma, {
          principalId: actorUserId,
          published: this.projection,
        });
    return new Set<string>([...admitted, ...named, ...platform]);
  }

  /**
   * The platform scope has no tenant profile to name its rows, so `published`
   * is what the staging catalogue answered for it, and a live PLATFORM grant
   * decides. With operator terms an id whose route also declares a role rule
   * needs the request's snapshot rows to satisfy it. Only the portal surface
   * publishes them: the operator's own pages are portal routes.
   */
  async grantedPlatformOperations(
    actorUserId: string,
    surface: DeliverySurface,
    published: ReadonlySet<string>,
    roleRows: SnapshotRoleRows = [],
  ): Promise<ReadonlySet<string>> {
    if (surface !== 'portal') return new Set<string>();
    if (this.operator) {
      const held = await platformScopeOperations(this.prisma, {
        principalId: actorUserId,
        published,
      });
      return withoutRoleRefused(held, roleRows);
    }
    const allowed = new Set(
      [...published].filter((id) => PLATFORM_SCOPE_PUBLISHED.has(id)),
    );
    return platformOperatorOperations(this.prisma, {
      principalId: actorUserId,
      published: allowed,
    });
  }
}
