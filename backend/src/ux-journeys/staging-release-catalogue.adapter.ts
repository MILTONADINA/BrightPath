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
import type { PrismaService } from '../prisma/prisma.service';
import {
  recordScreensPublishedTo,
  ownOptionScreen,
  ownSafetyScreen,
  recordScreenVocabulary,
} from './record-screen-publication.helper';
import {
  pendingPublishedTo,
  pendingVocabulary,
  stagingDutiesOf,
  stagingDutyVocabulary,
} from './route-admission-publication.helper';
import {
  communicationNavOf,
  communicationNavVocabulary,
} from './communication-nav-publication.helper';
import { platformScopeOperations } from './platform-operator-operations.helper';
import {
  NO_OPERATOR_SCREENS,
  type OperatorScreenAdmission,
} from './operator-screen-admission';
import { withApprovalDuties } from './approve-duty-publication.helper';
import {
  NO_TENANT_OWNER,
  tenantOwnerOperations,
} from './tenant-owner-operations.helper';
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
 * a staging manifest, so this adapter is never selected there. The PLATFORM
 * scope is the operator publication of FR-009b.
 */
export class StagingUxReleaseCatalogue implements UxReleaseCataloguePort {
  constructor(
    private readonly projection: ReadonlySet<RoleCapability>,
    private readonly operator: StagingOperatorRelease,
  ) {}

  current(): Promise<UxReleaseCatalogue> {
    // FR-009a: on this non-restricted stack the named school capabilities are
    // published too; only the ones held at the acting school are ever answered.
    // FR-009c: a named row also publishes its approve duty, for its holder.
    const published = new Set<string>([
      ...withApprovalDuties(this.projection),
      ...Object.keys(SCHOOL_CAPABILITIES),
      ...pendingVocabulary(), // FR-009d
      ...recordScreenVocabulary(),
      ...TENANT_OWNER_OPERATION_IDS,
      ...stagingDutyVocabulary(), // FR-009e
      ...communicationNavVocabulary(), // J010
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
   * from its role catalogue, bounded by what the route guards admit.
   */
  async currentPlatform(): Promise<UxReleaseCatalogue> {
    return {
      releaseState: 'ADMITTED',
      published: await stagingOperatorPublication(this.operator),
    };
  }
}

/**
 * The caller's live OWNER-GRANT-001 school grants (the store and rule the
 * list-A guards use), kept only when the signed staging manifest names the
 * capability and only for the portal surface. A platform operator holds no
 * school grant, so its own published operations are the PLATFORM scope's
 * (platform-operator-operations.helper.ts) and never a tenant scope's.
 */
export class StagingUxOperationGrants implements UxOperationGrantPort {
  constructor(
    private readonly prisma: SchoolCapabilityClient,
    private readonly projection: ReadonlySet<RoleCapability>,
    private readonly owners: TenantOwnerRecordSource = NO_TENANT_OWNER,
    private readonly screens: OperatorScreenAdmission = NO_OPERATOR_SCREENS,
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
    const askable = withApprovalDuties(this.projection);
    const grants = await schoolCapabilityGrants(this.prisma, {
      tenantId,
      principalId: actorUserId,
      capabilities: askable,
    });
    const admitted = grants
      .filter((g) => askable.includes(g.capability))
      .map((g) => g.capability);
    const pending = await pendingPublishedTo(
      this.prisma,
      tenantId,
      actingSchoolId,
      actorUserId,
    ); // FR-009d
    const records = await recordScreensPublishedTo(
      this.prisma as PrismaService,
      tenantId,
      actingSchoolId,
      actorUserId,
    );
    const linked = ownSession
      ? await ownOptionScreen(
          this.prisma as PrismaService,
          tenantId,
          actingSchoolId,
          actorUserId,
        )
      : [];
    const assigned = ownSession
      ? await ownSafetyScreen(
          this.prisma as PrismaService,
          tenantId,
          actingSchoolId,
          actorUserId,
        )
      : [];
    const owned = ownSession
      ? await tenantOwnerOperations(this.owners, this.prisma, {
          tenantId,
          personId: actorUserId,
          now: new Date(),
        })
      : [];
    const duties = await stagingDutiesOf(
      this.prisma,
      tenantId,
      actingSchoolId,
      actorUserId,
    ); // FR-009e
    const communication = await communicationNavOf(
      this.prisma,
      tenantId,
      actingSchoolId,
      actorUserId,
      named,
    ); // J010
    return new Set<string>([
      ...admitted,
      ...named,
      ...pending,
      ...records,
      ...(ownSession && named.includes('access.duty_conflicts.draft')
        ? ['access.duty_rules.school.draft_list']
        : []),
      ...linked,
      ...assigned,
      ...owned,
      ...duties,
      ...communication,
    ]);
  }

  /**
   * The platform scope has no tenant profile to name its rows, so `published`
   * is what the staging catalogue answered for it, and a live PLATFORM grant
   * decides. An id whose route also declares a role rule needs the request's
   * snapshot rows to satisfy it. Only the portal surface publishes them: the
   * operator's own pages are portal routes.
   */
  async grantedPlatformOperations(
    actorUserId: string,
    surface: DeliverySurface,
    published: ReadonlySet<string>,
    roleRows: SnapshotRoleRows = [],
  ): Promise<ReadonlySet<string>> {
    if (surface !== 'portal') return new Set<string>();
    const held = await platformScopeOperations(
      this.prisma,
      { principalId: actorUserId, published },
      this.screens,
    );
    return withoutRoleRefused(held, roleRows);
  }
}
