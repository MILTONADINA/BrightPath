import type { DeliverySurface } from '../common/graph-ux-journeys-policy-helper';
import {
  schoolCapabilityGrants,
  type SchoolCapabilityClient,
} from '../auth/role-grants/school-capability-grants.helper';
import type { RoleCapability } from '../auth/role-grants/first-school-role.catalogue';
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
    return Promise.resolve({
      releaseState: 'ADMITTED',
      published: [...this.projection].sort().map((operationId) => ({
        operationId,
        surfaces: ['portal'],
      })),
    });
  }
}

/**
 * The caller's live OWNER-GRANT-001 school grants (the store and rule the
 * list-A guards use), kept only when the signed staging manifest names the
 * capability and only for the portal surface.
 */
export class StagingUxOperationGrants implements UxOperationGrantPort {
  constructor(
    private readonly prisma: SchoolCapabilityClient,
    private readonly projection: ReadonlySet<RoleCapability>,
  ) {}

  async grantedOperations(
    tenantId: string,
    actorUserId: string,
    surface: DeliverySurface,
  ): Promise<ReadonlySet<string>> {
    if (surface !== 'portal' || this.projection.size === 0)
      return new Set<string>();
    const grants = await schoolCapabilityGrants(this.prisma, {
      tenantId,
      principalId: actorUserId,
      capabilities: [...this.projection],
    });
    return new Set(
      grants
        .filter((g) => this.projection.has(g.capability))
        .map((g) => g.capability),
    );
  }
}
